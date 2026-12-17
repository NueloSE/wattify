import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { OnboardingController } from "./onboarding.controller.js";
import { OnboardingService } from "./onboarding.service.js";
import { Treasury } from "./treasury.js";

@Module({
  imports: [AuthModule],
  controllers: [OnboardingController],
  providers: [OnboardingService, Treasury],
  exports: [OnboardingService],
})
export class OnboardingModule {}
