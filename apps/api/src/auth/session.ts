import type { Request, Response } from "express";

const SESSION = "wf_session";
const CEREMONY = "wf_webauthn";
const SESSION_TTL = 7 * 24 * 3600_000;
const CEREMONY_TTL = 5 * 60_000;

const options = (maxAge: number) =>
  ({ httpOnly: true, secure: true, sameSite: "strict", signed: true, path: "/api", maxAge }) as const;

export function setSession(res: Response, userId: string) {
  res.cookie(SESSION, `${userId}.${Date.now() + SESSION_TTL}`, options(SESSION_TTL));
}

export function sessionUserId(req: Request): string | null {
  const value: unknown = req.signedCookies?.[SESSION];
  if (typeof value !== "string") return null;
  const [userId, expires] = value.split(".");
  return Number(expires) > Date.now() ? userId : null;
}

export function clearSession(res: Response) {
  res.clearCookie(SESSION, { path: "/api" });
}

/** State of an in-progress passkey ceremony, kept in a signed cookie so the api stays stateless. */
export interface Ceremony {
  challenge: string;
  userId?: string;
  role?: "household" | "agent" | "operator";
  displayName?: string;
}

export function setCeremony(res: Response, ceremony: Ceremony) {
  res.cookie(CEREMONY, ceremony, options(CEREMONY_TTL));
}

export function takeCeremony(req: Request, res: Response): Ceremony | null {
  res.clearCookie(CEREMONY, { path: "/api" });
  const value: unknown = req.signedCookies?.[CEREMONY];
  return value && typeof value === "object" ? (value as Ceremony) : null;
}
