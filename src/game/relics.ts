import { MISSIONS } from './campaign';

/** Relikt je schopnosť na tlačidlo. Volá sa podľa bossa, od ktorého ho pilot dostal. */
export const RELIC_IDS = ['talon', 'icebreaker', 'convoy', 'smelter', 'orloj', 'mother'] as const;
export type RelicId = (typeof RELIC_IDS)[number];

/** Od ktorého úseku nekonečného letu boss zosilní svoj relikt. */
export const TROPHY_FROM = 6;
export const MAX_TIER = 5;

/** Čísla reliktov podľa stupňa; texty si ich odtiaľto berú. Poškodenie je násobok sekundovej sily prednej zbrane. */
export const RELIC = {
  /** Za koľko sekúnd sa nabije sám a koľko sekúnd ušetrí jeden zničený stroj. */
  charge: 35,
  kill: 1,
  talon: { time: 0.26, speed: 58, safe: 0.35, power: (tier: number) => 3 + tier },
  icebreaker: { radius: (tier: number) => 8 + tier, power: (tier: number) => 0.35 + tier * 0.1 },
  convoy: {
    time: (tier: number) => 6 + tier,
    power: (tier: number) => 0.9 + tier * 0.15,
    gap: 2.4,
  },
  /** `least`: s menším nabitím sa lúč nezapne. */
  smelter: { time: 2.5, least: 0.3, width: 1.4, power: (tier: number) => 2.8 + tier * 0.5 },
  orloj: { time: (tier: number) => 4 + tier * 0.5 },
  mother: { count: (tier: number) => 2 + tier, time: 8, power: 0.4 },
} as const;

interface Owner {
  done: number[];
  trophies: RelicId[];
}
/** Stupeň reliktu: jeden za každú obťažnosť, na ktorej je boss porazený, a jeden z nekonečného letu. */
export function relicTier(pilot: Owner, id: RelicId): number {
  const mission = MISSIONS.findIndex((m) => m.boss === id);
  const beaten = pilot.done.filter((done) => done > mission).length;
  return beaten && beaten + (pilot.trophies.includes(id) ? 1 : 0);
}
