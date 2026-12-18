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

/**
 * The operator's price for energy; the naira-per-CKB demo rate stays as it is. Up to ₦500/kWh, a block at
 * the full 1,000 W still buys more than one 5 s tick within the 0.1 CKB per-payment cap.
 */
export const TariffBody = z.object({ nairaPerKwh: z.number().int().min(50).max(500) });
export type TariffBody = z.infer<typeof TariffBody>;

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

export const PAGE_SIZE = 20;

/** One page of a list, newest first, and how many items the whole list has. */
export interface Page<T> {
  items: T[];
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
  /** The most the household's wallet can take now: the hub's side of their channel; null when not set up. */
  roomShannon: string | null;
  /** Their wallet is connected to the hub: it runs in their browser, so the app must be open to receive. */
  online: boolean;
}

export interface AgentSummary {
  /** This agent's top-ups today (Lagos time). */
  topups: number;
  naira: number;
  /** Routing fees the hub earned forwarding household payments: today and all time. */
  feesTodayShannon: string;
  feesShannon: string;
  hubFeeMillionths: number;
  tariff: Tariff;
}

// Operator dashboard.

export interface OperatorOverview {
  meters: number;
  metersOn: number;
  sessions: number;
  /** Paid energy today (Lagos time). */
  energyTodayMwh: number;
  paidTodayShannon: string;
  paymentsToday: number;
  /** The operator's side of its channels with the hub: what a cash-out sends on-chain. */
  revenueShannon: string;
  tariff: Tariff;
}

export interface OperatorMeter {
  id: string;
  name: string;
  household: string | null;
  powerOn: boolean;
  watts: number;
  appliances: string[];
  creditMwh: number;
  totalMwh: number;
}

export interface OperatorPayment {
  id: number;
  paymentHash: string;
  amountShannon: string;
  energyMwh: number;
  paidAt: string;
  household: string;
  meter: string;
}

export interface TariffView extends Tariff {
  effectiveFrom: string;
}

export interface OperatorChannel {
  channelId: string;
  /** fnn's state name: ChannelReady, ShuttingDown, Closed, or a step of opening. */
  state: string;
  /** The operator's side: revenue. */
  localShannon: string;
  /** The hub's side: how much more can still be paid to the operator through this channel. */
  remoteShannon: string;
  createdAt: string;
  closeTx: string | null;
}

export interface OperatorChannels {
  channels: OperatorChannel[];
  /** A cash-out in progress: a new channel opening, or the old one closing. */
  cashout: { state: "opening" | "closing" | "failed"; error?: string } | null;
}

export interface TopupView {
  id: number;
  household: string;
  naira: number;
  amountShannon: string;
  paymentHash: string | null;
  status: "pending" | "succeeded" | "failed";
  createdAt: string;
}
