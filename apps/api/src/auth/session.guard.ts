import {
  type CanActivate, createParamDecorator, type ExecutionContext, ForbiddenException, Inject, Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { users, type Db } from "@wattify/db";
import type { Role, SessionUser } from "@wattify/shared";
import { eq } from "drizzle-orm";
import type { Request } from "express";
import { DB } from "../db.module.js";
import { sessionUserId } from "./session.js";

export const Roles = Reflector.createDecorator<Role[]>();

/** Requires a valid session; with @Roles, also one of those roles. */
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(DB) private readonly db: Db,
  ) {}

  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest<Request & { user?: SessionUser }>();
    const id = sessionUserId(req);
    if (!id) throw new UnauthorizedException();
    const [user] = await this.db
      .select({ id: users.id, role: users.role, displayName: users.displayName })
      .from(users)
      .where(eq(users.id, id));
    if (!user) throw new UnauthorizedException();
    const roles = this.reflector.getAllAndOverride(Roles, [ctx.getHandler(), ctx.getClass()]);
    if (roles && !roles.includes(user.role)) throw new ForbiddenException();
    req.user = user;
    return true;
  }
}

export const CurrentUser = createParamDecorator(
  (_: unknown, ctx: ExecutionContext) => ctx.switchToHttp().getRequest<{ user: SessionUser }>().user,
);
