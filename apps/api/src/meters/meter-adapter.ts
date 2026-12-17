/** What the api needs from a meter, simulated or real (first hardware target: Shelly Gen2). */
export interface MeterAdapter {
  readPower(): Promise<{ watts: number; totalWh: number }>;
  setRelay(on: boolean): Promise<void>;
  status(): Promise<{ online: boolean }>;
}

const MS_PER_HOUR = 3_600_000;

/** Draws the chosen load (±5%) while its relay is on, and counts energy like a real meter. */
export class SimulatedMeter implements MeterAdapter {
  private relayOn = false;
  private loadWatts = 0;
  private totalWh = 0;
  private watts = 0;
  private lastAt: number;

  constructor(
    private readonly now: () => number = Date.now,
    private readonly jitter: () => number = () => 0.95 + Math.random() * 0.1,
  ) {
    this.lastAt = now();
  }

  /** Simulation only: a real meter measures whatever is plugged in. */
  async setLoad(watts: number) {
    this.advance();
    this.loadWatts = watts;
  }

  async readPower() {
    this.advance();
    return { watts: this.watts, totalWh: this.totalWh };
  }

  async setRelay(on: boolean) {
    this.advance();
    this.relayOn = on;
  }

  async status() {
    return { online: true };
  }

  // Bill the time since the last event at the power drawn during it, then sample the next power.
  private advance() {
    const now = this.now();
    this.totalWh += (this.watts * (now - this.lastAt)) / MS_PER_HOUR;
    this.lastAt = now;
    this.watts = this.relayOn ? this.loadWatts * this.jitter() : 0;
  }
}
