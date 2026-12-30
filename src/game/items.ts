import { between, pick, weighted, type Rng } from './random';
import { SET_IDS, SPECIALS, type SetId, type Special, type Stat } from './stats';

export const SLOTS = ['front', 'rear', 'left', 'right', 'shield', 'generator', 'hull'] as const;
export type Slot = (typeof SLOTS)[number];
export type Kind = 'front' | 'rear' | 'module' | 'shield' | 'generator' | 'hull';
export const kindOf = (slot: Slot): Kind => (slot === 'left' || slot === 'right' ? 'module' : slot);

export interface Gun {
  /** Poškodenie za sekundu na prvej úrovni, delí sa medzi všetky strely salvy. */
  dps: number;
  every: number;
  /** Energia za sekundu. */
  draw: number;
}
interface BaseSpec {
  kind: Kind;
  gun?: Gun;
  shield?: { size: number; regen: number; delay: number };
  generator?: { regen: number; pool: number };
  hull?: { size: number; speed: number };
}

export const BASES = {
  pulse: { kind: 'front', gun: { dps: 41, every: 0.14, draw: 8 } },
  fan: { kind: 'front', gun: { dps: 52, every: 0.26, draw: 11 } },
  lance: { kind: 'front', gun: { dps: 28, every: 0.5, draw: 10 } },
  plasma: { kind: 'front', gun: { dps: 34, every: 0.6, draw: 12 } },
  arc: { kind: 'front', gun: { dps: 21, every: 0.3, draw: 13 } },
  flank: { kind: 'rear', gun: { dps: 22, every: 0.3, draw: 5 } },
  tail: { kind: 'rear', gun: { dps: 24, every: 0.24, draw: 4 } },
  seeker: { kind: 'rear', gun: { dps: 10, every: 0.9, draw: 7 } },
  wave: { kind: 'rear', gun: { dps: 18, every: 0.35, draw: 6 } },
  drone: { kind: 'module', gun: { dps: 9, every: 0.3, draw: 2 } },
  turret: { kind: 'module', gun: { dps: 8, every: 0.5, draw: 3 } },
  pod: { kind: 'module', gun: { dps: 7, every: 2.2, draw: 3 } },
  guard: { kind: 'module', gun: { dps: 5, every: 0.25, draw: 2 } },
  veil: { kind: 'shield', shield: { size: 35, regen: 6, delay: 2.4 } },
  wall: { kind: 'shield', shield: { size: 60, regen: 4, delay: 3.6 } },
  reactor: { kind: 'generator', generator: { regen: 24, pool: 60 } },
  capacitor: { kind: 'generator', generator: { regen: 19, pool: 160 } },
  swift: { kind: 'hull', hull: { size: 85, speed: 1.18 } },
  falcon: { kind: 'hull', hull: { size: 110, speed: 1 } },
  anvil: { kind: 'hull', hull: { size: 145, speed: 0.84 } },
} as const satisfies Record<string, BaseSpec>;
export type BaseId = keyof typeof BASES;
export const spec = (base: BaseId): BaseSpec => BASES[base];
export const BASE_IDS = Object.keys(BASES) as BaseId[];

export type Rarity = 0 | 1 | 2 | 3 | 4 | 5;
export const LEGENDARY: Rarity = 4;
/** Padá len v nekonečnom lete, vždy patrí do sady a dá sa vylepšiť ďalej než ostatné. */
export const MYTHIC: Rarity = 5;

export interface Affix {
  stat: Stat;
  value: number;
}
export interface Item {
  id: number;
  base: BaseId;
  level: number;
  rarity: Rarity;
  /** Koľkokrát bol vylepšený v obchode. */
  power: number;
  affixes: Affix[];
  special?: Special;
  set?: SetId;
  /** Zamknutý kus sa nedá predať, ani keď je sklad plný. */
  locked?: boolean;
}

