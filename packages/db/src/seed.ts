// Demo data: one tariff and five simulated meters. Safe to run more than once.
import { createDb, meters, tariffs } from "./index.js";

const DEMO_CREDIT_MWH = 2_000n; // 2 Wh so Phase 1 can show power cutting off; real credit comes from payments

const { db, pool } = createDb(process.env.DATABASE_URL!);

if ((await db.select().from(tariffs).limit(1)).length === 0) {
  await db.insert(tariffs).values({ nairaPerKwh: 300, nairaPerCkb: 10 });
}
await db
  .insert(meters)
  .values([1, 2, 3, 4, 5].map((n) => ({ name: `Home ${n}`, creditMwh: DEMO_CREDIT_MWH })))
  .onConflictDoNothing({ target: meters.name });

await pool.end();
console.log("seeded");
