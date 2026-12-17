import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { MetersModule } from "../meters/meters.module.js";
import { BillingController } from "./billing.controller.js";
import { BillingService } from "./billing.service.js";

@Module({ imports: [AuthModule, MetersModule], controllers: [BillingController], providers: [BillingService], exports: [BillingService] })
export class BillingModule {}
