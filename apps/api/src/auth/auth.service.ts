import { BadRequestException, Inject, Injectable, UnauthorizedException } from "@nestjs/common";
import {
  generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from "@simplewebauthn/server";
import { appliances, households, meters, users, type Db } from "@wattify/db";
import {
  DEFAULT_APPLIANCES, type AuthenticationBody, type RegisterOptionsBody, type RegistrationBody, type Role,
  type SessionUser,
} from "@wattify/shared";
import { count, eq, isNull, sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { AuditService } from "../audit/audit.service.js";
import { DB } from "../db.module.js";
import { ENV, type Env } from "../env.js";
import type { Ceremony } from "./session.js";

@Injectable()
export class AuthService {
  constructor(
    @Inject(ENV) private readonly env: Env,
    @Inject(DB) private readonly db: Db,
    private readonly audit: AuditService,
  ) {}

  private roleFor(inviteCode?: string): Role {
    if (!inviteCode) return "household";
    if (inviteCode === this.env.OPERATOR_INVITE_CODE) return "operator";
    if (inviteCode === this.env.AGENT_INVITE_CODE) return "agent";
    throw new BadRequestException("Invalid invite code");
  }

  async registrationOptions({ displayName, inviteCode }: RegisterOptionsBody) {
    const userId = randomUUID();
    const role = this.roleFor(inviteCode);
    const options = await generateRegistrationOptions({
      rpName: "Wattify",
      rpID: this.env.RP_ID,
      userName: displayName,
      userDisplayName: displayName,
      userID: new TextEncoder().encode(userId),
      attestationType: "none",
      authenticatorSelection: { residentKey: "required", userVerification: "required" },
      // A household's passkey also derives its wallet keys in the browser, so it must support PRF.
      extensions: role === "household" ? { prf: {} } : undefined,
    });
    const ceremony: Ceremony = { challenge: options.challenge, userId, role, displayName };
    return { options, ceremony };
  }

  async register(ceremony: Ceremony, response: RegistrationBody): Promise<SessionUser> {
    const { userId, role, displayName } = ceremony;
    if (!userId || !role || !displayName) throw new BadRequestException("Start registration again");

    const { verified, registrationInfo } = await verifyRegistrationResponse({
      response,
      expectedChallenge: ceremony.challenge,
      expectedOrigin: this.env.APP_ORIGIN,
      expectedRPID: this.env.RP_ID,
      requireUserVerification: true,
    });
    if (!verified) throw new UnauthorizedException("Passkey could not be verified");
    const { credential } = registrationInfo;

    await this.db.transaction(async (tx) => {
      await tx.insert(users).values({
        id: userId,
        role,
        displayName,
        credentialId: credential.id,
        credentialPublicKey: credential.publicKey,
        signCount: credential.counter,
        transports: credential.transports ?? [],
      });
      if (role !== "household") return;
      const [household] = await tx.insert(households).values({ userId }).returning({ id: households.id });
      await tx.insert(appliances).values(DEFAULT_APPLIANCES.map((a) => ({ ...a, householdId: household.id })));
      // Demo: each new household takes a free simulated meter, or a new one once all are taken.
      // The lock keeps two sign-ups from taking the same meter or the same new name.
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext('meters'))`);
      const [free] = await tx
        .select({ id: meters.id })
        .from(meters)
        .where(isNull(meters.householdId))
        .orderBy(meters.name)
        .limit(1);
      if (free) {
        await tx.update(meters).set({ householdId: household.id }).where(eq(meters.id, free.id));
      } else {
        const [{ n }] = await tx.select({ n: count() }).from(meters);
        await tx.insert(meters).values({ name: `Home ${n + 1}`, householdId: household.id });
      }
    });
    await this.audit.record(userId, "user.registered", userId, { role });
    return { id: userId, role, displayName };
  }

  async loginOptions() {
    const options = await generateAuthenticationOptions({ rpID: this.env.RP_ID, userVerification: "required" });
    return { options, ceremony: { challenge: options.challenge } satisfies Ceremony };
  }

  async login(ceremony: Ceremony, response: AuthenticationBody): Promise<SessionUser> {
    const [user] = await this.db.select().from(users).where(eq(users.credentialId, response.id));
    if (!user) throw new UnauthorizedException("Unknown passkey; create an account first");

    const { verified, authenticationInfo } = await verifyAuthenticationResponse({
      response,
      expectedChallenge: ceremony.challenge,
      expectedOrigin: this.env.APP_ORIGIN,
      expectedRPID: this.env.RP_ID,
      credential: {
        id: user.credentialId,
        publicKey: user.credentialPublicKey,
        counter: user.signCount,
        transports: user.transports,
      },
      requireUserVerification: true,
    });
    if (!verified) throw new UnauthorizedException("Passkey could not be verified");

    await this.db.update(users).set({ signCount: authenticationInfo.newCounter }).where(eq(users.id, user.id));
    return { id: user.id, role: user.role, displayName: user.displayName };
  }
}
