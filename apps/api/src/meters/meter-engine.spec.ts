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
    await engine.setLoad(ID, [{ id: "a", name: "Light bulb", watts: 10 }]);
    expect(await engine.switchOn(ID)).toBe(true);

    let seconds = 0;
    while ((await engine.snapshot(ID)).powerOn && seconds < 600) {
      vi.advanceTimersByTime(1000);
      await engine.tick();
      seconds++;
    }

    const reading = await engine.snapshot(ID);
    expect(reading.powerOn).toBe(false);
    // The last second is metered in full: up to 3 mWh (10.5 W × 1 s) past the credit, owed as negative credit.
    expect(reading.creditMwh).toBeLessThanOrEqual(0);
    expect(reading.creditMwh).toBeGreaterThanOrEqual(-3);
    expect(Math.abs(reading.totalMwh + reading.creditMwh - 1000)).toBeLessThanOrEqual(1);
    expect(seconds).toBeGreaterThan(330);
    expect(seconds).toBeLessThan(390);
    expect(saved.at(-1)).toBeLessThanOrEqual(0n);
    expect(actions).toEqual(["meter.off"]);
  });

  it("stays off without credit and switches on once credit is added", async () => {
    const { engine } = setup(0n);
    await engine.setLoad(ID, [{ id: "b", name: "Fan", watts: 50 }]);
    expect(await engine.switchOn(ID)).toBe(false);
    await engine.addCredit(ID, 500);
    expect(await engine.switchOn(ID)).toBe(true);
  });
});
