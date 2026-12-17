import { Controller, Get, NotFoundException, Sse, UseGuards, type MessageEvent } from "@nestjs/common";
import type { SessionUser } from "@wattify/shared";
import { from, map, switchMap, type Observable } from "rxjs";
import { CurrentUser, Roles, SessionGuard } from "../auth/session.guard.js";
import { MeterEngine } from "./meter-engine.js";
import { MeterStore } from "./meter-store.js";

@Controller("meter")
@UseGuards(SessionGuard)
@Roles(["household"])
export class MetersController {
  constructor(
    private readonly engine: MeterEngine,
    private readonly store: MeterStore,
  ) {}

  @Get()
  async mine(@CurrentUser() user: SessionUser) {
    return this.engine.snapshot(await this.meterOf(user));
  }

  @Sse("stream")
  stream(@CurrentUser() user: SessionUser): Observable<MessageEvent> {
    return from(this.meterOf(user)).pipe(
      switchMap((id) => this.engine.readings(id)),
      map((data) => ({ data })),
    );
  }

  private async meterOf(user: SessionUser) {
    const id = await this.store.meterOfUser(user.id);
    if (!id) throw new NotFoundException("No meter is linked to this household");
    return id;
  }
}
