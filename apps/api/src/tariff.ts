import { tariffs, type Db } from "@wattify/db";
import type { Tariff } from "@wattify/shared";
import { desc } from "drizzle-orm";

export async function currentTariff(db: Db): Promise<Tariff> {
  const [tariff] = await db
    .select({ nairaPerKwh: tariffs.nairaPerKwh, nairaPerCkb: tariffs.nairaPerCkb })
    .from(tariffs)
    .orderBy(desc(tariffs.effectiveFrom))
    .limit(1);
  return tariff;
}