/** Mýtický kus sa dá vylepšovať bez konca, aby mali kredity zmysel aj po kampani. */
export const maxPower = (item: Item) => (item.rarity === MYTHIC ? Infinity : 10);
/** Od `from` pridá každý stupeň len zlomok bežného a zdražie; inak by sa nekonečný let predlžoval donekonečna. */
export const BEYOND = { from: 15, gain: 0.25, cost: 1.3 } as const;
const beyond = (item: Item) => Math.max(0, item.power - BEYOND.from);
/** Koľko bežných stupňov vylepšenie naozaj vydá. */
const worth = (item: Item) => item.power - beyond(item) * (1 - BEYOND.gain);
/** Sila výbavy rastie s úrovňou nálezu, ceny a odmeny rovnako. */
export const growth = (level: number) => 1.045 ** (level - 1);
export const itemScale = (item: Item) =>
  growth(item.level) * (1 + item.rarity * 0.055) * (1 + worth(item) * 0.12);

/** Odber zbraní aj prúd generátora rastú s úrovňou rovnako, takže starý generátor časom nestačí. */
const powerGrowth = (level: number) => 1 + (level - 1) * 0.012;
export const drawScale = (item: Item) => powerGrowth(item.level) * (1 + worth(item) * 0.06);
export const flowScale = (item: Item) =>
  powerGrowth(item.level) * (1 + worth(item) * 0.07 + item.rarity * 0.04);

const AFFIXES: Record<Kind, Stat[]> = {
  front: ['damage', 'rate', 'crit', 'critDamage', 'front', 'boss'],
  rear: ['damage', 'rate', 'crit', 'critDamage', 'rear', 'boss'],
  module: ['damage', 'crit', 'module', 'energy', 'magnet', 'loot', 'xp'],
  shield: ['shield', 'shieldRegen', 'hull', 'armor', 'credits'],
  generator: ['energy', 'rate', 'shieldRegen', 'damage', 'speed'],
  hull: ['hull', 'armor', 'speed', 'credits', 'xp', 'magnet', 'loot'],
};
/** Najvyššia hodnota jednej vlastnosti na úrovni 100. */
const TOP: Record<Stat, number> = {
  damage: 0.12,
  rate: 0.1,
  crit: 0.07,
  critDamage: 0.3,
  front: 0.16,
  rear: 0.3,
  module: 0.35,
  boss: 0.18,
  hull: 0.16,
  armor: 0.05,
  shield: 0.2,
  shieldRegen: 0.25,
  energy: 0.12,
  speed: 0.08,
  magnet: 0.5,
  xp: 0.08,
  credits: 0.2,
  loot: 0.2,
};

export function rollRarity(rng: Rng, luck: number, least: Rarity = 0): Rarity {
  const good = 1 + luck;
  const rolled = weighted<Rarity>(rng, [
    [0, 52],
    [1, 30 * good],
    [2, 13 * good],
    [3, 4 * good],
    [4, 1 * good],
  ]);
  return Math.max(rolled, least) as Rarity;
}

/** Náhodná vlastnosť, ktorú kus ešte nemá; ak má všetky, vráti jednu z nich s novou hodnotou. */
function rollAffix(rng: Rng, base: BaseId, level: number, taken: Affix[], instead?: Affix): Affix {
  const pool = AFFIXES[BASES[base].kind];
  const free = pool.filter((stat) => !taken.some((one) => one.stat === stat));
  const stat = free.length || !instead ? pick(rng, free) : instead.stat;
  const top = TOP[stat] * (0.45 + 0.55 * Math.min(1, level / 100));
  return { stat, value: Math.round(between(rng, 0.55, 1) * top * 1000) / 1000 };
}
/** Prekuje jednu vlastnosť na inú náhodnú. */
export function reroll(rng: Rng, item: Item, index: number) {
  const old = item.affixes[index]!;
  item.affixes[index] = rollAffix(rng, item.base, item.level, item.affixes, old);
}

