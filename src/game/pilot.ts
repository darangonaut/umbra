import { ALL, DIFFICULTIES, MISSIONS, SECRETS, hostOf, threat, type Rule } from './campaign';
import {
  SETTABLE,
  MYTHIC,
  advice,
  bareRating,
  maxPower,
  reforgePrice,
  reroll,
  resetPrice,
  setCount,
  setTier,
  SLOTS,
  kindOf,
  makeItem,
  drawScale,
  flowScale,
  growth,
  price,
  rating,
  rollRarity,
  sellPrice,
  spec,
  itemScale,
  upgradePrice,
  type Item,
  type Slot,
} from './items';
import { mastery, masteryProblem } from './masteries';
import type { Rng } from './random';
import { relicTier, type RelicId } from './relics';
import { PERK, STATS, type Perk, type Stat, SETS, SET_IDS, type SetId } from './stats';

export const MAX_LEVEL = 100;
export const BAG = 100;
const STOCK = 8;

export interface Pilot {
  version: 6;
  /** Číslo hry od jej začiatku po zmazanie; podľa neho sa spozná, že iná karta začala novú. Hry spred verzie 6 majú 0. */
  career: number;
  rng: Rng;
  level: number;
  /** Skúsenosti od začiatku terajšej úrovne. */
  xp: number;
  credits: number;
  nextId: number;
  gear: Partial<Record<Slot, Item>>;
  bag: Item[];
  stock: Item[];
  masteries: string[];
  /** Koľko misií je dohraných na každej obťažnosti. */
  done: number[];
  /** Nájdené tajné misie a na ktorých obťažnostiach sú splnené. */
  secrets: Record<string, number[]>;
  /** Najviac úsekov v nekonečnom lete. */
  endless: number;
  paint: Paint;
  /** Nasadený relikt a relikty zosilnené v nekonečnom lete. */
  relic: RelicId | null;
  trophies: RelicId[];
  /** Koľkokrát po sebe loď zanikla v misii; kľúč je `lossKey`, výhra ho zmaže. */
  losses: Record<string, number>;
}
/** Fialový je za tajné misie, ostatné za úseky nekonečného letu. */
export type Paint = 'plain' | 'violet' | 'frost' | 'moss' | 'gold';

/** Rastie rovnako rýchlo ako odmeny za nepriateľov, preto tempo postupu ostáva po celú hru podobné. */
export const xpGrowth = (level: number) => 1.055 ** (level - 1);
export const xpNeeded = (level: number) =>
  Math.round(165 * xpGrowth(level) * Math.min(1, 0.45 + level * 0.04));

export function newPilot(seed: number): Pilot {
  const pilot: Pilot = {
    version: 6,
    career: seed,
    losses: {},
    rng: { seed },
    level: 1,
    xp: 0,
    credits: 150,
    nextId: 1,
    gear: {},
    bag: [],
    stock: [],
    masteries: [],
    done: Array.from({ length: DIFFICULTIES }, () => 0),
    secrets: {},
    endless: 0,
    paint: 'plain',
    relic: null,
    trophies: [],
  };
  const start = { front: 'pulse', shield: 'veil', generator: 'reactor', hull: 'falcon' } as const;
  for (const [slot, base] of Object.entries(start) as [Slot, 'pulse'][])
    pilot.gear[slot] = own(pilot, makeItem(pilot.rng, 1, 0, base));
  restock(pilot);
  return pilot;
}

function own(pilot: Pilot, item: Item): Item {
  return { ...item, id: pilot.nextId++ };
}

/** Vráti počet získaných úrovní. */
export function gainXp(pilot: Pick<Pilot, 'level' | 'xp'>, amount: number): number {
  const before = pilot.level;
  if (pilot.level >= MAX_LEVEL) return 0;
  pilot.xp += amount;
  while (pilot.level < MAX_LEVEL && pilot.xp >= xpNeeded(pilot.level)) {
    pilot.xp -= xpNeeded(pilot.level);
    pilot.level++;
  }
  if (pilot.level >= MAX_LEVEL) pilot.xp = 0;
  return pilot.level - before;
}

export const difficultyOpen = (pilot: Pilot, difficulty: number) =>
  difficulty === 0 || (pilot.done[difficulty - 1] ?? 0) >= MISSIONS.length;
