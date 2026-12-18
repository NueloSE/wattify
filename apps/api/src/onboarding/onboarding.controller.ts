import { Body, Controller, Get, HttpCode, Post, UseGuards } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { ChannelBody, type SessionUser } from "@wattify/shared";
import { CurrentUser, Roles, SessionGuard } from "../auth/session.guard.js";
import { MONEY_LIMIT } from "../throttle.js";
import { ZodPipe } from "../zod.pipe.js";
import { OnboardingService } from "./onboarding.service.js";

@Controller("onboarding")
@UseGuards(SessionGuard)
@Roles(["household"])
export class OnboardingController {
  constructor(private readonly onboarding: OnboardingService) {}

  @Get("config")
  config() {
    return this.onboarding.config();
  }

  @Get("channel")
  status(@CurrentUser() user: SessionUser) {
    return this.onboarding.status(user.id);
  }

  @Post("channel")
  @Throttle(MONEY_LIMIT)
  @HttpCode(202)
  request(@CurrentUser() user: SessionUser, @Body(new ZodPipe(ChannelBody)) body: ChannelBody) {
    return this.onboarding.request(user.id, body);
  }
}
