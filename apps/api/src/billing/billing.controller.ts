import { Body, Controller, Get, HttpCode, Inject, Param, ParseUUIDPipe, Post, UseGuards } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import type { Db } from "@wattify/db";
import { StartSessionBody, type SessionUser } from "@wattify/shared";
import { CurrentUser, Roles, SessionGuard } from "../auth/session.guard.js";
import { DB } from "../db.module.js";
import { householdOf } from "../households.js";
import { MONEY_LIMIT } from "../throttle.js";
import { ZodPipe } from "../zod.pipe.js";
import { BillingService } from "./billing.service.js";

@Controller("sessions")
@UseGuards(SessionGuard)
@Roles(["household"])
export class BillingController {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly billing: BillingService,
  ) {}

  @Get("active")
  async active(@CurrentUser() user: SessionUser) {
    return { session: this.billing.active(await this.household(user)) };
  }

  @Post()
  @Throttle(MONEY_LIMIT)
  async start(@CurrentUser() user: SessionUser, @Body(new ZodPipe(StartSessionBody)) body: StartSessionBody) {
    return this.billing.start(await this.household(user), body.appliances);
  }

  @Post(":id/next-invoice")
  @HttpCode(200)
  async nextInvoice(@CurrentUser() user: SessionUser, @Param("id", ParseUUIDPipe) id: string) {
    return { invoice: await this.billing.nextInvoice(await this.household(user), id) };
  }

  @Post(":id/stop")
  @HttpCode(200)
  async stop(@CurrentUser() user: SessionUser, @Param("id", ParseUUIDPipe) id: string) {
    return this.billing.stop(await this.household(user), id);
  }

  private async household(user: SessionUser) {
    return (await householdOf(this.db, user.id)).id;
  }
}
