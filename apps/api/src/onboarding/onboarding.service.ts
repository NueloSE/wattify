import { ccc } from "@ckb-ccc/core";
import { ConflictException, Inject, Injectable, Logger } from "@nestjs/common";
import { households, users, type Db } from "@wattify/db";
import type { ChannelBody, FiberConfig, OnboardingStatus } from "@wattify/shared";
import { count, eq, gt, sql } from "drizzle-orm";
import { setTimeout as sleep } from "node:timers/promises";
import { AuditService } from "../audit/audit.service.js";
import { DB } from "../db.module.js";
import { ENV, type Env } from "../env.js";
import { FiberRpc, hex, HUB, OPERATOR } from "../fiber/fiber-rpc.js";
import { householdOf } from "../households.js";
import { Treasury } from "./treasury.js";

// fnn makes the accepting side fund its own reserve (99 CKB cell + 1 CKB fee); the extra 70
// keeps the household's change above the 61 CKB minimum cell size (PLAN §4.3).
const DEPOSIT_CKB = 170;
const CHANNEL_SHANNONS = 200n * 100_000_000n;
/** Warn while there is still enough for this many new households. */
const FEW_HOUSEHOLDS = 5n;
/** The hub's on-chain CKB to keep: a channel per new household, plus 1,000 CKB a cash-out locks for a while. */
const HUB_RESERVE = FEW_HOUSEHOLDS * CHANNEL_SHANNONS + 1000n * 100_000_000n;
// A channel request still at this step after this long will not finish (the browser left): the
// browser accepts within seconds, and funding takes a few blocks.
const staleAfterMs = (c: HubChannel) => (c.state.state_name === "NegotiatingFunding" ? 60_000 : 5 * 60_000);

interface HubChannel {
  channel_id: string;
  created_at: string; // ms, hex
  state: { state_name: string };
}
const isReady = (c: HubChannel) => c.state.state_name === "ChannelReady";
const isClosing = (c: HubChannel) => ["ShuttingDown", "Closed"].includes(c.state.state_name);
const isOpening = (c: HubChannel) =>
  !isReady(c) && !isClosing(c) && Date.now() - Number(c.created_at) < staleAfterMs(c);

@Injectable()
export class OnboardingService {
  private readonly logger = new Logger(OnboardingService.name);
  /** Channel requests in progress, by household. */
  private readonly jobs = new Map<string, OnboardingStatus>();
  private fiberConfig?: FiberConfig;

  constructor(
    @Inject(ENV) private readonly env: Env,
    @Inject(DB) private readonly db: Db,
    @Inject(HUB) private readonly hub: FiberRpc,
    @Inject(OPERATOR) private readonly operator: FiberRpc,
    private readonly treasury: Treasury,
    private readonly audit: AuditService,
  ) {}

  async config(): Promise<FiberConfig> {
    if (!this.fiberConfig) {
      const [hub, operator] = await Promise.all([
        this.hub.call<{ pubkey: string }>("node_info"),
        this.operator.call<{ pubkey: string }>("node_info"),
      ]);
      const { channels } = await this.hub.call<{ channels: { tlc_fee_proportional_millionths: string }[] }>(
        "list_channels",
        { pubkey: operator.pubkey },
      );
      this.fiberConfig = {
        hubAddress: `/dns4/${this.env.HUB_PUBLIC_HOST}/tcp/443/wss`,
        hubPubkey: hub.pubkey,
        // What the hub charges to forward to the operator; the browser budgets exactly this.
        hubFeeMillionths: Number(channels[0].tlc_fee_proportional_millionths),
      };
    }
    return this.fiberConfig;
  }

  /** What new households will soon lack: a deposit from the treasury, a channel from the hub. */
  async fundsWarnings(): Promise<string[]> {
    const [treasury, hub] = await Promise.all([
      this.treasury.own(),
      this.hub.call<{ default_funding_lock_script: { code_hash: string; hash_type: string; args: string } }>("node_info"),
    ]);
    const { code_hash, hash_type, args } = hub.default_funding_lock_script;
    const hubBalance = await this.treasury.balance(ccc.Script.from({ codeHash: code_hash, hashType: hash_type, args }));
    const deposits = treasury.balance / ccc.fixedPointFrom(DEPOSIT_CKB);
    const warnings = [];
    if (deposits < FEW_HOUSEHOLDS) {
      warnings.push(`The treasury can fund ${deposits} more households. Refill ${treasury.address} at faucet.nervos.org.`);
    }
    if (hubBalance < HUB_RESERVE) {
      warnings.push(
        `The hub has ${ccc.fixedPointToString(hubBalance)} CKB on-chain, short of ${ccc.fixedPointToString(HUB_RESERVE)}. ` +
          "Refill its address (pnpm nodes:info) at faucet.nervos.org.",
      );
    }
    return warnings;
  }

