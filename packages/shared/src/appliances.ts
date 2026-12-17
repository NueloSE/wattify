/** Demo loads a household can switch on (PLAN §2.3). */
export const APPLIANCES = {
  bulb: { label: "Light bulb", watts: 10 },
  fan: { label: "Fan", watts: 50 },
  tv: { label: "TV", watts: 80 },
  fridge: { label: "Fridge", watts: 150 },
  ebike: { label: "E-bike charger", watts: 250 },
} as const;

export type Appliance = keyof typeof APPLIANCES;
