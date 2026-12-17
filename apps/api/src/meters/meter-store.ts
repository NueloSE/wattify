import { Inject, Injectable } from "@nestjs/common";
import { households, meters, type Db } from "@wattify/db";
import { eq } from "drizzle-orm";
import { DB } from "../db.module.js";

export interface MeterRow {
  id: string;
  name: string;
  creditMwh: bigint;
  totalMwh: bigint;
}

@Injectable()
export class MeterStore {
  constructor(@Inject(DB) private readonly db: Db) {}

  async load(id: string): Promise<MeterRow> {
    const [row] = await this.db
      .select({ id: meters.id, name: meters.name, creditMwh: meters.creditMwh, totalMwh: meters.totalMwh })
      .from(meters)
      .where(eq(meters.id, id));
    return row;
  }

  async save(id: string, creditMwh: bigint, totalMwh: bigint) {
    await this.db.update(meters).set({ creditMwh, totalMwh }).where(eq(meters.id, id));
  }

  async meterOfUser(userId: string): Promise<string | undefined> {
    const [row] = await this.db
      .select({ id: meters.id })
      .from(meters)
      .innerJoin(households, eq(meters.householdId, households.id))
      .where(eq(households.userId, userId));
    return row?.id;
  }
}
