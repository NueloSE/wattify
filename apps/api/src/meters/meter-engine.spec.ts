import { ConflictException } from "@nestjs/common";
import type { AuditService } from "../audit/audit.service.js";
import { MeterEngine } from "./meter-engine.js";
import type { MeterStore } from "./meter-store.js";

const ID = "meter-1";

function setup(creditMwh: bigint) {
  const saved: bigint[] = [];
  const actions: string[] = [];
  const store = {
    load: async () => ({ id: ID, name: "Home 1", creditMwh, totalMwh: 0n }),
    save: async (_id: string, credit: bigint) => void saved.push(credit),
  } as unknown as MeterStore;
  const audit = { record: async (_actor: unknown, action: string) => void actions.push(action) } as unknown as AuditService;
  return { engine: new MeterEngine(store, audit), saved, actions };
}

describe("MeterEngine", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("switches power off when the prepaid credit runs out", async () => {
    // 1 Wh of credit runs a 10 W bulb for about 360 s.
    const { engine, saved, actions } = setup(1000n);
    await engine.setPower(ID, true, "bulb", "user-1");

    let seconds = 0;
    while ((await engine.snapshot(ID)).powerOn && seconds < 600) {
      vi.advanceTimersByTime(1000);
      await engine.tick();
      seconds++;
    }

    const reading = await engine.snapshot(ID);
    expect(reading.powerOn).toBe(false);
    expect(reading.creditMwh).toBe(0);
    // The last second is metered in full, so it may overrun the credit by up to 3 mWh (10.5 W × 1 s).
    expect(reading.totalMwh).toBeGreaterThanOrEqual(1000);
    expect(reading.totalMwh).toBeLessThanOrEqual(1003);
    expect(seconds).toBeGreaterThan(330);
    expect(seconds).toBeLessThan(390);
    expect(saved.at(-1)).toBe(0n);
    expect(actions).toEqual(["meter.on", "meter.off"]);
  });

  it("refuses to switch on without credit", async () => {
    const { engine } = setup(0n);
    await expect(engine.setPower(ID, true, "fan", "user-1")).rejects.toBeInstanceOf(ConflictException);
  });
});
