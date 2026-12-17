import { ConflictException, Inject, Injectable } from "@nestjs/common";
import { households, meters, topups, users, type Db } from "@wattify/db";
import { SHANNONS_PER_CKB, type AgentHousehold, type TopupBody, type TopupView } from "@wattify/shared";
import { desc, eq } from "drizzle-orm";
import { setTimeout as sleep } from "node:timers/promises";
import { AuditService } from "../audit/audit.service.js";
import { DB } from "../db.module.js";
import { FiberRpc, hex, HUB } from "../fiber/fiber-rpc.js";
import { currentTariff } from "../tariff.js";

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
    private readonly audit: AuditService,
  ) {}

  async households(): Promise<AgentHousehold[]> {
    const [rows, ready] = await Promise.all([
      this.db
        .select({ id: households.id, name: users.displayName, meter: meters.name, pubkey: users.fiberPubkey })
        .from(households)
        .innerJoin(users, eq(households.userId, users.id))
        .leftJoin(meters, eq(meters.householdId, households.id))
        .orderBy(meters.name),
      this.readyWallets(),
    ]);
    return rows.map(({ pubkey, ...row }) => ({ ...row, canTopUp: pubkey !== null && ready.has(pubkey) }));
  }

  /** The agent took cash; the hub sends the same value to the household's wallet (keysend). */
  async topup(agentId: string, { householdId, naira }: TopupBody): Promise<TopupView> {
    const [household] = await this.db
      .select({ name: users.displayName, pubkey: users.fiberPubkey })
      .from(households)
      .innerJoin(users, eq(households.userId, users.id))
      .where(eq(households.id, householdId));
    if (!household?.pubkey || !(await this.readyWallets()).has(household.pubkey)) {
      throw new ConflictException("This household's wallet is not set up yet");
    }

    const { nairaPerCkb } = await currentTariff(this.db);
    const amount = (BigInt(naira) * SHANNONS_PER_CKB) / BigInt(nairaPerCkb);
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

  /** Households the hub has a ready channel with, by pubkey. */
  private async readyWallets() {
    const { channels } = await this.hub.call<{ channels: { pubkey: string; state: { state_name: string } }[] }>(
      "list_channels",
      {},
    );
    return new Set(channels.filter((c) => c.state.state_name === "ChannelReady").map((c) => c.pubkey));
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
