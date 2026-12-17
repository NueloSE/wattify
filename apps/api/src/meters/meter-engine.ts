import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from "@nestjs/common";
import { APPLIANCES, type Appliance, type MeterReading } from "@wattify/shared";
import { concat, defer, filter, Subject, type Observable } from "rxjs";
import { AuditService } from "../audit/audit.service.js";
import { SimulatedMeter } from "./meter-adapter.js";
import { MeterStore } from "./meter-store.js";

const TICK_MS = 1000;
const PERSIST_EVERY = 5; // ticks

interface Meter {
  id: string;
  name: string;
  adapter: SimulatedMeter;
  creditMwh: number;
  totalMwh: number;
  lastWh: number;
  watts: number;
  powerOn: boolean;
  appliance: Appliance | null;
}

/**
 * Keeps each meter's prepaid credit and switches it off when credit runs out. Billing decides
 * when it switches on. Credit and totals live in memory and are saved every few seconds and on
 * every switch; after a restart every meter starts switched off. One api instance runs the engine.
 */
@Injectable()
export class MeterEngine implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(MeterEngine.name);
  private readonly meters = new Map<string, Meter>();
  private readonly updates = new Subject<MeterReading>();
  private timer?: NodeJS.Timeout;
  private ticks = 0;
  private ticking = false;

  constructor(
    private readonly store: MeterStore,
    private readonly audit: AuditService,
  ) {}

  onModuleInit() {
    this.timer = setInterval(() => this.tick().catch((e: Error) => this.logger.error(e.message)), TICK_MS);
  }

  async onModuleDestroy() {
    clearInterval(this.timer);
    // Only running meters have unsaved usage; the rest were saved when they switched off.
    await Promise.all([...this.meters.values()].filter((m) => m.powerOn).map((m) => this.save(m)));
  }

  async snapshot(id: string): Promise<MeterReading> {
    return this.reading(await this.meter(id));
  }

  /** The current reading, then every update for this meter. */
  readings(id: string): Observable<MeterReading> {
    return concat(
      defer(() => this.snapshot(id)),
      this.updates.pipe(filter((r) => r.meterId === id)),
    );
  }

  /** Simulation: the load the household switched on. A real meter measures whatever is plugged in. */
  async setLoad(id: string, appliance: Appliance) {
    const meter = await this.meter(id);
    await meter.adapter.setLoad(APPLIANCES[appliance].watts);
    meter.appliance = appliance;
    this.publish(meter);
  }

  /** Switches on when there is credit; returns whether the power is on. */
  async switchOn(id: string) {
    const meter = await this.meter(id);
    if (!meter.powerOn && meter.creditMwh > 0) {
      await this.switch(meter, true);
      this.publish(meter);
    }
    return meter.powerOn;
  }

  async switchOff(id: string) {
    const meter = await this.meter(id);
    if (meter.powerOn) {
      await this.switch(meter, false);
      this.publish(meter);
    }
  }

  async addCredit(id: string, mwh: number) {
    const meter = await this.meter(id);
    meter.creditMwh += mwh;
    await this.save(meter);
    this.publish(meter);
  }

  /** One engine step; public so tests can drive it without timers. */
  async tick() {
    if (this.ticking) return;
    this.ticking = true;
    try {
      const persist = ++this.ticks % PERSIST_EVERY === 0;
      for (const meter of this.meters.values()) {
        if (!meter.powerOn) continue;
        const { watts, totalWh } = await meter.adapter.readPower();
        const usedMwh = (totalWh - meter.lastWh) * 1000;
        meter.lastWh = totalWh;
        meter.watts = watts;
        // Credit may dip below zero in the last second; the next purchase pays that back.
        meter.creditMwh -= usedMwh;
        meter.totalMwh += usedMwh;
        if (meter.creditMwh <= 0) {
          await this.switch(meter, false);
          await this.audit.record(null, "meter.off", meter.id, { reason: "credit exhausted" });
        } else if (persist) {
          await this.save(meter);
        }
        this.publish(meter);
      }
    } finally {
      this.ticking = false;
    }
  }

  private async switch(meter: Meter, on: boolean) {
    await meter.adapter.setRelay(on);
    meter.powerOn = on;
    if (!on) meter.watts = 0;
    await this.save(meter);
  }

  private async meter(id: string): Promise<Meter> {
    let meter = this.meters.get(id);
    if (!meter) {
      const row = await this.store.load(id);
      meter = {
        id,
        name: row.name,
        adapter: new SimulatedMeter(),
        creditMwh: Number(row.creditMwh),
        totalMwh: Number(row.totalMwh),
        lastWh: 0,
        watts: 0,
        powerOn: false,
        appliance: null,
      };
      this.meters.set(id, meter);
    }
    return meter;
  }

  private save(meter: Meter) {
    return this.store.save(meter.id, BigInt(Math.floor(meter.creditMwh)), BigInt(Math.round(meter.totalMwh)));
  }

  private reading(meter: Meter): MeterReading {
    return {
      meterId: meter.id,
      name: meter.name,
      powerOn: meter.powerOn,
      appliance: meter.appliance,
      watts: Math.round(meter.watts * 10) / 10,
      creditMwh: Math.floor(meter.creditMwh),
      totalMwh: Math.round(meter.totalMwh),
      at: Date.now(),
    };
  }

  private publish(meter: Meter) {
    this.updates.next(this.reading(meter));
  }
}
