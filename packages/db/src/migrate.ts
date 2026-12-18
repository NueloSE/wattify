import { migrate } from "drizzle-orm/node-postgres/migrator";
import { createDb } from "./index.js";

const { db, pool } = createDb(process.env.MIGRATION_DATABASE_URL!);
await migrate(db, { migrationsFolder: new URL("../migrations", import.meta.url).pathname });
await pool.end();
console.log("migrations applied");
