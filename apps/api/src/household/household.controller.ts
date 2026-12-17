import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, UseGuards } from "@nestjs/common";
import { LimitsBody, type SessionUser } from "@wattify/shared";
import { CurrentUser, Roles, SessionGuard } from "../auth/session.guard.js";
import { ZodPipe } from "../zod.pipe.js";
import { HouseholdService } from "./household.service.js";

@Controller()
@UseGuards(SessionGuard)
@Roles(["household"])
export class HouseholdController {
  constructor(private readonly household: HouseholdService) {}

  @Get("household")
  view(@CurrentUser() user: SessionUser) {
    return this.household.view(user.id);
  }

  @Post("household/limits")
  @HttpCode(204)
  setLimits(@CurrentUser() user: SessionUser, @Body(new ZodPipe(LimitsBody)) body: LimitsBody) {
    return this.household.setLimits(user.id, body);
  }

  @Get("receipts")
  receipts(@CurrentUser() user: SessionUser) {
    return this.household.receipts(user.id);
  }

  @Get("receipts/:id")
  receipt(@CurrentUser() user: SessionUser, @Param("id", ParseUUIDPipe) id: string) {
    return this.household.receipt(user.id, id);
  }
}
