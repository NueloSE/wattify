import { sql } from "drizzle-orm";
import {
  bigint, bigserial, customType, integer, jsonb, pgEnum, pgTable, text, timestamp, unique, uniqueIndex, uuid,
} from "drizzle-orm/pg-core";

const bytea = customType<{ data: Uint8Array<ArrayBuffer>; driverData: Buffer }>({
  dataType: () => "bytea",
  toDriver: (value) => Buffer.from(value),
  fromDriver: (value) => new Uint8Array(value),
});

// Money in shannons and energy in milliwatt-hours, never floats.
const shannons = (name: string) => bigint(name, { mode: "bigint" });
const mwh = (name: string) => bigint(name, { mode: "bigint" });

export const role = pgEnum("role", ["household", "agent", "operator"]);
export const meterAdapter = pgEnum("meter_adapter", ["simulated", "shelly"]);
export const sessionStatus = pgEnum("session_status", ["active", "ended"]);
export const tickStatus = pgEnum("tick_status", ["pending", "paid", "expired"]);
export const paymentStatus = pgEnum("payment_status", ["pending", "succeeded", "failed"]);
const at = (name: string) => timestamp(name, { withTimezone: true });

/** One account per passkey; the passkey also derives a household's wallet keys in the browser. */
export const users = pgTable("users", {
  id: uuid("id").primaryKey(),
  role: role("role").notNull(),
  displayName: text("display_name").notNull(),
  credentialId: text("credential_id").notNull().unique(),
  credentialPublicKey: bytea("credential_public_key").notNull(),
  signCount: integer("sign_count").notNull().default(0),
  transports: text("transports").array().notNull().default(sql`'{}'`),
  fiberPubkey: text("fiber_pubkey").unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const households = pgTable("households", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().unique().references(() => users.id),
  capPerPayment: shannons("cap_per_payment").notNull().default(sql`10000000`), // 0.1 CKB
  capPerSession: shannons("cap_per_session").notNull().default(sql`500000000`), // 5 CKB
  // The one treasury deposit that funds the household's channel reserve (PLAN §4.3).
  depositTx: text("deposit_tx"),
  depositAt: at("deposit_at"),
});

export const meters = pgTable("meters", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull().unique(),
  householdId: uuid("household_id").unique().references(() => households.id),
  adapter: meterAdapter("adapter").notNull().default("simulated"),
  creditMwh: mwh("credit_mwh").notNull().default(sql`0`),
  totalMwh: mwh("total_mwh").notNull().default(sql`0`),
});

/** What a household can switch on; the simulated meter draws their watts. */
export const appliances = pgTable(
  "appliances",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    householdId: uuid("household_id").notNull().references(() => households.id),
    name: text("name").notNull(),
    watts: integer("watts").notNull(),
    createdAt: at("created_at").notNull().defaultNow(),
  },
  (t) => [unique().on(t.householdId, t.name)],
);

export const tariffs = pgTable("tariffs", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  nairaPerKwh: integer("naira_per_kwh").notNull(),
  nairaPerCkb: integer("naira_per_ckb").notNull(),
  effectiveFrom: timestamp("effective_from", { withTimezone: true }).notNull().defaultNow(),
});

/** Append-only: the app role gets INSERT and SELECT only (Phase 5). */
export const auditLog = pgTable("audit_log", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  actor: uuid("actor"),
  action: text("action").notNull(),
  entity: text("entity"),
  details: jsonb("details").notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Power on a household's meter, bought block by block while the household's browser keeps paying. */
export const powerSessions = pgTable(
  "power_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    householdId: uuid("household_id").notNull().references(() => households.id),
    meterId: uuid("meter_id").notNull().references(() => meters.id),
    // What is on now (kept for a restart), and every appliance on at some point (for the receipt).
    load: jsonb("load").$type<{ id: string; name: string; watts: number }[]>().notNull().default([]),
    appliances: text("appliances").array().notNull().default(sql`'{}'`),
    status: sessionStatus("status").notNull().default("active"),
    startTotalMwh: mwh("start_total_mwh").notNull(),
    energyMwh: mwh("energy_mwh"), // used during the session, set when it ends
    endReason: text("end_reason"),
    startedAt: at("started_at").notNull().defaultNow(),
    endedAt: at("ended_at"),
  },
  (t) => [uniqueIndex("one_active_session").on(t.householdId).where(sql`${t.status} = 'active'`)],
);

/** One block invoice on the operator node. Only `paid` (operator reports Paid) adds credit. */
export const ticks = pgTable("ticks", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  sessionId: uuid("session_id").notNull().references(() => powerSessions.id),
  paymentHash: text("payment_hash").notNull().unique(),
  invoice: text("invoice").notNull(),
  amountShannon: shannons("amount_shannon").notNull(),
  energyMwh: mwh("energy_mwh").notNull(),
  status: tickStatus("status").notNull().default("pending"),
  createdAt: at("created_at").notNull().defaultNow(),
  expiresAt: at("expires_at").notNull(),
  paidAt: at("paid_at"),
});

/** Cash an agent took, sent to the household over Fiber by the hub (keysend). The row is written before
 * the payment, so it is `pending`, without a hash, until the hub says how the payment went. */
export const topups = pgTable("topups", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  agentId: uuid("agent_id").notNull().references(() => users.id),
  householdId: uuid("household_id").notNull().references(() => households.id),
  naira: integer("naira").notNull(),
  amountShannon: shannons("amount_shannon").notNull(),
  paymentHash: text("payment_hash").unique(),
  status: paymentStatus("status").notNull(),
  createdAt: at("created_at").notNull().defaultNow(),
});
