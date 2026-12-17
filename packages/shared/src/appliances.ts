/** Demo loads a household can switch on (PLAN §2.3). */
export const APPLIANCES = {
  bulb: { label: "Light bulb", noun: "the light", watts: 10 },
  fan: { label: "Fan", noun: "the fan", watts: 50 },
  tv: { label: "TV", noun: "the TV", watts: 80 },
  fridge: { label: "Fridge", noun: "the fridge", watts: 150 },
  ebike: { label: "E-bike charger", noun: "the e-bike charger", watts: 250 },
} as const;

export type Appliance = keyof typeof APPLIANCES;