  async status(userId: string): Promise<OnboardingStatus> {
    const household = await householdOf(this.db, userId);
    const job = this.jobs.get(household.id);
    if (job) return job;
    const [{ fiberPubkey }] = await this.db.select({ fiberPubkey: users.fiberPubkey }).from(users).where(eq(users.id, userId));
    if (!fiberPubkey) return { state: "none" };
    const channels = await this.channels(fiberPubkey);
    if (channels.some(isReady)) return { state: "ready" };
    return { state: channels.some(isOpening) ? "opening" : "none" };
  }

  /** Starts the deposit and channel opening in the background; the browser polls `status`. */
  async request(userId: string, body: ChannelBody): Promise<OnboardingStatus> {
    const household = await householdOf(this.db, userId);
    const running = this.jobs.get(household.id);
    if (running && running.state !== "failed") return running;

    await this.bindWallet(userId, body.pubkey);
    const job: OnboardingStatus = { state: "depositing" };
    this.jobs.set(household.id, job);
    this.open(household, body, job).then(
      () => this.jobs.delete(household.id),
      (e: Error) => {
        this.logger.error(`Wallet setup failed for household ${household.id}: ${e.message}`);
        this.jobs.set(household.id, { state: "failed", error: e.message });
      },
    );
    return job;
  }

  /** An account keeps the wallet it first set up with; a pubkey belongs to one account. */
  private async bindWallet(userId: string, pubkey: string) {
    const [user] = await this.db.select({ fiberPubkey: users.fiberPubkey }).from(users).where(eq(users.id, userId));
    if (user.fiberPubkey === pubkey) return;
    if (user.fiberPubkey) throw new ConflictException("This account is linked to a different wallet");
    const [owner] = await this.db.select({ id: users.id }).from(users).where(eq(users.fiberPubkey, pubkey));
    if (owner) throw new ConflictException("This wallet belongs to another account");
    await this.db.update(users).set({ fiberPubkey: pubkey }).where(eq(users.id, userId));
  }

  private async open(
    household: { id: string; depositTx: string | null },
    { pubkey, lockArgs }: ChannelBody,
    job: OnboardingStatus,
  ) {
    const channels = await this.channels(pubkey);
    if (channels.some((c) => isReady(c) || isOpening(c))) return;
    // Stale requests never got funded (the browser was not there to answer), so they hold no funds.
    for (const c of channels.filter((c) => !isReady(c) && !isClosing(c))) {
      await this.hub.call("abandon_channel", { channel_id: c.channel_id });
    }

    const lock = await this.treasury.lock(lockArgs);
    if ((await this.treasury.balance(lock)) < ccc.fixedPointFrom(DEPOSIT_CKB)) {
      let tx = household.depositTx;
      const status = tx && (await this.treasury.status(tx));
      if (status === "committed") throw new Error("Your wallet deposit has already been used");
      if (!tx || status === "rejected" || status === "unknown") {
        await this.checkDailyLimit();
        tx = await this.treasury.send(lock, DEPOSIT_CKB);
        // Recorded once sent, so a retry waits for this deposit instead of sending another.
        await this.db.update(households).set({ depositTx: tx, depositAt: new Date() }).where(eq(households.id, household.id));
        await this.audit.record(null, "household.deposit", household.id, { tx, ckb: DEPOSIT_CKB });
      }
      await this.treasury.waitCommitted(tx);
    }
    job.state = "opening";

    // The browser may have only just connected; give the P2P handshake time to finish.
    for (let attempt = 1; ; attempt++) {
      try {
        await this.hub.call("open_channel", { pubkey, funding_amount: hex(CHANNEL_SHANNONS), public: false });
        break;
      } catch (e) {
        if (attempt === 10 || !/Init message|Peer not found/.test((e as Error).message)) throw e;
        await sleep(1500);
      }
    }
    await this.audit.record(null, "channel.requested", household.id, { pubkey });
  }

  private async checkDailyLimit() {
    const [{ deposits }] = await this.db
      .select({ deposits: count() })
      .from(households)
      .where(gt(households.depositAt, sql`now() - interval '1 day'`));
    if (deposits >= this.env.DEPOSITS_PER_DAY) throw new Error("Today's wallet deposits are used up; try again tomorrow");
  }

  private async channels(pubkey: string) {
    return (await this.hub.call<{ channels: HubChannel[] }>("list_channels", { pubkey })).channels;
  }
}
