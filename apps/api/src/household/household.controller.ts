import {
  Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, ParseUUIDPipe, Post, Query, UseGuards,
} from "@nestjs/common";
import { ApplianceBody, LimitsBody, type SessionUser } from "@wattify/shared";
import { CurrentUser, Roles, SessionGuard } from "../auth/session.guard.js";
import { ZodPipe } from "../zod.pipe.js";
import { HouseholdService } from "./household.service.js";

const LAST_PAGE = 500;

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

  @Post("household/appliances")
  addAppliance(@CurrentUser() user: SessionUser, @Body(new ZodPipe(ApplianceBody)) body: ApplianceBody) {
    return this.household.addAppliance(user.id, body);
  }

  @Delete("household/appliances/:id")
  @HttpCode(204)
  removeAppliance(@CurrentUser() user: SessionUser, @Param("id", ParseUUIDPipe) id: string) {
    return this.household.removeAppliance(user.id, id);
  }

  @Get("receipts")
  receipts(@CurrentUser() user: SessionUser, @Query("page", new ParseIntPipe({ optional: true })) page = 1) {
    return this.household.receipts(user.id, Math.min(Math.max(page, 1), LAST_PAGE));
  }

  @Get("receipts/:id")
  receipt(@CurrentUser() user: SessionUser, @Param("id", ParseUUIDPipe) id: string) {
    return this.household.receipt(user.id, id);
  }
}
