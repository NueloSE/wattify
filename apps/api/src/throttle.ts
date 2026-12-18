import { Injectable } from "@nestjs/common";
import { ThrottlerGuard } from "@nestjs/throttler";
import type { Request } from "express";
import { sessionUserId } from "./auth/session.js";

const MINUTE = 60_000;

/** Every route: a household's app polls about 100 times a minute while power is on. */
export const DEFAULT_LIMIT = { ttl: MINUTE, limit: 300 };
/** Sign-up and sign-in, counted per client address. */
export const AUTH_LIMIT = { default: { ttl: MINUTE, limit: 10 } };
/** Actions that move money or open channels. */
export const MONEY_LIMIT = { default: { ttl: MINUTE, limit: 20 } };

@Injectable()
export class UserThrottlerGuard extends ThrottlerGuard {
  // Signed-in users are counted by account; anyone else by the client address the web server forwards.
  protected override async getTracker(req: Request) {
    return sessionUserId(req) ?? req.ip!;
  }
}
