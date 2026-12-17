import {
  BadRequestException, ConflictException, Inject, Injectable, Logger, NotFoundException, type OnModuleDestroy,
  type OnModuleInit,
} from "@nestjs/common";
import { appliances, households, meters, powerSessions, ticks, type Db } from "@wattify/db";
import {
  costShannons, energyMwh as energyFor, MAX_LOAD_W, totalWatts, type ApplianceView, type BlockInvoice, type SessionView, type Tariff,
} from "@wattify/shared";
import { and, count, eq, inArray, sum } from "drizzle-orm";
import { AuditService } from "../audit/audit.service.js";
import { DB } from "../db.module.js";
import { FiberRpc, hex, OPERATOR } from "../fiber/fiber-rpc.js";
import { MeterEngine } from "../meters/meter-engine.js";
import { currentTariff } from "../tariff.js";

// PLAN §4.4. The browser asks for an invoice every tick; each one tops credit up to TARGET_S
// seconds of the current load, so a payment lands every tick and power stops within a tick
// after payments stop. The margin over one tick covers payment latency (about 1.2 s on a phone).
const TARGET_S = 9;
const MAX_BLOCK_S = 10;
const MIN_BLOCK_S = 1;
const INVOICE_EXPIRY_S = 60;
const IDLE_MS = 60_000;

interface Session {
  id: string;
  householdId: string;
  meterId: string;
  load: ApplianceView[];
  /** Names of everything switched on at some point, for the receipt. */
  appliances: string[];
  startedAt: Date;
  startTotalMwh: bigint;
  tariff: Tariff;
  capPerPayment: bigint;
  capPerSession: bigint;
  /** Paid plus still-payable invoices, checked against the session cap. */
  committedShannon: bigint;
  paidShannon: bigint;
  payments: number;
  lastSeen: number;
}

interface Pending {
  sessionId: string;
  meterId: string;
  invoice: BlockInvoice;
  expiresAt: number;
}

/**
 * Power sessions and the credit ledger. Money counts only when the operator node reports an
 * invoice as Paid (PLAN §3.3). Active sessions and unpaid invoices are kept in memory and
 * reloaded from Postgres on start, so a restart loses nothing. One api instance runs billing.
 */
