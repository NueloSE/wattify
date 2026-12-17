import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { OnboardingModule } from "../onboarding/onboarding.module.js";
import { AgentController } from "./agent.controller.js";
import { AgentService } from "./agent.service.js";

@Module({ imports: [AuthModule, OnboardingModule], controllers: [AgentController], providers: [AgentService] })
export class AgentModule {}
