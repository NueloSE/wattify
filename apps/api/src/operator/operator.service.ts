import { ConflictException, Inject, Injectable, Logger } from "@nestjs/common";
import { households, meters, powerSessions, tariffs, ticks, users, type Db } from "@wattify/db";
import {
  PAGE_SIZE, SHANNONS_PER_CKB, type OperatorChannels, type OperatorMeter, type OperatorOverview, type OperatorPayment,
  type Page, type TariffBody, type TariffView,
} from "@wattify/shared";
import { and, count, desc, eq, gte, sql, sum } from "drizzle-orm";
import { setTimeout as sleep } from "node:timers/promises";
import { AuditService } from "../audit/audit.service.js";
import { DB } from "../db.module.js";
import { FiberRpc, hex, HUB, OPERATOR } from "../fiber/fiber-rpc.js";
import { MeterEngine } from "../meters/meter-engine.js";
import { OnboardingService } from "../onboarding/onboarding.service.js";
import { currentTariff } from "../tariff.js";
import { startOfToday } from "../today.js";

// The replacement channel the hub opens on a cash-out (PLAN §4.2).
const CHANNEL_SHANNONS = 1000n * SHANNONS_PER_CKB;
const OPEN_TIMEOUT_MS = 15 * 60_000;
/** Below this, the hub can soon no longer pass households' payments on to the operator. */
const LOW_ROOM = 100n * SHANNONS_PER_CKB;

interface NodeChannel {
  channel_id: string;
  state: { state_name: string };
  local_balance: string;
  remote_balance: string;
  created_at: string; // ms, hex
  shutdown_transaction_hash?: string;
}
const isReady = (c: NodeChannel) => c.state.state_name === "ChannelReady";
const isOpening = (c: NodeChannel) => !isReady(c) && !["ShuttingDown", "Closed"].includes(c.state.state_name);

