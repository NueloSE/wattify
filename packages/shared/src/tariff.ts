// Money is in shannons (1 CKB = 10^8) and energy in milliwatt-hours, both as bigint.
// Naira values are whole numbers set by the operator; the CKB rate is a labelled demo value.

export interface Tariff {
  nairaPerKwh: number;
  nairaPerCkb: number;
}

export const SHANNONS_PER_CKB = 100_000_000n;

const ceilDiv = (a: bigint, b: bigint) => (a + b - 1n) / b;

/** Price of `mwh` in shannons, rounded up so the operator is never paid short. */
export function costShannons(mwh: bigint, tariff: Tariff): bigint {
  // mWh / 10^6 kWh × ₦/kWh ÷ ₦/CKB × 10^8 shannons/CKB
  return ceilDiv(mwh * BigInt(tariff.nairaPerKwh) * 100n, BigInt(tariff.nairaPerCkb));
}

/** Energy that `shannons` buys, rounded down. */
export function energyMwh(shannons: bigint, tariff: Tariff): bigint {
  return (shannons * BigInt(tariff.nairaPerCkb)) / (BigInt(tariff.nairaPerKwh) * 100n);
}

/** Fee a Fiber node charges to forward `amount` at `millionths`; fnn rounds up. */
export function forwardFee(amount: bigint, millionths: number): bigint {
  return ceilDiv(amount * BigInt(millionths), 1_000_000n);
}

/** Naira value of `shannons` at the demo rate, for display only. */
export function toNaira(shannons: bigint, tariff: Tariff): number {
  return (Number(shannons) * tariff.nairaPerCkb) / Number(SHANNONS_PER_CKB);
}
