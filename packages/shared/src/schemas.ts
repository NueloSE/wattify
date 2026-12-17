import { z } from "zod";
import { MAX_LOAD_W } from "./appliances.js";
import type { Tariff } from "./tariff.js";

// Request bodies, validated by the api and used by the web app.

export const RegisterOptionsBody = z.object({
  displayName: z.string().trim().min(1).max(40),
  inviteCode: z.string().trim().max(64).optional(),
});
export type RegisterOptionsBody = z.infer<typeof RegisterOptionsBody>;

// WebAuthn responses are checked cryptographically by @simplewebauthn/server; here only their shape.
const base64url = z.string().regex(/^[A-Za-z0-9_-]*$/).max(8192);
const credential = z.object({
  id: base64url,
  rawId: base64url,
  type: z.literal("public-key"),
  // Emptied: a PRF result here would be the household's key material.
  clientExtensionResults: z.object({}),
  authenticatorAttachment: z.enum(["platform", "cross-platform"]).optional(),
});

export const RegistrationBody = credential.extend({
  response: z.object({
    clientDataJSON: base64url,
    attestationObject: base64url,
    transports: z.array(z.string().max(32)).max(8).optional(),
  }),
});
export type RegistrationBody = z.infer<typeof RegistrationBody>;

export const AuthenticationBody = credential.extend({
  response: z.object({
    clientDataJSON: base64url,
    authenticatorData: base64url,
    signature: base64url,
    userHandle: base64url.optional(),
  }),
});
export type AuthenticationBody = z.infer<typeof AuthenticationBody>;

/** Starts power with these of the household's appliances on, or changes what is on. */
export const StartSessionBody = z.object({
  appliances: z
    .array(z.uuid())
    .min(1)
    .max(50)
    .refine((ids) => new Set(ids).size === ids.length),
});
export type StartSessionBody = z.infer<typeof StartSessionBody>;

/** A household asks the hub for a channel to its browser node. */
export const ChannelBody = z.object({
  pubkey: z.string().regex(/^0[23][0-9a-f]{64}$/),
  // Args of the node's standard secp256k1 funding lock; the api builds the lock itself.
  lockArgs: z.string().regex(/^0x[0-9a-f]{40}$/),
});
export type ChannelBody = z.infer<typeof ChannelBody>;

export const ApplianceBody = z.object({
  name: z.string().trim().min(1).max(30),
  watts: z.number().int().min(1).max(MAX_LOAD_W),
});
export type ApplianceBody = z.infer<typeof ApplianceBody>;

export const TopupBody = z.object({
  householdId: z.uuid(),
  naira: z.number().int().min(50).max(20_000),
});
export type TopupBody = z.infer<typeof TopupBody>;

/** The most one power session may cost, in shannons: 1 to 200 CKB. */
export const LimitsBody = z.object({
  capPerSession: z
    .string()
    .regex(/^[1-9][0-9]{8,10}$/)
    .refine((v) => BigInt(v) <= 20_000_000_000n),
});
export type LimitsBody = z.infer<typeof LimitsBody>;

export type Role = "household" | "agent" | "operator";

export interface SessionUser {
  id: string;
  role: Role;
  displayName: string;
}

export interface MeterReading {
  meterId: string;
  name: string;
  powerOn: boolean;
  /** Names of what is switched on (simulation; a real meter only measures the load). */
  appliances: string[];
  watts: number;
  creditMwh: number;
  totalMwh: number;
  at: number;
}

// Api responses. Amounts are strings because JSON has no bigint.

export interface FiberConfig {
  hubAddress: string;
  hubPubkey: string;
  hubFeeMillionths: number;
}

export interface OnboardingStatus {
  state: "none" | "depositing" | "opening" | "ready" | "failed";
  error?: string;
}

export interface ApplianceView {
  id: string;
  name: string;
  watts: number;
}

export interface SessionView {
  id: string;
  /** What is switched on now. */
  load: ApplianceView[];
  startedAt: string;
  /** The meter's total when the session started; energy used is the live total minus this. */
  startTotalMwh: number;
  paidShannon: string;
  payments: number;
}

export interface HouseholdView {
  name: string;
  meter: string | null;
  tariff: Tariff;
  capPerSessionShannon: string;
  appliances: ApplianceView[];
}

export interface SessionReceipt {
  kind: "session";
  id: string;
  /** Everything that was on at some point in the session. */
  appliances: string[];
  startedAt: string;
  endedAt: string | null;
  /** Null while the session is running. */
  energyMwh: number | null;
  paidShannon: string;
  payments: number;
}

export interface TopupReceipt {
  kind: "topup";
  id: number;
  naira: number;
  amountShannon: string;
  paymentHash: string;
  createdAt: string;
}

export type Receipt = SessionReceipt | TopupReceipt;

export const RECEIPTS_PER_PAGE = 20;

export interface ReceiptsPage {
  receipts: Receipt[];
  total: number;
}

export interface ReceiptPayment {
  paymentHash: string;
  amountShannon: string;
  energyMwh: number;
  paidAt: string;
}

export interface ReceiptDetail {
  session: SessionReceipt;
  payments: ReceiptPayment[];
}

export interface BlockInvoice {
  invoice: string;
  paymentHash: string;
  amountShannon: string;
  energyMwh: number;
}

export interface AgentHousehold {
  id: string;
  name: string;
  meter: string | null;
  /** The household's wallet has a ready channel with the hub. */
  canTopUp: boolean;
}

export interface TopupView {
  id: number;
  household: string;
  naira: number;
  amountShannon: string;
  paymentHash: string;
  status: "succeeded" | "failed";
  createdAt: string;
}
