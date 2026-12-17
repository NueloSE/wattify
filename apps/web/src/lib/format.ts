import { toNaira, type Tariff } from "@wattify/shared";

/** Naira first (brand.md): whole naira from ₦100, kobo below. */
export function naira(shannons: bigint, tariff: Tariff) {
  const value = toNaira(shannons, tariff);
  if (value > 0 && value < 0.005) return "under ₦0.01";
  const digits = value > 0 && value < 100 ? 2 : 0;
  return `₦${value.toLocaleString("en-NG", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}

export const ckb = (shannons: bigint, digits = 2) =>
  (Number(shannons) / 1e8).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: digits });

export const wh = (mwh: number) =>
  (mwh / 1000).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Energy in Wh, or kWh from 1 kWh up. */
export const energy = (mwh: number) =>
  mwh < 1_000_000 ? `${wh(mwh)} Wh` : `${(mwh / 1_000_000).toLocaleString("en-NG", { maximumFractionDigits: 2 })} kWh`;

/** Hours that `shannons` keeps a `watts` load running. */
export const hoursOf = (shannons: bigint, watts: number, tariff: Tariff) =>
  toNaira(shannons, tariff) / ((watts / 1000) * tariff.nairaPerKwh);

export function runtime(hours: number) {
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))} minutes`;
  if (hours < 48) return `${Math.round(hours)} hours`;
  return `${Math.round(hours / 24)} days`;
}

export function duration(from: string, to: string | null) {
  const minutes = Math.round(((to ? Date.parse(to) : Date.now()) - Date.parse(from)) / 60_000);
  if (minutes < 1) return "under a minute";
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

const when = new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
export const dateTime = (iso: string) => when.format(new Date(iso));

export const shortHash = (hash: string) => `${hash.slice(0, 6)}…${hash.slice(-4)}`;

export const explorerTx = (hash: string) => `https://testnet.explorer.nervos.org/transaction/${hash}`;

/** "Fan", "Fan and TV", "Fan, TV and 2 more". */
export function applianceNames(names: string[]) {
  if (names.length === 0) return "Power";
  if (names.length <= 2) return names.join(" and ");
  return `${names.slice(0, 2).join(", ")} and ${names.length - 2} more`;
}
