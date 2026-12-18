import { Global, Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { ThrottlerModule } from "@nestjs/throttler";
import { AgentModule } from "./agent/agent.module.js";
import { AuditModule } from "./audit/audit.module.js";
import { AuthModule } from "./auth/auth.module.js";
import { BillingModule } from "./billing/billing.module.js";
import { DbModule } from "./db.module.js";
import { ENV, loadEnv } from "./env.js";
import { FiberModule } from "./fiber/fiber.module.js";
import { HealthController } from "./health/health.controller.js";
import { StatsController } from "./health/stats.controller.js";
import { HouseholdModule } from "./household/household.module.js";
import { MetersModule } from "./meters/meters.module.js";
import { OnboardingModule } from "./onboarding/onboarding.module.js";
import { OperatorModule } from "./operator/operator.module.js";
import { DEFAULT_LIMIT, UserThrottlerGuard } from "./throttle.js";

@Global()
@Module({ providers: [{ provide: ENV, useFactory: () => loadEnv(process.env) }], exports: [ENV] })
class EnvModule {}

@Module({
  imports: [
    ThrottlerModule.forRoot({
      throttlers: [DEFAULT_LIMIT],
      errorMessage: "Too many requests. Wait a minute, then try again.",
    }),
    EnvModule, DbModule, AuditModule, FiberModule, AuthModule, MetersModule, OnboardingModule, BillingModule,
    AgentModule, HouseholdModule, OperatorModule,
  ],
  controllers: [HealthController, StatsController],
  providers: [{ provide: APP_GUARD, useClass: UserThrottlerGuard }],
})
export class AppModule {}