export function makeItem(rng: Rng, level: number, rarity: Rarity, base?: BaseId): Item {
  // Najprv druh, potom typ: inak by padali samé zbrane, lebo ich je najviac.
  const kind = pick<Kind>(rng, [
    'front',
    'rear',
    'module',
    'module',
    'shield',
    'generator',
    'hull',
  ]);
  const id =
    base ??
    pick(
      rng,
      BASE_IDS.filter((one) => BASES[one].kind === kind),
    );
  const affixes: Affix[] = [];
  for (let i = 0; i < rarity; i++) affixes.push(rollAffix(rng, id, level, affixes));
  const item: Item = { id: 0, base: id, level, rarity, power: 0, affixes };
  if (rarity >= LEGENDARY) item.special = pick(rng, SPECIALS);
  if (rarity >= LEGENDARY) item.set = pick(rng, SET_IDS);
  return item;
}

export const price = (item: Item) =>
  Math.round(140 * growth(item.level) * (1 + item.rarity * 0.55) * (1 + item.power * 0.25));
export const sellPrice = (item: Item) => Math.round(price(item) * 0.25);
export const upgradePrice = (item: Item) =>
  Math.round(
    45 *
      growth(item.level) *
      (item.power + 1) *
      (1 + item.rarity * 0.15) *
      BEYOND.cost ** Math.max(0, item.power + 1 - BEYOND.from),
  );

/** Prekovanie: vlastnosť sa mení naslepo, sadu si hráč vyberá, preto je drahšia. */
export const reforgePrice = (item: Item) =>
  Math.round(110 * growth(item.level) * (1 + item.rarity * 0.5));
/** Od akej vzácnosti sa dá kus zaradiť do sady. */
export const SETTABLE: Rarity = 3;
export const resetPrice = (item: Item) => reforgePrice(item) * 6;

/** Hlavné číslo kusu: poškodenie, veľkosť štítu, prúd alebo trup. */
export function mainValue(item: Item): number {
  const s = spec(item.base);
  if (s.gun) return s.gun.dps * itemScale(item);
  if (s.generator) return s.generator.regen * flowScale(item);
  return (s.shield ?? s.hull)!.size * itemScale(item);
}
/** Koľko kusov sady je namontovaných. */
export const setCount = (gear: Partial<Record<Slot, Item>>, set: SetId) =>
  Object.values(gear).filter((one) => one.set === set).length;
/** Bonus sady príde pri dvoch a pri štyroch kusoch. */
export const setTier = (count: number) => (count >= 4 ? 2 : count >= 2 ? 1 : 0);

/**
 * Čerstvý mýtický kus má menšie skóre než vylepšený obyčajný, ale len on rastie bez konca. Povie, na ktorom stupni ho
 * prekoná a koľko vylepšenia stoja; `null`, ak sa nemá čo doháňať alebo by to prišlo až v drahých stupňoch.
 */
export function outgrow(now: Item, item: Item): { power: number; cost: number } | null {
  if (item.rarity !== MYTHIC || now.rarity === MYTHIC || rating(item) > rating(now)) return null;
  let cost = 0;
  for (let { power } = item; power < BEYOND.from;) {
    cost += upgradePrice({ ...item, power });
    power++;
    if (rating({ ...item, power }) > rating(now)) return { power, cost };
  }
  return null;
}

/** Rada pre hráča: iný druh zbrane sa hrá inak, preto sa neponúka ako lepší. */
export function advice(
  now: Item | undefined,
  item: Item,
): 'better' | 'other' | 'grows' | 'base' | null {
  if (!now) return 'better';
  if (rating(item) <= rating(now)) {
    if (outgrow(now, item)) return 'grows';
    return bareRating(item) > bareRating(now) ? 'base' : null;
  }
  const swap = item.base !== now.base && spec(item.base).gun;
  return swap || mainValue(item) < mainValue(now) ? 'other' : 'better';
}

/** Hrubá sila na porovnanie dvoch kusov rovnakého druhu; vlastnosti rátajú ako percentá. */
export function rating(item: Item): number {
  const extras = item.affixes.reduce((sum, a) => sum + a.value / TOP[a.stat], 0) * 0.07;
  const scale = BASES[item.base].kind === 'generator' ? flowScale(item) : itemScale(item);
  return Math.round(100 * scale * (1 + extras + (item.special ? 0.12 : 0)));
}
/** Holý kus proti holému: vylepšenia namontovaného by inak zakryli, že nález je v základe lepší. */
export const bareRating = (item: Item) => rating({ ...item, power: 0 });
