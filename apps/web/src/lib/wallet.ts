import type { Fiber, HexString } from "@nervosnetwork/fiber-js";
import {
  forwardFee, invoiceProblems, type BlockInvoice, type FiberConfig, type OnboardingStatus, type ParsedInvoice,
} from "@wattify/shared";
import { useSyncExternalStore } from "react";
import { api } from "./api";
import type { WalletKeys } from "./passkey";

// Pinned at build time, not taken from the api (PLAN §6.2): a compromised server cannot redirect payments.
const OPERATOR_PUBKEY = process.env.NEXT_PUBLIC_OPERATOR_PUBKEY;
const CKB_RPC = "https://testnet.ckbapp.dev/";
// Enforced here whatever the server asks for; the per-session limit is the household's (limits.ts).
const CAP_PER_PAYMENT = 10_000_000n; // 0.1 CKB

const hex = (n: bigint) => `0x${n.toString(16)}` as HexString;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** An invoice that failed the checks; the household must never pay it. */
export class InvoiceRefused extends Error {}

/** Paying would take this session past the household's spending limit. */
export class LimitReached extends InvoiceRefused {}

export interface ChannelView {
  state: string;
  balanceShannon: bigint;
  /** The cash-out transaction, once the channel is closing. */
  closeTx?: string;
}

export interface Payment {
  hash: string;
  amount: bigint;
  fee: bigint;
  energyMwh: number;
  ms: number;
}

/** The household's Fiber node, running in this page. Its only peer is the hub. */
export class Wallet {
  private readonly paid = new Set<string>();
  private unwatch?: () => void;

  private constructor(
    private readonly fiber: Fiber,
    private readonly config: FiberConfig,
    private readonly operatorPubkey: string,
    readonly pubkey: string,
    private readonly lockArgs: string,
  ) {}

  static async start(keys: WalletKeys, userId: string) {
    if (!OPERATOR_PUBKEY) throw new Error("NEXT_PUBLIC_OPERATOR_PUBKEY is not set");
    if (!crossOriginIsolated) throw new Error("This page is not cross-origin isolated");
    const [{ Fiber }, { parseDocument }, config] = await Promise.all([
      import("@nervosnetwork/fiber-js"),
      import("yaml"),
      api<FiberConfig>("/onboarding/config"),
    ]);
    const fiber = new Fiber();
    const yaml = parseDocument(fiber.getDefaultConfig("testnet", CKB_RPC), { schema: "failsafe" });
    yaml.setIn(["fiber", "listening_addr"], "/ip4/127.0.0.1/tcp/8228");
    yaml.setIn(["fiber", "bootnode_addrs"], []);
    yaml.setIn(["fiber", "announce_listening_addr"], "false");
    try {
      // One store per account, so two people using this browser never share channel state.
      await fiber.start(yaml.toString({ lineWidth: 0 }), keys.fiberKey, keys.ckbKey, undefined, "info", `/wattify/${userId}`);
    } finally {
      keys.fiberKey.fill(0);
      keys.ckbKey.fill(0);
    }
    const info = await fiber.nodeInfo();
    const wallet = new Wallet(fiber, config, OPERATOR_PUBKEY, info.pubkey, info.default_funding_lock_script.args);
    await wallet.connect();
    wallet.stayConnected();
    return wallet;
  }

  /** The open channel with the hub, or else the latest one (for example, cashed out). */
  async channel(): Promise<ChannelView | null> {
    const { channels } = await this.fiber.listChannels({ pubkey: this.config.hubPubkey, include_closed: true });
    if (!channels.length) return null;
    const channel =
      channels.find((c) => c.state.state_name === "ChannelReady") ??
      channels.reduce((a, b) => (BigInt(b.created_at) > BigInt(a.created_at) ? b : a));
    return {
      state: channel.state.state_name,
      balanceShannon: BigInt(channel.local_balance),
      closeTx: channel.shutdown_transaction_hash,
    };
  }

  /** Asks the hub for a channel; the api first sends the refundable deposit if this wallet needs it. */
  async setup() {
    // Requests that never got funded are dead on the hub's side; drop our copies too.
    const { channels } = await this.fiber.listChannels({ pubkey: this.config.hubPubkey });
    for (const c of channels) {
      if (c.state.state_name === "NegotiatingFunding") await this.fiber.abandonChannel({ channel_id: c.channel_id });
    }
    await this.connect();
    return api<OnboardingStatus>("/onboarding/channel", { pubkey: this.pubkey, lockArgs: this.lockArgs });
  }

