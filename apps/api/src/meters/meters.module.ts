import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { MeterEngine } from "./meter-engine.js";
import { MeterStore } from "./meter-store.js";
import { MetersController } from "./meters.controller.js";

@Module({ imports: [AuthModule], controllers: [MetersController], providers: [MeterEngine, MeterStore], exports: [MeterEngine] })
export class MetersModule {}