export const missionOpen = (pilot: Pilot, difficulty: number, mission: number) => {
  const host = hostOf(mission);
  if (host < 0) return difficultyOpen(pilot, difficulty) && mission <= pilot.done[difficulty]!;
  return ALL[mission]!.id in pilot.secrets && missionDone(pilot, difficulty, host);
};
export const missionDone = (pilot: Pilot, difficulty: number, mission: number) =>
  hostOf(mission) < 0
    ? mission < pilot.done[difficulty]!
    : (pilot.secrets[ALL[mission]!.id]?.includes(difficulty) ?? false);

/** Najťažšia misia, ktorú si pilot otvoril; podľa nej je tovar v obchode. */
export function frontier(pilot: Pilot): { difficulty: number; mission: number } {
  let difficulty = 0;
  while (difficulty < DIFFICULTIES - 1 && difficultyOpen(pilot, difficulty + 1)) difficulty++;
  return { difficulty, mission: Math.min(pilot.done[difficulty]!, MISSIONS.length - 1) };
}

export function restock(pilot: Pilot) {
  const { difficulty, mission } = frontier(pilot);
  const level = threat(difficulty, mission);
  pilot.stock = Array.from({ length: STOCK }, () =>
    // Legendárne kusy sa nedajú kúpiť, len nájsť.
    own(pilot, makeItem(pilot.rng, level, Math.min(3, rollRarity(pilot.rng, 0.3)) as 0)),
  );
  // Prvá návšteva obchodu musí mať niečo, čo si nováčik môže hneď namontovať.
  if (difficulty === 0 && mission === 0) {
    pilot.stock[0] = own(pilot, makeItem(pilot.rng, 1, 0, 'flank'));
    pilot.stock[1] = own(pilot, makeItem(pilot.rng, 1, 0, 'drone'));
  }
}

export function buy(pilot: Pilot, id: number): boolean {
  const item = pilot.stock.find((one) => one.id === id);
  if (!item || pilot.credits < price(item) || pilot.bag.length >= BAG) return false;
  pilot.credits -= price(item);
  pilot.stock = pilot.stock.filter((one) => one !== item);
  pilot.bag.push(item);
  return true;
}

export function sell(pilot: Pilot, id: number): boolean {
  const item = pilot.bag.find((one) => one.id === id);
  if (!item || item.locked) return false;
  pilot.credits += sellPrice(item);
  pilot.bag = pilot.bag.filter((one) => one !== item);
  return true;
}

/** Kus v sklade alebo namontovaný. */
const find = (pilot: Pilot, id: number) =>
  [...Object.values(pilot.gear), ...pilot.bag].find((one) => one.id === id);

/** Zamkne alebo odomkne kus v sklade aj namontovaný. */
export function lock(pilot: Pilot, id: number): boolean {
  const item = find(pilot, id);
  if (!item) return false;
  item.locked = !item.locked;
  return true;
}

export function equip(pilot: Pilot, id: number, slot: Slot): boolean {
  const item = pilot.bag.find((one) => one.id === id);
  if (!item || spec(item.base).kind !== kindOf(slot)) return false;
  const old = pilot.gear[slot];
  pilot.bag = pilot.bag.filter((one) => one !== item);
  if (old) pilot.bag.push(old);
  pilot.gear[slot] = item;
  return true;
}

export function upgrade(pilot: Pilot, id: number): boolean {
  const item = find(pilot, id);
  if (!item || item.power >= maxPower(item) || pilot.credits < upgradePrice(item)) return false;
  pilot.credits -= upgradePrice(item);
  item.power++;
  return true;
}

export function reforge(pilot: Pilot, id: number, index: number): boolean {
  const item = find(pilot, id);
  if (!item?.affixes[index] || pilot.credits < reforgePrice(item)) return false;
  pilot.credits -= reforgePrice(item);
  reroll(pilot.rng, item, index);
  return true;
}
/** Zaradí kus do vybranej sady. Od epického, lebo legendárnych padne za kampaň na sadu primálo. */
export function reset(pilot: Pilot, id: number, set: SetId): boolean {
  const item = find(pilot, id);
  if (!item || item.rarity < SETTABLE || item.set === set) return false;
  if (pilot.credits < resetPrice(item)) return false;
  pilot.credits -= resetPrice(item);
  item.set = set;
  return true;
}

