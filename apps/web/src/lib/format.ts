export const wh = (mwh: number) =>
  (mwh / 1000).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const ckb = (shannons: bigint, digits = 4) =>
  (Number(shannons) / 1e8).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: digits });
