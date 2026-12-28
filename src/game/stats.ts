/** Percentá sa sčítavajú: 0.1 = +10 %. */
export const STATS = [
  'damage',
  'rate',
  'crit',
  'critDamage',
  'front',
  'rear',
  'module',
  'boss',
  'hull',
  'armor',
  'shield',
  'shieldRegen',
  'energy',
  'speed',
  'magnet',
  'xp',
  'credits',
  'loot',
] as const;
export type Stat = (typeof STATS)[number];
export type Bonus = Partial<Record<Stat, number>>;

/** Správanie, ktoré sa nedá vyjadriť číslom. Prvé dajú masteries, druhé legendárne nálezy. */
export type Perk =
  | 'opener'
  | 'finisher'
  | 'piercing'
  | 'heated'
  | 'streak'
  | 'rage'
  | 'shrapnel'
  | 'warlord'
  | 'thunder'
  | 'bumper'
  | 'salvage'
  | 'quickShield'
  | 'plating'
  | 'dodge'
  | 'burst'
  | 'bulkhead'
  | 'mirror'
  | 'nanites'
  | 'afterglow'
  | 'lastHope'
  | 'bastion'
  | 'siphon'
  | 'spareBomb'
  | 'bigBomb'
  | 'graze'
  | 'overcharge'
  | 'calm'
  | 'twin'
  | 'timeBubble'
  | Special
  | SetPerk;

export const SPECIALS = ['fork', 'leech', 'recharge', 'frost', 'greed', 'halo'] as const;
export type Special = (typeof SPECIALS)[number];

/** Čo dajú štyri kusy jednej sady. */
export type SetPerk = 'chain' | 'reload' | 'salvo' | 'crust';
/** Sady výbavy: dva kusy dajú číslo, štyri správanie. */
export const SETS = {
  furnace: { two: { damage: 0.2 }, four: 'chain' },
  night: { two: { rate: 0.18 }, four: 'reload' },
  hive: { two: { module: 0.8 }, four: 'salvo' },
  ice: { two: { shield: 0.25 }, four: 'crust' },
} as const satisfies Record<string, { two: Bonus; four: SetPerk }>;
export type SetId = keyof typeof SETS;
export const SET_IDS = Object.keys(SETS) as SetId[];

/** Čísla, na ktoré sa odvolávajú aj texty v rozhraní. */
export const PERK = {
  opener: 0.3,
  finisher: 0.3,
  finisherBelow: 0.3,
  piercingEvery: 4,
  piercingLance: 1.5,
  heatedAfter: 3,
  heated: 0.2,
  streak: 0.02,
  streakMax: 20,
  streakTime: 4,
  rage: 0.25,
  rageBelow: 0.5,
  shrapnel: 0.4,
  warlordEvery: 1,
  warlord: 5,
  thunderEvery: 1.5,
  thunderTargets: 5,
  thunder: 0.6,
  bumper: 0.4,
  salvage: 0.004,
  quickShield: 0.35,
  plating: 0.08,
  dodge: 0.08,
  burstEvery: 12,
  bulkhead: 0.2,
  bulkheadBelow: 0.4,
  mirror: 0.2,
  nanites: 0.004,
  afterglow: 0.6,
  lastHope: 0.4,
  bastion: 0.4,
  siphon: 3,
  bigBomb: 0.5,
  graze: 1.5,
  overcharge: 0.15,
  overchargeAbove: 0.9,
  calm: 0.12,
  twin: 0.35,
  timeBubble: 2.5,
  timeBubbleSlow: 0.35,
  timeBubbleEvery: 15,
  leech: 0.01,
  recharge: 45,
  frost: 0.25,
  greed: 0.02,
  haloEvery: 8,
  haloRadius: 6,
  chain: 1.2,
  chainRadius: 4.2,
  reloadKills: 18,
  salvo: 1,
  crust: 1,
  crustEvery: 12,
} as const;
