import {
  ConflictException, Inject, Injectable, Logger, ServiceUnavailableException, type OnModuleDestroy, type OnModuleInit,
} from "@nestjs/common";
import { households, meters, ticks, topups, users, type Db } from "@wattify/db";
import {
  SHANNONS_PER_CKB, toNaira, type AgentHousehold, type AgentSummary, type TopupBody, type TopupView,
} from "@wattify/shared";
import { and, count, desc, eq, gte, lt, sql, sum, type SQL } from "drizzle-orm";
import { setTimeout as sleep } from "node:timers/promises";
import { AuditService } from "../audit/audit.service.js";
import { DB } from "../db.module.js";
import { FiberRpc, hex, HUB } from "../fiber/fiber-rpc.js";
import { OnboardingService } from "../onboarding/onboarding.service.js";
import { currentTariff } from "../tariff.js";
import { startOfToday } from "../today.js";

interface Payment {
  payment_hash: string;
  status: "Created" | "Inflight" | "Success" | "Failed";
  failed_error?: string;
  custom_records?: Record<string, string>;
}

type Topup = typeof topups.$inferSelect;

/** Each top-up's payment carries the top-up's id under this record, so it can be found without its hash. */
const TOPUP_RECORD = "0x5741";
const tag = (id: number) => `0x${id.toString(16).padStart(16, "0")}`;
/** How long the agent waits for the hub to confirm a top-up. */
const WAIT_MS = 30_000;
/** A top-up with no payment on the hub after this long was never sent. */
const NEVER_SENT_MS = 10 * 60_000;
const NOT_CONFIRMED =
  "The hub has not confirmed this top-up yet. Do not send it again: it shows under your recent top-ups once it is through.";
const FAILED = "Top-up failed. Nothing was sent, so you can try again.";

