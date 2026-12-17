import { costShannons, energyMwh, forwardFee, toNaira } from "./tariff.js";

const tariff = { nairaPerKwh: 300, nairaPerCkb: 10 };

describe("tariff", () => {
  it("prices the plan's example block: 100 W for 10 s ≈ 0.0083 CKB", () => {
    expect(costShannons(278n, tariff)).toBe(834_000n);
  });

  it("rounds cost up and energy down, so neither side gains from rounding", () => {
    expect(costShannons(1n, { nairaPerKwh: 1, nairaPerCkb: 3 })).toBe(34n);
    expect(energyMwh(834_000n, tariff)).toBe(278n);
    expect(energyMwh(833_999n, tariff)).toBe(277n);
  });

  it("matches fnn's forwarding fee rounding", () => {
    expect(forwardFee(1_000_000n, 10_000)).toBe(10_000n);
    expect(forwardFee(1_000_001n, 10_000)).toBe(10_001n);
  });

  it("converts shannons to naira at the demo rate", () => {
    expect(toNaira(100_000_000n, tariff)).toBe(10);
  });
});
