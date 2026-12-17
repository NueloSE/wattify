import { ConflictException, Inject, Injectable } from "@nestjs/common";
import { households, meters, ticks, topups, users, type Db } from "@wattify/db";
import {
  SHANNONS_PER_CKB, toNaira, type AgentHousehold, type AgentSummary, type TopupBody, type TopupView,
} from "@wattify/shared";
import { and, count, desc, eq, gte, sql, sum, type SQL } from "drizzle-orm";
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
}

@Injectable()
export class AgentService {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(HUB) private readonly hub: FiberRpc,
    private readonly onboarding: OnboardingService,
    private readonly audit: AuditService,
  ) {}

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
    let payment = await this.hub.call<Payment>("send_payment", {
      target_pubkey: household.pubkey,
      amount: hex(amount),
      keysend: true,
    });
    while (payment.status !== "Success" && payment.status !== "Failed") {
      await sleep(200);
      payment = await this.hub.call<Payment>("get_payment", { payment_hash: payment.payment_hash });
    }

    const status = payment.status === "Success" ? "succeeded" : "failed";
    const [row] = await this.db
      .insert(topups)
      .values({ agentId, householdId, naira, amountShannon: amount, paymentHash: payment.payment_hash, status })
      .returning();
    await this.audit.record(agentId, `topup.${status}`, householdId, {
      naira,
      amountShannon: amount.toString(),
      paymentHash: payment.payment_hash,
      error: payment.failed_error,
    });
    if (status === "failed") throw new ConflictException(`Top-up failed: ${payment.failed_error}`);
    return this.view(row, household.name);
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
