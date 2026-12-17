import { Global, Module } from "@nestjs/common";
import { AuditModule } from "./audit/audit.module.js";
import { AuthModule } from "./auth/auth.module.js";
import { DbModule } from "./db.module.js";
import { ENV, loadEnv } from "./env.js";
import { FiberModule } from "./fiber/fiber.module.js";
import { HealthController } from "./health/health.controller.js";
import { MetersModule } from "./meters/meters.module.js";

@Global()
@Module({ providers: [{ provide: ENV, useFactory: () => loadEnv(process.env) }], exports: [ENV] })
class EnvModule {}

@Module({
  imports: [EnvModule, DbModule, AuditModule, FiberModule, AuthModule, MetersModule],
  controllers: [HealthController],
})
export class AppModule {}