@Injectable()
export class OperatorService {
  private readonly logger = new Logger(OperatorService.name);
  private cashout: OperatorChannels["cashout"] = null;

  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(HUB) private readonly hub: FiberRpc,
    @Inject(OPERATOR) private readonly operator: FiberRpc,
    private readonly engine: MeterEngine,
    private readonly onboarding: OnboardingService,
    private readonly audit: AuditService,
  ) {}

  async overview(): Promise<OperatorOverview> {
    const [list, [today], [active], channels, tariff] = await Promise.all([
      this.meters(),
      this.db
        .select({ energy: sum(ticks.energyMwh), amount: sum(ticks.amountShannon), n: count() })
        .from(ticks)
        .where(and(eq(ticks.status, "paid"), gte(ticks.paidAt, startOfToday))),
      this.db.select({ n: count() }).from(powerSessions).where(eq(powerSessions.status, "active")),
      this.nodeChannels(),
      currentTariff(this.db),
    ]);
    return {
      meters: list.length,
      metersOn: list.filter((m) => m.powerOn).length,
      sessions: active.n,
      energyTodayMwh: Number(today.energy ?? 0),
      paidTodayShannon: today.amount ?? "0",
      paymentsToday: today.n,
      revenueShannon: channels
        .filter(isReady)
        .reduce((total, c) => total + BigInt(c.local_balance), 0n)
        .toString(),
      tariff,
    };
  }

  /** Every meter with its live state from the meter engine. */
  async meters(): Promise<OperatorMeter[]> {
    const rows = await this.db
      .select({ id: meters.id, name: meters.name, household: users.displayName })
      .from(meters)
      .leftJoin(households, eq(meters.householdId, households.id))
      .leftJoin(users, eq(households.userId, users.id))
      .orderBy(sql`length(${meters.name})`, meters.name);
    return Promise.all(
      rows.map(async (row) => {
        const { powerOn, watts, appliances, creditMwh, totalMwh } = await this.engine.snapshot(row.id);
        return { ...row, powerOn, watts, appliances, creditMwh, totalMwh };
      }),
    );
  }

  /** Paid block invoices, newest first: page `page` from 1. */
  async payments(page: number): Promise<Page<OperatorPayment>> {
    const paid = eq(ticks.status, "paid");
    const [rows, [{ n }]] = await Promise.all([
      this.db
        .select({
          id: ticks.id,
          paymentHash: ticks.paymentHash,
          amountShannon: ticks.amountShannon,
          energyMwh: ticks.energyMwh,
          paidAt: ticks.paidAt,
          household: users.displayName,
          meter: meters.name,
        })
        .from(ticks)
        .innerJoin(powerSessions, eq(ticks.sessionId, powerSessions.id))
        .innerJoin(households, eq(powerSessions.householdId, households.id))
        .innerJoin(users, eq(households.userId, users.id))
        .innerJoin(meters, eq(powerSessions.meterId, meters.id))
        .where(paid)
        .orderBy(desc(ticks.paidAt), desc(ticks.id))
        .limit(PAGE_SIZE)
        .offset((page - 1) * PAGE_SIZE),
      this.db.select({ n: count() }).from(ticks).where(paid),
    ]);
    return {
      items: rows.map((r) => ({
        ...r,
        amountShannon: r.amountShannon.toString(),
        energyMwh: Number(r.energyMwh),
        paidAt: r.paidAt!.toISOString(),
      })),
      total: n,
    };
  }

  async tariffs(): Promise<TariffView[]> {
    const rows = await this.db.select().from(tariffs).orderBy(desc(tariffs.effectiveFrom)).limit(5);
    return rows.map((t) => ({
      nairaPerKwh: t.nairaPerKwh,
      nairaPerCkb: t.nairaPerCkb,
      effectiveFrom: t.effectiveFrom.toISOString(),
    }));
  }

  /** Applies to power sessions that start from now; running ones keep the price they started with. */
  async setTariff(userId: string, { nairaPerKwh }: TariffBody) {
    const { nairaPerCkb } = await currentTariff(this.db);
    await this.db.insert(tariffs).values({ nairaPerKwh, nairaPerCkb });
    await this.audit.record(userId, "operator.tariff", null, { nairaPerKwh, nairaPerCkb });
  }

  async channels(): Promise<OperatorChannels> {
    const channels = await this.nodeChannels(true);
    return {
      channels: channels.slice(0, 6).map((c) => ({
        channelId: c.channel_id,
        state: c.state.state_name,
        localShannon: BigInt(c.local_balance).toString(),
        remoteShannon: BigInt(c.remote_balance).toString(),
        createdAt: new Date(Number(c.created_at)).toISOString(),
        closeTx: c.shutdown_transaction_hash ?? null,
      })),
      cashout: this.cashout,
    };
  }

  /**
   * Sends the operator's revenue on-chain by closing its oldest channel with the hub. The hub opens a
   * new channel first, so households keep paying throughout.
   */
  async cashOut(userId: string) {
    if (this.cashout && this.cashout.state !== "failed") throw new ConflictException("A cash-out is already running");
    const channels = await this.nodeChannels();
    const ready = channels.filter(isReady);
    if (ready.length === 0) throw new ConflictException("There is no open channel to cash out");
    const old = ready.at(-1)!;
    this.cashout = { state: "opening" };
    await this.audit.record(userId, "operator.cashout", old.channel_id, {
      revenueShannon: BigInt(old.local_balance).toString(),
    });
    // A spare channel left by a cash-out the api did not finish (a restart) is used rather than a third.
    this.replace(old.channel_id, ready.length > 1 || channels.some(isOpening)).then(
      () => (this.cashout = null),
      (e: Error) => {
        this.logger.error(e.message);
        this.cashout = { state: "failed", error: e.message };
      },
    );
  }

  private async replace(oldId: string, spare: boolean) {
    if (!spare) {
      const { pubkey } = await this.operator.call<{ pubkey: string }>("node_info");
      await this.hub.call("open_channel", { pubkey, funding_amount: hex(CHANNEL_SHANNONS), public: true });
    }
    const deadline = Date.now() + OPEN_TIMEOUT_MS;
    while (!(await this.nodeChannels()).some((c) => isReady(c) && c.channel_id !== oldId)) {
      if (Date.now() > deadline) throw new Error("The new channel did not open within 15 minutes");
      await sleep(5000);
    }
    this.cashout = { state: "closing" };
    // Cooperative close; the operator's side goes to the operator node's own address.
    await this.operator.call("shutdown_channel", { channel_id: oldId });
  }

  /** Warns when households' payments are about to stop reaching the operator; a cash-out resets it. */
  async fundsWarnings(): Promise<string[]> {
    // The operator's channels: the hub's side is the remote balance.
    const room = (await this.nodeChannels()).filter(isReady).reduce((sum, c) => sum + BigInt(c.remote_balance), 0n);
    if (room >= LOW_ROOM) return [];
    return [`The hub can pass on only ${room / SHANNONS_PER_CKB} CKB more to the operator: cash out on the operator dashboard.`];
  }

  /** The operator's channels with the hub, newest first. */
  private async nodeChannels(includeClosed = false) {
    const { hubPubkey } = await this.onboarding.config();
    const { channels } = await this.operator.call<{ channels: NodeChannel[] }>("list_channels", {
      pubkey: hubPubkey,
      include_closed: includeClosed,
    });
    return channels.sort((a, b) => Number(b.created_at) - Number(a.created_at));
  }
}