  /** Pays a block invoice only if it passes every check in PLAN §6.2. */
  async pay(block: BlockInvoice, spentThisSession: bigint, capPerSession: bigint): Promise<Payment | null> {
    if (this.paid.has(block.paymentHash)) return null;
    const amount = BigInt(block.amountShannon);
    const { invoice } = await this.fiber.parseInvoice({ invoice: block.invoice });
    const problems = invoiceProblems(invoice as unknown as ParsedInvoice, {
      currency: "Fibt",
      amount,
      paymentHash: block.paymentHash,
      operatorPubkey: this.operatorPubkey,
      capPerPayment: CAP_PER_PAYMENT,
      now: Date.now(),
    });
    if (!problems.length && spentThisSession + amount > capPerSession) {
      throw new LimitReached("This session reached your spending limit");
    }
    // The hub as trampoline takes the payer's whole fee budget, so budget exactly its fee (rounded up).
    const fee = forwardFee(amount, this.config.hubFeeMillionths);
    if (fee * 50n > amount) problems.push("the hub's fee is above 2%");
    if (problems.length) throw new InvoiceRefused(`Payment refused: ${problems.join("; ")}`);

    await this.connect();
    const started = performance.now();
    let payment = await this.fiber.sendPayment({
      invoice: block.invoice,
      trampoline_hops: [this.config.hubPubkey],
      max_fee_amount: hex(fee),
      max_fee_rate: hex(20n), // per thousand; the 0.5% default is below the hub's fee
      timeout: hex(30n),
    });
    while (payment.status !== "Success" && payment.status !== "Failed") {
      await sleep(50);
      payment = await this.fiber.getPayment({ payment_hash: payment.payment_hash });
    }
    if (payment.status === "Failed") throw new Error(`Payment failed: ${payment.failed_error}`);
    this.paid.add(block.paymentHash);
    return {
      hash: block.paymentHash,
      amount,
      fee: BigInt(payment.fee),
      energyMwh: block.energyMwh,
      ms: Math.round(performance.now() - started),
    };
  }

  /** Closes the channel cooperatively: the balance goes on-chain to this wallet's own CKB address. */
  async cashOut() {
    const { channels } = await this.fiber.listChannels({ pubkey: this.config.hubPubkey });
    const channel = channels.find((c) => c.state.state_name === "ChannelReady");
    if (!channel) throw new Error("There is no open wallet to cash out");
    await this.connect();
    await this.fiber.shutdownChannel({ channel_id: channel.channel_id });
  }

  stop() {
    this.unwatch?.();
    return this.fiber.stop();
  }

  /** Reconnects to the hub if the WebSocket dropped. */
  private async connect() {
    const { peers } = await this.fiber.listPeers();
    if (!peers.some((p) => p.pubkey === this.config.hubPubkey)) {
      await this.fiber.connectPeer({ address: this.config.hubAddress, pubkey: this.config.hubPubkey });
    }
  }

  /**
   * The hub can only pay this wallet (an agent's top-up) while it is connected. Browsers drop idle WebSockets
   * and suspend background tabs, so reconnect on a timer and as soon as the page or the network comes back.
   */
  private stayConnected() {
    const reconnect = () => void this.connect().catch(() => {}); // the next check tries again
    const timer = setInterval(reconnect, 10_000);
    document.addEventListener("visibilitychange", reconnect);
    window.addEventListener("online", reconnect);
    this.unwatch = () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", reconnect);
      window.removeEventListener("online", reconnect);
    };
  }
}

export type WalletState =
  | { status: "locked" }
  | { status: "starting" }
  | { status: "ready"; wallet: Wallet }
  | { status: "error"; error: string };

const LOCKED: WalletState = { status: "locked" };
let state: WalletState = LOCKED;
const listeners = new Set<() => void>();
function setState(next: WalletState) {
  state = next;
  for (const listener of listeners) listener();
}

/** The wallet lives as long as the page; a reload locks it again. */
export function useWallet() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
    () => LOCKED,
  );
}

export async function unlockWallet(keys: WalletKeys, userId: string) {
  if (state.status === "starting" || state.status === "ready") return;
  setState({ status: "starting" });
  try {
    setState({ status: "ready", wallet: await Wallet.start(keys, userId) });
  } catch (e) {
    setState({ status: "error", error: (e as Error).message });
  }
}

export async function lockWallet() {
  if (state.status === "ready") await state.wallet.stop();
  setState(LOCKED);
}