/**
 * Pomoc po prehrách: od tretej prehry v tej istej misii sú zbrane silnejšie a údery slabšie, aby misia nebola stena.
 * Číslo je podiel, o ktorý sa zlepší jedno aj druhé.
 */
export const HELP = { from: 3, first: 0.2, more: 0.2, most: 2 } as const;
export const lossKey = (difficulty: number, mission: number) => `${difficulty}/${ALL[mission]!.id}`;
export function help(pilot: Pick<Pilot, 'losses'>, difficulty: number, mission: number): number {
  const lost = pilot.losses[lossKey(difficulty, mission)] ?? 0;
  if (lost < HELP.from) return 0;
  return Math.min(HELP.most, HELP.first + (lost - HELP.from) * HELP.more);
}

export function learn(pilot: Pilot, id: string): boolean {
  if (masteryProblem(pilot.masteries, pilot.level, id)) return false;
  pilot.masteries.push(id);
  return true;
}
/** Zadarmo, aby sa dali skúšať rôzne zostavy. */
export const forget = (pilot: Pilot) => {
  pilot.masteries = [];
};

/**
 * Trvalé odmeny za tajné misie podľa ich pravidla. `tier` je počet obťažností, na ktorých je misia splnená;
 * prvá obťažnosť odmenu dá, ďalšie ju zosilnia.
 */
export const BOON = {
  silent: { bombs: 1, power: (tier: number) => 0.2 * (tier - 1) },
  bare: { boost: 0.5, time: (tier: number) => 3 + tier, rest: 12 },
  plunder: {
    credits: (tier: number) => 0.3 + 0.2 * tier,
    find: (tier: number) => 0.05 * (1 + tier),
  },
} as const;
export const tier = (pilot: Pick<Pilot, 'secrets'>, id: string) => pilot.secrets[id]?.length ?? 0;
/** Všetky tajné misie sú splnené aspoň raz: loď má temný náter a pilot pozná koniec príbehu. */
export const enlightened = (pilot: Pick<Pilot, 'secrets'>) =>
  SECRETS.every((m) => tier(pilot, m.id) > 0);

/** Všetko, čo let potrebuje vedieť o lodi. */
export interface Loadout {
  level: number;
  xp: number;
  gear: Partial<Record<Slot, Item>>;
  stats: Record<Stat, number>;
  perks: Set<Perk>;
  boons: Record<Rule, number>;
  relic: { id: RelicId; tier: number } | null;
  hull: number;
  shield: number;
  shieldRegen: number;
  shieldDelay: number;
  energy: number;
  energyRegen: number;
  speed: number;
}

/** Zbroj a kritické zásahy majú strop, inak by sa loď stala nezraniteľnou. */
const CAPS: Partial<Record<Stat, number>> = { armor: 0.45, crit: 0.75, speed: 0.4 };

