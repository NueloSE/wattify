import { sql } from "drizzle-orm";

/** Midnight today in Lagos, where the demo's mini-grid runs. */
export const startOfToday = sql`date_trunc('day', now() at time zone 'Africa/Lagos') at time zone 'Africa/Lagos'`;
