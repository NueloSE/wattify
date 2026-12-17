// Demo data: one tariff and five simulated meters, with no credit (credit is bought over Fiber).
// Safe to run more than once.
import { createDb, meters, tariffs } from "./index.js";

const { db, pool } = createDb(process.env.DATABASE_URL!);

if ((await db.select().from(tariffs).limit(1)).length === 0) {
  await db.insert(tariffs).values({ nairaPerKwh: 300, nairaPerCkb: 10 });
}
await db
  .insert(meters)
  .values([1, 2, 3, 4, 5].map((n) => ({ name: `Home ${n}` })))
  .onConflictDoNothing({ target: meters.name });

await pool.end();
console.log("seeded");