export function loadout(
  pilot: Pick<
    Pilot,
    'level' | 'xp' | 'gear' | 'masteries' | 'secrets' | 'done' | 'relic' | 'trophies'
  >,
): Loadout {
  const stats = Object.fromEntries(STATS.map((s) => [s, 0])) as Record<Stat, number>;
  const perks = new Set<Perk>();
  stats.crit = 0.05;
  stats.critDamage = 0.5;
  // Každá úroveň niečo dá, aj keď práve nepribudol bod do stromu.
  stats.damage = (pilot.level - 1) * 0.01;
  stats.hull = (pilot.level - 1) * 0.01;
  stats.shield = (pilot.level - 1) * 0.005;
  for (const item of Object.values(pilot.gear)) {
    for (const { stat, value } of item.affixes) stats[stat] += value;
    if (item.special) perks.add(item.special);
  }
  for (const id of SET_IDS) {
    const reached = setTier(setCount(pilot.gear, id));
    if (reached > 0)
      for (const [stat, value] of Object.entries(SETS[id].two)) stats[stat as Stat] += value;
    if (reached > 1) perks.add(SETS[id].four);
  }
  for (const id of pilot.masteries) {
    const one = mastery(id);
    if (one?.perk) perks.add(one.perk);
    for (const [stat, value] of Object.entries(one?.bonus ?? {})) stats[stat as Stat] += value;
  }
  if (perks.has('bastion')) stats.shield += PERK.bastion;
  for (const [stat, cap] of Object.entries(CAPS))
    stats[stat as Stat] = Math.min(cap, stats[stat as Stat]);

  const { hull, shield, generator } = pilot.gear;
  const body = hull ? spec(hull.base).hull! : { size: 60, speed: 1 };
  const field = shield && spec(shield.base).shield!;
  const source = generator && spec(generator.base).generator!;
  const strength = (item?: Item) => (item ? itemScale(item) : 1);
  const flow = (generator ? flowScale(generator) : 1) * (1 + stats.energy);
  return {
    level: pilot.level,
    xp: pilot.xp,
    gear: pilot.gear,
    stats,
    perks,
    boons: Object.fromEntries(
      SECRETS.map((m) => [m.secret!.rule, tier(pilot, m.id)]),
    ) as Loadout['boons'],
    relic: pilot.relic && { id: pilot.relic, tier: relicTier(pilot, pilot.relic) },
    hull: body.size * strength(hull) * (1 + stats.hull),
    shield: field ? field.size * strength(shield) * (1 + stats.shield) : 0,
    shieldRegen: field ? field.regen * strength(shield) * (1 + stats.shieldRegen) : 0,
    shieldDelay: (field?.delay ?? 0) * (perks.has('quickShield') ? 1 - PERK.quickShield : 1),
    energy: (source?.pool ?? 20) * flow,
    energyRegen: (source?.regen ?? 5) * flow,
    speed: 23 * body.speed * (1 + stats.speed),
  };
}

/** Energia za sekundu, kým sa štít obnovuje. */
export const SHIELD_DRAW = 4;
/** Odber zbraní pri nepretržitej streľbe, na porovnanie s generátorom. */
export function demand(gear: Loadout['gear'], rate = 0): number {
  return SLOTS.reduce((sum, slot) => {
    const item = gear[slot];
    const gun = item && spec(item.base).gun;
    return sum + (gun ? gun.draw * drawScale(item) * (1 + rate) : 0);
  }, 0);
}

export interface Report {
  won: boolean;
  /** Loď zanikla; predčasný návrat sa za prehru nepočíta. */
  lost?: boolean;
  difficulty: number;
  mission: number;
  xp: number;
  credits: number;
  loot: Item[];
  kills: number;
  total: number;
  /** Nájdená tajná misia. */
  found: string | null;
}
/** Splnenú misiu sa oplatí opakovať pre nálezy, nie pre kredity. */
export const REPLAY = 0.3;
/** Kredity navyše za zničené stroje, ako podiel odmeny za misiu. */
export const sweep = (kills: number, total: number) => {
  const share = total ? kills / total : 0;
  return share >= 0.9 ? 1 : share >= 0.75 ? 0.6 : share >= 0.6 ? 0.3 : 0;
};
/** Od koľkých zničených strojov príde nový tovar; inak by sa obchod dal pretáčať odletom a návratom. */
const RESTOCK_KILLS = 10;

/** Čo pilot vyletel, to mu ostáva aj po prehre. Vráti kusy predané pre plný sklad. */
export function settle(
  pilot: Pilot,
  report: Report,
): { levels: number; sold: Item[]; bonus: number } {
  let bonus = 0;
  if (report.found) pilot.secrets[report.found] ??= [];
  const known = enlightened(pilot);
  const { difficulty, mission } = report;
  const key = lossKey(difficulty, mission);
  if (report.lost) pilot.losses[key] = (pilot.losses[key] ?? 0) + 1;
  if (report.won) {
    delete pilot.losses[key];
    const first = !missionDone(pilot, difficulty, mission);
    if (first && hostOf(mission) >= 0) (pilot.secrets[ALL[mission]!.id] ??= []).push(difficulty);
    else if (first) pilot.done[difficulty] = mission + 1;
    pilot.relic ??= (ALL[mission]!.boss as RelicId | undefined) ?? null;
    pilot.credits += Math.round(reward(report.difficulty, report.mission) * (first ? 1 : REPLAY));
    bonus = Math.round(
      reward(report.difficulty, report.mission) *
        sweep(report.kills, report.total) *
        (first ? 1 : REPLAY),
    );
    pilot.credits += bonus;
    if (!known && enlightened(pilot)) pilot.paint = 'violet';
  }
  // Až po zápise výhry, aby sa nový tovar riadil už otvorenou misiou.
  return { ...bank(pilot, report), bonus };
}

