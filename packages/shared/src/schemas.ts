import { z } from "zod";
import { APPLIANCES, type Appliance } from "./appliances.js";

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

export const PowerBody = z.object({
  on: z.boolean(),
  appliance: z.enum(Object.keys(APPLIANCES) as [Appliance, ...Appliance[]]),
});
export type PowerBody = z.infer<typeof PowerBody>;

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
  appliance: Appliance | null;
  watts: number;
  creditMwh: number;
  totalMwh: number;
  at: number;
}
