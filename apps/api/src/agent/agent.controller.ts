import { Body, Controller, Get, Post, UseGuards } from "@nestjs/common";
import { TopupBody, type SessionUser } from "@wattify/shared";
import { CurrentUser, Roles, SessionGuard } from "../auth/session.guard.js";
import { ZodPipe } from "../zod.pipe.js";
import { AgentService } from "./agent.service.js";

@Controller("agent")
@UseGuards(SessionGuard)
@Roles(["agent"])
export class AgentController {
  constructor(private readonly agent: AgentService) {}

  @Get("households")
  households() {
    return this.agent.households();
  }

  @Get("summary")
  summary(@CurrentUser() user: SessionUser) {
    return this.agent.summary(user.id);
  }

  @Get("topups")
  recent(@CurrentUser() user: SessionUser) {
    return this.agent.recent(user.id);
  }

  @Post("topups")
  topup(@CurrentUser() user: SessionUser, @Body(new ZodPipe(TopupBody)) body: TopupBody) {
    return this.agent.topup(user.id, body);
  }
}