@Injectable()
export class BillingService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(BillingService.name);
  private readonly sessions = new Map<string, Session>();
  private readonly pending = new Map<string, Pending>(); // by payment hash
  private timer?: NodeJS.Timeout;
  private checking = false;

  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(OPERATOR) private readonly operator: FiberRpc,
    private readonly engine: MeterEngine,
    private readonly audit: AuditService,
  ) {}

  async onModuleInit() {
    const active = await this.db.select().from(powerSessions).where(eq(powerSessions.status, "active"));
    for (const row of active) {
      const session = await this.load(row);
      this.sessions.set(session.id, session);
      await this.engine.setLoad(session.meterId, session.load);
    }
    const unpaid = await this.db
      .select({ tick: ticks, meterId: powerSessions.meterId })
      .from(ticks)
      .innerJoin(powerSessions, eq(ticks.sessionId, powerSessions.id))
      .where(eq(ticks.status, "pending"));
    for (const { tick, meterId } of unpaid) {
      this.pending.set(tick.paymentHash, {
        sessionId: tick.sessionId,
        meterId,
        invoice: {
          invoice: tick.invoice,
          paymentHash: tick.paymentHash,
          amountShannon: tick.amountShannon.toString(),
          energyMwh: Number(tick.energyMwh),
        },
        expiresAt: tick.expiresAt.getTime(),
      });
    }
    this.timer = setInterval(() => void this.check(), 1000);
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  active(householdId: string): SessionView | null {
    const session = [...this.sessions.values()].find((s) => s.householdId === householdId);
    return session ? this.view(session) : null;
  }

  /** Starts a session with these appliances on, or changes what is on in the running one. */
  async start(householdId: string, ids: string[]): Promise<SessionView> {
    const load = await this.db
      .select({ id: appliances.id, name: appliances.name, watts: appliances.watts })
      .from(appliances)
      .where(and(eq(appliances.householdId, householdId), inArray(appliances.id, ids)))
      .orderBy(appliances.createdAt, appliances.watts);
    if (load.length !== ids.length) throw new NotFoundException("One of these appliances was removed");
    const watts = totalWatts(load);
    if (watts > MAX_LOAD_W) {
      throw new BadRequestException(`That is ${watts} W. Your connection takes up to ${MAX_LOAD_W} W at a time.`);
    }

    let session = [...this.sessions.values()].find((s) => s.householdId === householdId);
    if (session) {
      session.load = load;
      session.appliances = [...new Set([...session.appliances, ...load.map((a) => a.name)])];
      await this.db
        .update(powerSessions)
        .set({ load, appliances: session.appliances })
        .where(eq(powerSessions.id, session.id));
    } else {
      const [meter] = await this.db.select({ id: meters.id }).from(meters).where(eq(meters.householdId, householdId));
      if (!meter) throw new NotFoundException("No meter is linked to this household");
      const { totalMwh } = await this.engine.snapshot(meter.id);
      const [row] = await this.db
        .insert(powerSessions)
        .values({
          householdId,
          meterId: meter.id,
          load,
          appliances: load.map((a) => a.name),
          startTotalMwh: BigInt(totalMwh),
        })
        .returning();
      session = await this.load(row);
      this.sessions.set(session.id, session);
      await this.audit.record(null, "session.started", session.id, { householdId, watts });
    }
    session.lastSeen = Date.now();
    await this.engine.setLoad(session.meterId, load);
    await this.engine.switchOn(session.meterId); // credit left from an earlier session
    return this.view(session);
  }

  /** The invoice the browser should pay now, or null while credit is ahead of the load. */
  async nextInvoice(householdId: string, sessionId: string): Promise<BlockInvoice | null> {
    const session = this.owned(householdId, sessionId);
    session.lastSeen = Date.now();
    await this.settle(sessionId);

    // One payment in flight per session: hand out the unpaid invoice again rather than a new one.
    const inFlight = [...this.pending.values()].find((p) => p.sessionId === sessionId);
    if (inFlight) return inFlight.invoice;

    const { creditMwh } = await this.engine.snapshot(session.meterId);
    await this.engine.switchOn(session.meterId);
    const mwhPerSecond = totalWatts(session.load) / 3.6;
    const seconds = Math.min(TARGET_S - creditMwh / mwhPerSecond, MAX_BLOCK_S);
    if (seconds < MIN_BLOCK_S) return null;

    // At a high load and tariff a block covers fewer seconds, so it never costs more than the per-payment cap.
    const energyMwh = Math.min(
      Math.ceil(seconds * mwhPerSecond),
      Number(energyFor(session.capPerPayment, session.tariff)),
    );
    const amount = costShannons(BigInt(energyMwh), session.tariff);
    if (session.committedShannon + amount > session.capPerSession) {
      throw new ConflictException("This session reached its spending cap");
    }

    const { invoice_address, invoice } = await this.operator.call<{
      invoice_address: string;
      invoice: { data: { payment_hash: string } };
    }>("new_invoice", {
      amount: hex(amount),
      currency: "Fibt",
      expiry: hex(INVOICE_EXPIRY_S),
      // Browser nodes know no network graph; they hand the payment to the hub as a trampoline.
      allow_trampoline_routing: true,
    });
    const paymentHash = invoice.data.payment_hash;
    const expiresAt = Date.now() + INVOICE_EXPIRY_S * 1000;
    await this.db.insert(ticks).values({
      sessionId,
      paymentHash,
      invoice: invoice_address,
      amountShannon: amount,
      energyMwh: BigInt(energyMwh),
      expiresAt: new Date(expiresAt),
    });
    session.committedShannon += amount;
    const block = { invoice: invoice_address, paymentHash, amountShannon: amount.toString(), energyMwh };
    this.pending.set(paymentHash, { sessionId, meterId: session.meterId, invoice: block, expiresAt });
    return block;
  }

  /** A new spending limit also applies to the running session. */
  setCap(householdId: string, capPerSession: bigint) {
    for (const session of this.sessions.values()) {
      if (session.householdId === householdId) session.capPerSession = capPerSession;
    }
  }

  async stop(householdId: string, sessionId: string): Promise<SessionView> {
    const session = this.owned(householdId, sessionId);
    await this.end(session, "stopped");
    return this.view(session);
  }

  private async check() {
    if (this.checking) return;
    this.checking = true;
    try {
      await this.settle();
      const idleSince = Date.now() - IDLE_MS;
      for (const session of this.sessions.values()) {
        if (session.lastSeen < idleSince) await this.end(session, "idle");
      }
    } catch (e) {
      this.logger.error((e as Error).message);
    } finally {
      this.checking = false;
    }
  }

  /** Credits invoices the operator node reports Paid, and retires expired ones. */
  private async settle(sessionId?: string) {
    for (const [hash, p] of this.pending) {
      if (sessionId && p.sessionId !== sessionId) continue;
      const { status } = await this.operator.call<{ status: string }>("get_invoice", { payment_hash: hash });
      if (status === "Paid") {
        this.pending.delete(hash);
        // The status guard makes crediting happen once even if two checks race.
        const [paid] = await this.db
          .update(ticks)
          .set({ status: "paid", paidAt: new Date() })
          .where(and(eq(ticks.paymentHash, hash), eq(ticks.status, "pending")))
          .returning({ id: ticks.id });
        if (!paid) continue;
        await this.engine.addCredit(p.meterId, p.invoice.energyMwh);
        const session = this.sessions.get(p.sessionId);
        if (session) {
          session.paidShannon += BigInt(p.invoice.amountShannon);
          session.payments++;
          await this.engine.switchOn(p.meterId);
        }
      } else if (status !== "Received" && Date.now() > p.expiresAt) {
        if (status === "Open") await this.operator.call("cancel_invoice", { payment_hash: hash });
        this.pending.delete(hash);
        await this.db.update(ticks).set({ status: "expired" }).where(eq(ticks.paymentHash, hash));
        const session = this.sessions.get(p.sessionId);
        if (session) session.committedShannon -= BigInt(p.invoice.amountShannon);
      }
    }
  }

  private async end(session: Session, reason: "stopped" | "idle") {
    this.sessions.delete(session.id);
    await this.engine.switchOff(session.meterId);
    const { totalMwh } = await this.engine.snapshot(session.meterId);
    const energyMwh = BigInt(totalMwh) - session.startTotalMwh;
    await this.db
      .update(powerSessions)
      .set({ status: "ended", endReason: reason, energyMwh, endedAt: new Date() })
      .where(eq(powerSessions.id, session.id));
    await this.audit.record(null, "session.ended", session.id, {
      reason,
      energyMwh: Number(energyMwh),
      paidShannon: session.paidShannon.toString(),
      payments: session.payments,
    });
  }

  private owned(householdId: string, sessionId: string) {
    const session = this.sessions.get(sessionId);
    if (!session || session.householdId !== householdId) throw new NotFoundException("No such active session");
    return session;
  }

  private async load(row: typeof powerSessions.$inferSelect): Promise<Session> {
    const [caps] = await this.db
      .select({ capPerPayment: households.capPerPayment, capPerSession: households.capPerSession })
      .from(households)
      .where(eq(households.id, row.householdId));
    const totals = async (status: "paid" | "pending") => {
      const [t] = await this.db
        .select({ amount: sum(ticks.amountShannon), n: count() })
        .from(ticks)
        .where(and(eq(ticks.sessionId, row.id), eq(ticks.status, status)));
      return { amount: BigInt(t.amount ?? 0), n: t.n };
    };
    const [paid, pending] = await Promise.all([totals("paid"), totals("pending")]);
    return {
      id: row.id,
      householdId: row.householdId,
      meterId: row.meterId,
      load: row.load,
      appliances: row.appliances,
      startedAt: row.startedAt,
      startTotalMwh: row.startTotalMwh,
      tariff: await currentTariff(this.db),
      ...caps,
      committedShannon: paid.amount + pending.amount,
      paidShannon: paid.amount,
      payments: paid.n,
      lastSeen: Date.now(),
    };
  }

  private view(s: Session): SessionView {
    return {
      id: s.id,
      load: s.load,
      startedAt: s.startedAt.toISOString(),
      startTotalMwh: Number(s.startTotalMwh),
      paidShannon: s.paidShannon.toString(),
      payments: s.payments,
    };
  }
}
