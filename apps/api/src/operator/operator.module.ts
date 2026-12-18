import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { MetersModule } from "../meters/meters.module.js";
import { OnboardingModule } from "../onboarding/onboarding.module.js";
import { OperatorController } from "./operator.controller.js";
import { OperatorService } from "./operator.service.js";

@Module({
  imports: [AuthModule, MetersModule, OnboardingModule],
  controllers: [OperatorController],
  providers: [OperatorService],
  exports: [OperatorService],
})
export class OperatorModule {}
