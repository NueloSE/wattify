/** What every new household starts with (PLAN §2.3); each household can add and remove its own. */
export const DEFAULT_APPLIANCES = [
  { name: "Light bulb", watts: 10 },
  { name: "Fan", watts: 50 },
  { name: "TV", watts: 80 },
  { name: "Fridge", watts: 150 },
  { name: "E-bike charger", watts: 250 },
];

/**
 * The most a household's connection draws at once, like a mini-grid's load limiter. It also keeps
 * a 10 s block under the 0.1 CKB per-payment cap at the demo tariff.
 */
export const MAX_LOAD_W = 1000;

export const totalWatts = (load: { watts: number }[]) => load.reduce((sum, a) => sum + a.watts, 0);
