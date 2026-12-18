import { Controller, Get, HttpStatus, Inject, Res } from "@nestjs/common";
import type { Db } from "@wattify/db";
import { sql } from "drizzle-orm";
import type { Response } from "express";
import { DB } from "../db.module.js";
import { FiberRpc, HUB, OPERATOR } from "../fiber/fiber-rpc.js";
import { OnboardingService } from "../onboarding/onboarding.service.js";
import { OperatorService } from "../operator/operator.service.js";

const ok = (check: Promise<unknown>) => check.then(() => true, () => false);

@Controller("health")
export class HealthController {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(HUB) private readonly hub: FiberRpc,
    @Inject(OPERATOR) private readonly operator: FiberRpc,
    private readonly onboarding: OnboardingService,
    private readonly operatorService: OperatorService,
  ) {}

  @Get()
  async check(@Res({ passthrough: true }) res: Response) {
    const [db, hub, operator] = await Promise.all([
      ok(this.db.execute(sql`select 1`)),
      ok(this.hub.call("node_info")),
      ok(this.operator.call("node_info")),
    ]);
    const healthy = db && hub && operator;
    res.status(healthy ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE);
    return { healthy, db, hub, operator };
  }

  /** What is about to run out. The uptime monitor fails on any warning (.github/workflows/uptime.yml). */
  @Get("funds")
  async funds() {
    const warnings = await Promise.all([this.onboarding.fundsWarnings(), this.operatorService.fundsWarnings()]);
    return { warnings: warnings.flat() };
  }
}
