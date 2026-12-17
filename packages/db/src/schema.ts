import { sql } from "drizzle-orm";
import {
  bigint, bigserial, boolean, customType, integer, jsonb, pgEnum, pgTable, text, timestamp, uuid,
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
});

export const meters = pgTable("meters", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull().unique(),
  householdId: uuid("household_id").unique().references(() => households.id),
  adapter: meterAdapter("adapter").notNull().default("simulated"),
  creditMwh: mwh("credit_mwh").notNull().default(sql`0`),
  totalMwh: mwh("total_mwh").notNull().default(sql`0`),
});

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
