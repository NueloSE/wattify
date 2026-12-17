import { Inject, Injectable } from "@nestjs/common";
import { auditLog, type Db } from "@wattify/db";
import { DB } from "../db.module.js";

@Injectable()
export class AuditService {
  constructor(@Inject(DB) private readonly db: Db) {}

  async record(actor: string | null, action: string, entity: string | null, details: Record<string, unknown> = {}) {
    await this.db.insert(auditLog).values({ actor, action, entity, details });
  }
}