@Injectable()
export class AgentService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AgentService.name);
  private timer?: NodeJS.Timeout;

  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(HUB) private readonly hub: FiberRpc,
    private readonly onboarding: OnboardingService,
    private readonly audit: AuditService,
  ) {}

  onModuleInit() {
    this.timer = setInterval(() => this.settlePending().catch((e: Error) => this.logger.error(e.message)), WAIT_MS);
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  async households(): Promise<AgentHousehold[]> {
    const [rows, wallets] = await Promise.all([
      this.db
        .select({ id: households.id, name: users.displayName, meter: meters.name, pubkey: users.fiberPubkey })
        .from(households)
        .innerJoin(users, eq(households.userId, users.id))
        .leftJoin(meters, eq(meters.householdId, households.id))
        .orderBy(sql`length(${meters.name})`, meters.name),
      this.wallets(),
    ]);
    return rows.map(({ pubkey, ...row }) => {
      const wallet = wallets.get(pubkey ?? "");
      return { ...row, roomShannon: wallet?.room.toString() ?? null, online: wallet?.online ?? false };
    });
  }

  /** The agent took cash; the hub sends the same value to the household's wallet (keysend). */
  async topup(agentId: string, { householdId, naira }: TopupBody): Promise<TopupView> {
    const [household] = await this.db
      .select({ name: users.displayName, pubkey: users.fiberPubkey })
      .from(households)
      .innerJoin(users, eq(households.userId, users.id))
      .where(eq(households.id, householdId));
    const wallet = household?.pubkey ? (await this.wallets()).get(household.pubkey) : undefined;
    if (!wallet) throw new ConflictException("This household's wallet is not set up yet");
    if (!wallet.online) {
      throw new ConflictException(`${household.name}'s wallet is offline. Ask them to open Wattify, then try again.`);
    }

    const tariff = await currentTariff(this.db);
    const amount = (BigInt(naira) * SHANNONS_PER_CKB) / BigInt(tariff.nairaPerCkb);
    if (amount > wallet.room) {
      const most = Math.floor(toNaira(wallet.room, tariff)).toLocaleString("en-NG");
      throw new ConflictException(`${household.name}'s wallet can take up to ₦${most} more`);
    }
    // On record before any money moves. If the hub stops answering, the payment may still go through, so
    // the top-up stays pending (and the agent must not send it again) until settlePending() finds out.
    let [topup] = await this.db
      .insert(topups)
      .values({ agentId, householdId, naira, amountShannon: amount, status: "pending" })
      .returning();
    const deadline = Date.now() + WAIT_MS;
    let sent: Payment;
    try {
      sent = await this.hub.call<Payment>("send_payment", {
        target_pubkey: household.pubkey,
        amount: hex(amount),
        keysend: true,
        custom_records: { [TOPUP_RECORD]: tag(topup.id) },
      });
    } catch (e) {
      if (e instanceof ServiceUnavailableException) throw new ServiceUnavailableException(NOT_CONFIRMED);
      await this.finish(topup, null, "failed", (e as Error).message); // refused by the hub: nothing sent
      throw new ConflictException(FAILED);
    }
    try {
      [topup] = await this.db.update(topups).set({ paymentHash: sent.payment_hash }).where(eq(topups.id, topup.id)).returning();
      while (topup.status === "pending" && Date.now() < deadline) {
        await sleep(200);
        topup = await this.settle(topup);
      }
    } catch {
      // Lost the hub or the database mid-way: left pending for settlePending().
    }
    if (topup.status === "pending") throw new ServiceUnavailableException(NOT_CONFIRMED);
    if (topup.status === "failed") throw new ConflictException(FAILED);
    return this.view(topup, household.name);
  }

  /** Top-ups the hub had not confirmed when the agent was answered. */
  private async settlePending() {
    const pending = await this.db
      .select()
      .from(topups)
      .where(and(eq(topups.status, "pending"), lt(topups.createdAt, new Date(Date.now() - WAIT_MS))));
    for (const topup of pending) await this.settle(topup);
  }

  /** Records how a pending top-up's payment ended, if it has, and returns the top-up as it now stands. */
  private async settle(topup: Topup): Promise<Topup> {
    const payment = await this.payment(topup);
    if (!payment) {
      return Date.now() - topup.createdAt.getTime() < NEVER_SENT_MS ? topup : this.finish(topup, null, "failed");
    }
    if (payment.status === "Success") return this.finish(topup, payment.payment_hash, "succeeded");
    if (payment.status === "Failed") return this.finish(topup, payment.payment_hash, "failed", payment.failed_error);
    if (topup.paymentHash) return topup;
    const [found] = await this.db
      .update(topups)
      .set({ paymentHash: payment.payment_hash })
      .where(eq(topups.id, topup.id))
      .returning();
    return found;
  }

  /** The hub's payment for a top-up: by its hash, or by the record it carries if the hub never returned one. */
  private async payment(topup: Topup): Promise<Payment | undefined> {
    if (topup.paymentHash) return this.hub.call<Payment>("get_payment", { payment_hash: topup.paymentHash });
    // fnn lists payments in hash order, so the whole list is searched.
    for (let after: string | undefined; ; ) {
      const page = await this.hub.call<{ payments: Payment[]; last_cursor?: string }>("list_payments", {
        limit: hex(500),
        after,
      });
      const found = page.payments.find((p) => p.custom_records?.[TOPUP_RECORD] === tag(topup.id));
      if (found || page.payments.length === 0) return found;
      after = page.last_cursor;
    }
  }

  private async finish(topup: Topup, paymentHash: string | null, status: "succeeded" | "failed", error?: string) {
    const [finished] = await this.db
      .update(topups)
      .set({ paymentHash, status })
      .where(and(eq(topups.id, topup.id), eq(topups.status, "pending")))
      .returning();
    if (!finished) return topup; // settled by the other path meanwhile
    await this.audit.record(topup.agentId, `topup.${status}`, topup.householdId, {
      naira: topup.naira,
      amountShannon: topup.amountShannon.toString(),
      paymentHash,
      error: error ?? (paymentHash ? undefined : "the hub never sent it"),
    });
    return finished;
  }

  async recent(agentId: string): Promise<TopupView[]> {
    const rows = await this.db
      .select({ topup: topups, household: users.displayName })
      .from(topups)
      .innerJoin(households, eq(topups.householdId, households.id))
      .innerJoin(users, eq(households.userId, users.id))
      .where(eq(topups.agentId, agentId))
      .orderBy(desc(topups.id))
      .limit(20);
    return rows.map((r) => this.view(r.topup, r.household));
  }

  async summary(agentId: string): Promise<AgentSummary> {
    const { hubFeeMillionths } = await this.onboarding.config();
    // What the hub charged to forward each household payment; fnn rounds each fee up.
    const fees = (where: SQL) =>
      this.db
        .select({
          fees: sql<string>`coalesce(sum((${ticks.amountShannon} * ${hubFeeMillionths} + 999999) / 1000000), 0)::text`,
        })
        .from(ticks)
        .where(where);
    const paid = eq(ticks.status, "paid");
    const [[mine], [today], [total], tariff] = await Promise.all([
      this.db
        .select({ n: count(), naira: sum(topups.naira) })
        .from(topups)
        .where(and(eq(topups.agentId, agentId), eq(topups.status, "succeeded"), gte(topups.createdAt, startOfToday))),
      fees(and(paid, gte(ticks.paidAt, startOfToday))!),
      fees(paid),
      currentTariff(this.db),
    ]);
    return {
      topups: mine.n,
      naira: Number(mine.naira ?? 0),
      feesTodayShannon: today.fees,
      feesShannon: total.fees,
      hubFeeMillionths,
      tariff,
    };
  }

  /**
   * Households the hub has a ready channel with, by pubkey: what it can still send each, and whether their
   * wallet is connected. A wallet runs in the household's browser, so it can only be paid while that is open.
   */
  private async wallets() {
    const [{ channels }, { peers }] = await Promise.all([
      this.hub.call<{ channels: { pubkey: string; state: { state_name: string }; local_balance: string }[] }>(
        "list_channels",
        {},
      ),
      this.hub.call<{ peers: { pubkey: string }[] }>("list_peers"),
    ]);
    const online = new Set(peers.map((p) => p.pubkey));
    return new Map(
      channels
        .filter((c) => c.state.state_name === "ChannelReady")
        .map((c) => [c.pubkey, { room: BigInt(c.local_balance), online: online.has(c.pubkey) }]),
    );
  }

  private view(t: typeof topups.$inferSelect, household: string): TopupView {
    return {
      id: t.id,
      household,
      naira: t.naira,
      amountShannon: t.amountShannon.toString(),
      paymentHash: t.paymentHash,
      status: t.status,
      createdAt: t.createdAt.toISOString(),
    };
  }
}
