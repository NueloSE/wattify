import { Global, Module } from "@nestjs/common";
import { AgentModule } from "./agent/agent.module.js";
import { AuditModule } from "./audit/audit.module.js";
import { AuthModule } from "./auth/auth.module.js";
import { BillingModule } from "./billing/billing.module.js";
import { DbModule } from "./db.module.js";
import { ENV, loadEnv } from "./env.js";
import { FiberModule } from "./fiber/fiber.module.js";
import { HealthController } from "./health/health.controller.js";
import { HouseholdModule } from "./household/household.module.js";
import { MetersModule } from "./meters/meters.module.js";
import { OnboardingModule } from "./onboarding/onboarding.module.js";
import { OperatorModule } from "./operator/operator.module.js";

@Global()
@Module({ providers: [{ provide: ENV, useFactory: () => loadEnv(process.env) }], exports: [ENV] })
class EnvModule {}

@Module({
  imports: [
    EnvModule, DbModule, AuditModule, FiberModule, AuthModule, MetersModule, OnboardingModule, BillingModule,
    AgentModule, HouseholdModule, OperatorModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
