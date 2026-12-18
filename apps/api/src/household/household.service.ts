import { ConflictException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { appliances, households, meters, powerSessions, ticks, topups, users, type Db } from "@wattify/db";
import {
  PAGE_SIZE, type ApplianceBody, type ApplianceView, type HouseholdView, type LimitsBody, type Receipt,
  type Page, type ReceiptDetail, type SessionReceipt, type TopupReceipt,
} from "@wattify/shared";
import { and, count, desc, eq, exists, isNull, or, sql, type SQL } from "drizzle-orm";
import { AuditService } from "../audit/audit.service.js";
import { BillingService } from "../billing/billing.service.js";
import { DB } from "../db.module.js";
import { householdOf } from "../households.js";
import { currentTariff } from "../tariff.js";

@Injectable()
export class HouseholdService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly billing: BillingService,
    private readonly audit: AuditService,
  ) {}

  async view(userId: string): Promise<HouseholdView> {
    const household = await householdOf(this.db, userId);
    const [[user], [meter], tariff, list] = await Promise.all([
      this.db.select({ name: users.displayName }).from(users).where(eq(users.id, userId)),
      this.db.select({ name: meters.name }).from(meters).where(eq(meters.householdId, household.id)),
      currentTariff(this.db),
      this.db
        .select({ id: appliances.id, name: appliances.name, watts: appliances.watts })
        .from(appliances)
        .where(eq(appliances.householdId, household.id))
        .orderBy(appliances.createdAt, appliances.watts),
    ]);
    return {
      name: user.name,
      meter: meter?.name ?? null,
      tariff,
      capPerSessionShannon: household.capPerSession.toString(),
      appliances: list,
    };
  }

  async addAppliance(userId: string, body: ApplianceBody): Promise<ApplianceView> {
    const household = await householdOf(this.db, userId);
    const [added] = await this.db
      .insert(appliances)
      .values({ householdId: household.id, ...body })
      .onConflictDoNothing()
      .returning({ id: appliances.id, name: appliances.name, watts: appliances.watts });
    if (!added) throw new ConflictException(`You already have "${body.name}"`);
    await this.audit.record(userId, "household.appliance.added", added.id, body);
    return added;
  }

  /** A running session keeps its copy of the load, so removing an appliance never changes it. */
  async removeAppliance(userId: string, id: string) {
    const household = await householdOf(this.db, userId);
    const [removed] = await this.db
      .delete(appliances)
      .where(and(eq(appliances.id, id), eq(appliances.householdId, household.id)))
      .returning({ name: appliances.name });
    if (!removed) throw new NotFoundException("No such appliance");
    await this.audit.record(userId, "household.appliance.removed", id, removed);
  }

  async setLimits(userId: string, { capPerSession }: LimitsBody) {
    const household = await householdOf(this.db, userId);
    const cap = BigInt(capPerSession);
    await this.db.update(households).set({ capPerSession: cap }).where(eq(households.id, household.id));
    this.billing.setCap(household.id, cap);
    await this.audit.record(userId, "household.limits", household.id, { capPerSession });
  }

  /** Power sessions that cost something, and the agent top-ups that paid for them: page `page` (from 1), newest first. */
  async receipts(userId: string, page: number): Promise<Page<Receipt>> {
    const household = await householdOf(this.db, userId);
    // Both lists are newest first, so the first `end` of each hold every receipt up to this page.
    const end = page * PAGE_SIZE;
    const ofHousehold = and(eq(powerSessions.householdId, household.id), this.costs());
    const succeeded = and(eq(topups.householdId, household.id), eq(topups.status, "succeeded"));
    const [sessions, credits, [s], [t]] = await Promise.all([
      this.sessions(ofHousehold, end),
      this.db.select().from(topups).where(succeeded).orderBy(desc(topups.createdAt)).limit(end),
      this.db.select({ n: count() }).from(powerSessions).where(ofHousehold),
      this.db.select({ n: count() }).from(topups).where(succeeded),
    ]);
    const receipts: Receipt[] = [
      ...sessions,
      ...credits.map(
        (t): TopupReceipt => ({
          kind: "topup",
          id: t.id,
          naira: t.naira,
          amountShannon: t.amountShannon.toString(),
          paymentHash: t.paymentHash!, // a succeeded top-up always has one
          createdAt: t.createdAt.toISOString(),
        }),
      ),
    ];
    const time = (r: Receipt) => (r.kind === "session" ? r.startedAt : r.createdAt);
    receipts.sort((a, b) => time(b).localeCompare(time(a)));
    return { items: receipts.slice(end - PAGE_SIZE, end), total: s.n + t.n };
  }

  async receipt(userId: string, sessionId: string): Promise<ReceiptDetail> {
    const household = await householdOf(this.db, userId);
    const [session] = await this.sessions(
      and(eq(powerSessions.householdId, household.id), eq(powerSessions.id, sessionId)),
      1,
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

  /** Sessions worth a receipt: running, or paid for at least once. */
  private costs() {
    const paid = this.db
      .select({ id: ticks.id })
      .from(ticks)
      .where(and(eq(ticks.sessionId, powerSessions.id), eq(ticks.status, "paid")));
    return or(isNull(powerSessions.endedAt), exists(paid));
  }

  private async sessions(where: SQL | undefined, limit: number): Promise<SessionReceipt[]> {
    const paid = sql`${ticks.status} = 'paid'`;
    const rows = await this.db
      .select({
        id: powerSessions.id,
        appliances: powerSessions.appliances,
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
      .limit(limit);
    return rows.map((r) => ({
      kind: "session",
      id: r.id,
      appliances: r.appliances,
      startedAt: r.startedAt.toISOString(),
      endedAt: r.endedAt?.toISOString() ?? null,
      energyMwh: r.energyMwh === null ? null : Number(r.energyMwh),
      paidShannon: r.paidShannon,
      payments: r.payments,
    }));
  }
}
