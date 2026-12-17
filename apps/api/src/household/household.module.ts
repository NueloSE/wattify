import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { BillingModule } from "../billing/billing.module.js";
import { HouseholdController } from "./household.controller.js";
import { HouseholdService } from "./household.service.js";

@Module({ imports: [AuthModule, BillingModule], controllers: [HouseholdController], providers: [HouseholdService] })
export class HouseholdModule {}