export const fits = (item: Item, slot: Slot) => kindOf(slot) === spec(item.base).kind;
/** Kam kus patrí: prázdne miesto, inak to so slabším kusom. */
export const slotFor = (pilot: Pilot, item: Item): Slot =>
  SLOTS.filter((slot) => fits(item, slot)).sort(
    (a, b) =>
      (pilot.gear[a] ? rating(pilot.gear[a]) : 0) - (pilot.gear[b] ? rating(pilot.gear[b]) : 0),
  )[0]!;
/**
 * V sklade sú aspoň dva kusy toho istého druhu, od ktorých nie je v ničom lepší; dva preto, že modul sa montuje na obe strany.
 * Bez toho sa v nekonečnom lete nahromadili stovky kusov s radou. Kus zo sady prekoná len kus z tej istej sady.
 */
const spare = (pilot: Pilot, item: Item) => {
  const at = pilot.bag.indexOf(item);
  if (at < 0 || item.rarity === MYTHIC) return false;
  const above = pilot.bag.filter((one, i) => {
    if (one === item || one.base !== item.base || (item.set && one.set !== item.set)) return false;
    const [now, bare] = [rating(one) - rating(item), bareRating(one) - bareRating(item)];
    return now >= 0 && bare >= 0 && (now + bare > 0 || i < at);
  });
  return above.length >= 2;
};
/** Rada, či sa kus oplatí na dané miesto namontovať. */
export const mark = (pilot: Pilot, item: Item, slot = slotFor(pilot, item)) => {
  const now = pilot.gear[slot];
  const tip = spare(pilot, item) ? null : advice(now, item);
  // Výmena, ktorá rozbije bonus sady, nie je jasné zlepšenie.
  const breaks =
    now?.set &&
    now.set !== item.set &&
    setTier(setCount(pilot.gear, now.set)) >
      setTier(setCount({ ...pilot.gear, [slot]: item }, now.set));
  return tip === 'better' && breaks ? 'other' : tip;
};
/** Čo sa smie predať samo alebo naraz: nezamknuté, menej než legendárne a bez rady, teda horšie aj bez vylepšení. */
export const junk = (pilot: Pilot) =>
  pilot.bag.filter((one) => one.rarity < 4 && !one.locked && !mark(pilot, one));

/** Pripíše skúsenosti, kredity a nálezy; spoločné pre misie aj nekonečný let. */
export function bank(
  pilot: Pilot,
  report: Pick<Report, 'xp' | 'credits' | 'loot' | 'kills' | 'won'>,
): { levels: number; sold: Item[] } {
  const levels = gainXp(pilot, report.xp);
  pilot.credits += Math.round(report.credits);
  pilot.bag.push(...report.loot.map((one) => own(pilot, one)));
  // Pri plnom sklade ide preč najmenej vzácny a najslabší kus, nie práve ten nový. Kusy s radou ostanú, aj keby sklad pretiekol;
  // legendárne bez nej idú preč, až keď sa nezmestia ani samotné.
  const weakest = (from: Item[], held: number) =>
    from
      .sort((a, b) => a.rarity - b.rarity || rating(a) - rating(b))
      .slice(0, Math.max(0, held - BAG));
  const rare = pilot.bag.filter((one) => one.rarity >= 4);
  const sold = [
    ...weakest(junk(pilot), pilot.bag.length),
    ...weakest(
      rare.filter((one) => !one.locked && !mark(pilot, one)),
      rare.length,
    ),
  ];
  for (const item of sold) sell(pilot, item.id);
  if (report.won || report.kills >= RESTOCK_KILLS) restock(pilot);
  return { levels, sold };
}

export const reward = (difficulty: number, mission: number) =>
  Math.round(220 * growth(threat(difficulty, mission)) * (ALL[mission]!.secret?.prize ?? 1));
