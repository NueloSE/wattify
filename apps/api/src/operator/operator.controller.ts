import { Body, Controller, Get, HttpCode, ParseIntPipe, Post, Put, Query, UseGuards } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { TariffBody, type SessionUser } from "@wattify/shared";
import { CurrentUser, Roles, SessionGuard } from "../auth/session.guard.js";
import { MONEY_LIMIT } from "../throttle.js";
import { ZodPipe } from "../zod.pipe.js";
import { OperatorService } from "./operator.service.js";

const LAST_PAGE = 5000;

@Controller("operator")
@UseGuards(SessionGuard)
@Roles(["operator"])
export class OperatorController {
  constructor(private readonly operator: OperatorService) {}

  @Get("overview")
  overview() {
    return this.operator.overview();
  }

  @Get("meters")
  meters() {
    return this.operator.meters();
  }

  @Get("payments")
  payments(@Query("page", new ParseIntPipe({ optional: true })) page = 1) {
    return this.operator.payments(Math.min(Math.max(page, 1), LAST_PAGE));
  }

  @Get("tariffs")
  tariffs() {
    return this.operator.tariffs();
  }

  @Put("tariff")
  @HttpCode(204)
  @Throttle(MONEY_LIMIT)
  setTariff(@CurrentUser() user: SessionUser, @Body(new ZodPipe(TariffBody)) body: TariffBody) {
    return this.operator.setTariff(user.id, body);
  }

  @Get("channels")
  channels() {
    return this.operator.channels();
  }

  @Post("cashout")
  @HttpCode(202)
  @Throttle(MONEY_LIMIT)
  cashOut(@CurrentUser() user: SessionUser) {
    return this.operator.cashOut(user.id);
  }
}
