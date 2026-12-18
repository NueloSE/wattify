import { Controller, Get, Inject } from "@nestjs/common";
import { households, ticks, topups, type Db } from "@wattify/db";
import { count, eq, sum } from "drizzle-orm";
import { DB } from "../db.module.js";

export interface Stats {
  payments: number;
  energyWh: number;
  homes: number;
  topups: number;
}

const FRESH_MS = 15_000;

/** Public totals for the landing page: real figures from this deployment, refreshed every 15 s at most. */
@Controller("stats")
export class StatsController {
  private cached?: { at: number; stats: Promise<Stats> };

  constructor(@Inject(DB) private readonly db: Db) {}

  @Get()
  stats() {
    if (!this.cached || Date.now() - this.cached.at > FRESH_MS) {
      const stats = this.totals();
      stats.catch(() => (this.cached = undefined));
      this.cached = { at: Date.now(), stats };
    }
    return this.cached.stats;
  }

  private async totals(): Promise<Stats> {
    const [[paid], [homes], [cash]] = await Promise.all([
      this.db.select({ n: count(), mwh: sum(ticks.energyMwh) }).from(ticks).where(eq(ticks.status, "paid")),
      this.db.select({ n: count() }).from(households),
      this.db.select({ n: count() }).from(topups).where(eq(topups.status, "succeeded")),
    ]);
    return { payments: paid.n, energyWh: Math.floor(Number(paid.mwh ?? 0) / 1000), homes: homes.n, topups: cash.n };
  }
}
