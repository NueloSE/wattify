import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import { households, meters, powerSessions, ticks, topups, users, type Db } from "@wattify/db";
import type {
  Appliance, HouseholdView, LimitsBody, Receipt, ReceiptDetail, SessionReceipt, TopupReceipt,
} from "@wattify/shared";
import { and, desc, eq, sql, type SQL } from "drizzle-orm";
import { AuditService } from "../audit/audit.service.js";
import { BillingService } from "../billing/billing.service.js";
import { DB } from "../db.module.js";
import { householdOf } from "../households.js";
import { currentTariff } from "../tariff.js";

const RECENT = 50;

@Injectable()
export class HouseholdService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly billing: BillingService,
    private readonly audit: AuditService,
  ) {}

  async view(userId: string): Promise<HouseholdView> {
    const household = await householdOf(this.db, userId);
    const [[user], [meter], tariff] = await Promise.all([
      this.db.select({ name: users.displayName }).from(users).where(eq(users.id, userId)),
      this.db.select({ name: meters.name }).from(meters).where(eq(meters.householdId, household.id)),
      currentTariff(this.db),
    ]);
    return {
      name: user.name,
      meter: meter?.name ?? null,
      tariff,
      capPerSessionShannon: household.capPerSession.toString(),
    };
  }

  async setLimits(userId: string, { capPerSession }: LimitsBody) {
    const household = await householdOf(this.db, userId);
    const cap = BigInt(capPerSession);
    await this.db.update(households).set({ capPerSession: cap }).where(eq(households.id, household.id));
    this.billing.setCap(household.id, cap);
    await this.audit.record(userId, "household.limits", household.id, { capPerSession });
  }

  /** Power sessions that cost something, and the agent top-ups that paid for them, newest first. */
  async receipts(userId: string): Promise<Receipt[]> {
    const household = await householdOf(this.db, userId);
    const [sessions, credits] = await Promise.all([
      this.sessions(eq(powerSessions.householdId, household.id)),
      this.db
        .select()
        .from(topups)
        .where(and(eq(topups.householdId, household.id), eq(topups.status, "succeeded")))
        .orderBy(desc(topups.createdAt))
        .limit(RECENT),
    ]);
    const receipts: Receipt[] = [
      ...sessions.filter((s) => s.payments > 0 || s.endedAt === null),
      ...credits.map(
        (t): TopupReceipt => ({
          kind: "topup",
          id: t.id,
          naira: t.naira,
          amountShannon: t.amountShannon.toString(),
          paymentHash: t.paymentHash,
          createdAt: t.createdAt.toISOString(),
        }),
      ),
    ];
    const time = (r: Receipt) => (r.kind === "session" ? r.startedAt : r.createdAt);
    return receipts.sort((a, b) => time(b).localeCompare(time(a))).slice(0, RECENT);
  }

  async receipt(userId: string, sessionId: string): Promise<ReceiptDetail> {
    const household = await householdOf(this.db, userId);
    const [session] = await this.sessions(
      and(eq(powerSessions.householdId, household.id), eq(powerSessions.id, sessionId)),
    );
    if (!session) throw new NotFoundException("No such receipt");
    const payments = await this.db
      .select({ paymentHash: ticks.paymentHash, amountShannon: ticks.amountShannon, energyMwh: ticks.energyMwh, paidAt: ticks.paidAt })
      .from(ticks)
      .where(and(eq(ticks.sessionId, sessionId), eq(ticks.status, "paid")))
      .orderBy(ticks.paidAt);
    return {
      session,
      payments: payments.map((p) => ({
        paymentHash: p.paymentHash,
        amountShannon: p.amountShannon.toString(),
        energyMwh: Number(p.energyMwh),
        paidAt: p.paidAt!.toISOString(),
      })),
    };
  }

  private async sessions(where: SQL | undefined): Promise<SessionReceipt[]> {
    const paid = sql`${ticks.status} = 'paid'`;
    const rows = await this.db
      .select({
        id: powerSessions.id,
        appliance: powerSessions.appliance,
        startedAt: powerSessions.startedAt,
        endedAt: powerSessions.endedAt,
        energyMwh: powerSessions.energyMwh,
        paidShannon: sql<string>`coalesce(sum(${ticks.amountShannon}) filter (where ${paid}), 0)::text`,
        payments: sql<number>`count(${ticks.id}) filter (where ${paid})`.mapWith(Number),
      })
      .from(powerSessions)
      .leftJoin(ticks, eq(ticks.sessionId, powerSessions.id))
      .where(where)
      .groupBy(powerSessions.id)
      .orderBy(desc(powerSessions.startedAt))
      .limit(RECENT);
    return rows.map((r) => ({
      kind: "session",
      id: r.id,
      appliance: r.appliance as Appliance,
      startedAt: r.startedAt.toISOString(),
      endedAt: r.endedAt?.toISOString() ?? null,
      energyMwh: r.energyMwh === null ? null : Number(r.energyMwh),
      paidShannon: r.paidShannon,
      payments: r.payments,
    }));
  }
}
