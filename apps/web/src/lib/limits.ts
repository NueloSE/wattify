// The household's spending limit per power session. The copy on this phone is the one enforced
// (PLAN §6.2): the server keeps its own, but a compromised server could not raise this one.
const DEFAULT_CAP = 500_000_000n; // 5 CKB

const key = (userId: string) => `wattify:cap-per-session:${userId}`;

export function readCap(userId: string) {
  const saved = localStorage.getItem(key(userId));
  return saved && /^\d+$/.test(saved) ? BigInt(saved) : DEFAULT_CAP;
}

export function writeCap(userId: string, cap: bigint) {
  localStorage.setItem(key(userId), cap.toString());
}
