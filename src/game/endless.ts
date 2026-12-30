import { ALL, MISSIONS, field, threat, type Mission, type Site, type Wave } from './campaign';
import { PLAIN, enemyDamage, takeOff, type Flight, type Rules } from './flight';
import { MYTHIC, growth, makeItem, type Item } from './items';
import { bank, frontier, loadout, type Loadout, type Pilot } from './pilot';
import { next, pick, type Rng } from './random';
import { SCRIPTED } from './bosses';
import type { EnemyKind } from './enemies';
import { RELIC_IDS, TROPHY_FROM, type RelicId } from './relics';

/**
 * Nekonečný let: úseky zložené z vĺn kampane, na konci každého je boss. Po ňom si hráč vyberie úpravu,
 * ktorá platí do konca letu. Čo v úseku získa, pripíše sa mu hneď.
 */

/** Čísla úprav; texty si ich odtiaľto berú. Každá niečo dá a niečo vezme. */
export const MOD = {
  ricochet: { shield: 0.5 },
  finder: { loot: 1, foeSpeed: 0.15 },
  glass: { power: 0.4, hull: 0.35 },
  fortress: { shield: 0.8, speed: 0.15 },
  rapid: { rate: 0.35, energy: 0.25 },
  sharp: { crit: 0.2, foeShots: 0.15 },
  novas: { bombs: 2, regen: 0.4 },
  brittle: { foeHp: 0.25, foeFire: 0.25 },
  medic: { hull: 0.15 },
  hunter: { boss: 0.6, foeHp: 0.15 },
  thick: { foeShots: 0.2, speed: 0.12 },
  twin: { foeFire: 0.2 },
} as const;
export type ModId = keyof typeof MOD;
/** Druhýkrát by už nič nepridali. */
const ONCE: ModId[] = ['ricochet', 'medic', 'twin'];

function apply(id: ModId, ship: Loadout, rules: Rules) {
  switch (id) {
    case 'ricochet':
      rules.bounce = true;
      ship.shield *= 1 - MOD.ricochet.shield;
      break;
    case 'finder':
      ship.stats.loot += MOD.finder.loot;
      rules.foeSpeed *= 1 + MOD.finder.foeSpeed;
      break;
    case 'glass':
      rules.power *= 1 + MOD.glass.power;
      ship.hull *= 1 - MOD.glass.hull;
      break;
    case 'fortress':
      ship.shield *= 1 + MOD.fortress.shield;
      ship.speed *= 1 - MOD.fortress.speed;
      break;
    case 'rapid':
      ship.stats.rate += MOD.rapid.rate;
      ship.energyRegen *= 1 - MOD.rapid.energy;
      break;
    case 'sharp':
      ship.stats.crit += MOD.sharp.crit;
      rules.foeShots *= 1 + MOD.sharp.foeShots;
      break;
    case 'novas':
      ship.shieldRegen *= 1 - MOD.novas.regen;
      break;
    case 'brittle':
      rules.foeHp *= 1 - MOD.brittle.foeHp;
      rules.foeFire *= 1 + MOD.brittle.foeFire;
      break;
    case 'medic':
      ship.hull *= 1 - MOD.medic.hull;
      break;
    case 'hunter':
      ship.stats.boss += MOD.hunter.boss;
      rules.foeHp *= 1 + MOD.hunter.foeHp;
      break;
    case 'thick':
      rules.foeShots *= 1 - MOD.thick.foeShots;
      ship.speed *= 1 - MOD.thick.speed;
      break;
    case 'twin':
      ship.perks.add('twin');
      rules.foeFire *= 1 + MOD.twin.foeFire;
  }
}

export interface Run {
  rng: Rng;
  /** Koľko úsekov je prejdených. */
  legs: number;
  mods: ModId[];
  difficulty: number;
  threat: number;
  /** Krajina naposledy a poradie bossov, aby sa hneď neopakovali. */
  scenery: string;
  /** Prekážka, ktorú dostal posledný úsek navyše. */
  extra: Extra | '';
  boss: number;
  /** Stav lode medzi úsekmi. */
  hull: number;
  bombs: number | null;
  /** Súčet za celý let; pilotovi je už pripísaný. */
  xp: number;
  credits: number;
  kills: number;
  levels: number;
  loot: Item[];
  sold: Item[];
  /** Mýtický kus z posledného úseku. */
  mythic: Item | null;
  /** Relikt, ktorý v poslednom úseku zosilnel. */
  trophy: RelicId | null;
  /** Rekord pred letom. */
  before: number;
}

export const campaignDone = (pilot: Pick<Pilot, 'done'>) =>
  pilot.done.every((missions) => missions >= MISSIONS.length);
/** Otvorí sa po celej kampani na všetkých obťažnostiach. Kto má rekord z čias, keď stačila Normálna, lieta ďalej. */
export const endlessOpen = (pilot: Pick<Pilot, 'done' | 'endless'>) =>
  pilot.endless > 0 || campaignDone(pilot);
/** Začína kúsok pod tým, čo má pilot v kampani pred sebou, potom každý úsek pritvrdí. */
const EASE = 8;
/**
 * Výdrž nepriateľov, skúsenosti a kredity rastú za úsek len o úroveň: inak by súboj s bossom trval desať minút
 * a jeden let by preskočil polovicu kampane. Poškodenie rastie rýchlejšie, preto sa let raz skončí.
 */
const STEEP = 1;
/** Od úseku `calm` rastie poškodenie pomalšie, inak ďaleko v lete zničí plnú loď jediná strela. */
const DANGER = { early: 4, late: 1.5, calm: 6 } as const;
const danger = (legs: number) =>
  enemyDamage(
    1 + Math.min(legs, DANGER.calm) * DANGER.early + Math.max(0, legs - DANGER.calm) * DANGER.late,
  );
/** Zbrane pilota medzi úsekmi aj letmi silnejú, preto boss za každý úsek vydrží o štvrtinu prvého viac. */
const BOSS_HP = 0.25;
/** Koľko trupu sa opraví po bossovi. */
export const PATCH = 0.35;
/** V sekundách; vlny sa skladajú z dvoch polovíc rôznych misií. */
const HALF = 36;

export function newRun(pilot: Pilot, seed: number): Run {
  const { difficulty, mission } = frontier(pilot);
  const rng = { seed };
  return {
    rng,
    legs: 0,
    mods: [],
    difficulty,
    threat: Math.max(1, threat(difficulty, mission) - EASE),
    scenery: '',
    extra: '',
    boss: Math.floor(next(rng) * BOSSES.length),
    hull: 1,
    bombs: null,
    xp: 0,
    credits: 0,
    kills: 0,
    levels: 0,
    loot: [],
    sold: [],
    mythic: null,
    trophy: null,
    before: pilot.endless,
  };
}

/** Spiaca trhlina je písaná pre let bez zbraní, jej vlny by boli nudné. */
const SOURCES = ALL.filter((m) => m.secret?.rule !== 'silent');
/** Noví bossovia sú len tu, v kampani ostáva šesť pôvodných. Striedajú sa, aby bol v každom lete z oboch. */
const VETERANS = MISSIONS.flatMap((m) => m.boss ?? []);
const BOSSES: EnemyKind[] = SCRIPTED.flatMap((kind, i) => {
  const old = VETERANS[Math.floor(i / 2) + (i > 8 ? 1 : 0)];
  return old && (i % 2 || i === 8) ? [kind, old] : [kind];
});
/** Zberač nosí zbrane Ľadoborca, Taviarne, Matky a Konvoja; čím ďalej v lete, tým má väčší výber. */
const SPOILS = ['cannon', 'furnace', 'pylon', 'wagon'] as const;

/**
 * Každý úsek dostane navyše jednu prekážku, ktorú jeho krajina nemá: samotné krajiny mali laserový plot len v štvrtine úsekov.
 * Elektrárne a delá stoja namiesto iných cieľov, lebo tie miesta sú určite voľné.
 */
type Extra = 'plant' | 'gun' | 'mine';
const EXTRA = { plant: { count: 3, apart: 0.15 }, gun: { count: 4, apart: 0.08 } } as const;
/** Spiaca trhlina nemá v kampani na zemi nič. */
const BARE: Site[] = [
  [0.1, 'depot', -8],
  [0.18, 'tank', 9],
  [0.46, 'depot', 8],
  [0.54, 'tank', -7],
  [0.9, 'depot', -9],
];
function build(ground: Site[], kind: keyof typeof EXTRA): Site[] {
  const { count, apart } = EXTRA[kind];
  let left: number = count;
  let last = -1;
  return ground.map((site) => {
    const [at, , x] = site;
    if (!left || at - last < apart) return site;
    left--;
    last = at;
    return [at, kind, x];
  });
}

function plan(run: Run): Mission {
  const { rng } = run;
  const place = pick(
    rng,
    ALL.filter((m) => m.id !== run.scenery),
  );
  const [a, b] = [pick(rng, SOURCES), pick(rng, SOURCES)];
  const [flipA, flipB] = [next(rng) < 0.5, next(rng) < 0.5];
  const turn = (flip: boolean) => (wave: Wave) => (flip ? { ...wave, x: -wave.x } : wave);
  const mix = (one: Wave[], two: Wave[]) => [
    ...one.filter((w) => w.at < HALF).map(turn(flipA)),
    ...two.filter((w) => w.at >= HALF && w.at < HALF * 2).map(turn(flipB)),
  ];
  const sites = place.ground.filter(([, kind]) => kind !== 'hatch');
  const lacking = (['plant', 'gun', 'mine'] as const).filter(
    (kind) =>
      !sites.some(([, one]) => one === kind) &&
      // Medzera v bráne a medzera v plote by mohli byť naraz na opačných stranách.
      !(kind === 'plant' && place.hazard?.kind === 'gates'),
  );
  // Tá istá dvakrát po sebe len tam, kde iná nechýba.
  const fresh = lacking.filter((kind) => kind !== run.extra);
  const extra = pick(rng, fresh.length ? fresh : lacking);
  run.extra = extra;
  const waves = mix(a.waves, b.waves);
  return {
    id: place.id,
    world: place.world,
    waves: extra === 'mine' ? [...waves, ...field(15, 3), ...field(48, 4)] : waves,
    harder: [0, 1, 2].map((i) => mix(a.harder[i]!, b.harder[i]!)) as Mission['harder'],
    boss: BOSSES[(run.boss + run.legs) % BOSSES.length]!,
    spoils: SPOILS.slice(0, 2 + Math.floor(run.legs / 3)),
    ...(place.hazard && { hazard: place.hazard }),
    ground: extra === 'mine' ? sites : build(sites.length ? sites : BARE, extra),
  };
}

export function nextLeg(run: Run, pilot: Pilot): Flight {
  const ship = loadout(pilot);
  const rules: Rules = { ...PLAIN, foeDamage: danger(run.legs), bossHp: 1 + run.legs * BOSS_HP };
  for (const id of run.mods) apply(id, ship, rules);
  const mission = plan(run);
  run.scenery = mission.id;
  const f = takeOff({
    ship,
    difficulty: Math.min(3, run.difficulty + Math.floor(run.legs / 3)),
    plan: mission,
    index: -1,
    threat: run.threat + run.legs * STEEP,
    seed: Math.floor(next(run.rng) * 2 ** 31),
    replay: false,
    rules,
  });
  f.hull = ship.hull * run.hull;
  if (run.bombs !== null) f.bombs = run.bombs;
  return f;
}

/** Pripíše pilotovi, čo v úseku získal, a pripraví loď na ďalší. */
export function land(run: Run, pilot: Pilot, f: Flight) {
  const won = f.state === 'won';
  const prize = won ? Math.round(220 * growth(f.threat)) : 0;
  const credits = f.credits + prize;
  const loot = [...f.loot];
  run.mythic = null;
  run.trophy = null;
  if (won) {
    run.legs++;
    if (run.legs === LEGEND && pilot.endless < LEGEND)
      loot.push(makeItem(run.rng, Math.min(100, f.threat), 4));
    const boss = f.mission.boss as RelicId;
    const relic = (RELIC_IDS as readonly string[]).includes(boss);
    if (relic && run.legs >= TROPHY_FROM && !pilot.trophies.includes(boss)) {
      pilot.trophies.push(boss);
      run.trophy = boss;
    }
    const sure = run.legs === SURE && pilot.endless < SURE;
    if (sure || next(run.rng) < mythicChance(run.legs)) {
      run.mythic = makeItem(run.rng, Math.min(100, f.threat), MYTHIC);
      loot.push(run.mythic);
    }
    if (run.legs > pilot.endless) {
      pilot.endless = run.legs;
      for (const [paint, legs] of Object.entries(PAINT_LEGS))
        if (legs === run.legs) pilot.paint = paint as keyof typeof PAINT_LEGS;
    }
    const medic = run.mods.includes('medic');
    run.hull = medic ? 1 : Math.min(1, f.hull / f.ship.hull + PATCH);
    const novas = run.mods.filter((id) => id === 'novas').length * MOD.novas.bombs;
    run.bombs = Math.min(6, f.bombs + 1 + novas);
  }
  const { levels, sold } = bank(pilot, { xp: f.xp, credits, loot, kills: f.kills, won });
  run.xp += f.xp;
  run.credits += credits;
  run.kills += f.kills;
  run.levels += levels;
  run.loot.push(...loot);
  run.sold.push(...sold);
}

/** Tri rôzne úpravy na výber. */
export function offers(run: Run, pilot: Pilot): ModId[] {
  const { perks } = loadout(pilot);
  const pool = (Object.keys(MOD) as ModId[]).filter(
    (id) => !(ONCE.includes(id) && run.mods.includes(id)) && !(id === 'twin' && perks.has('twin')),
  );
  return [0, 1, 2].map(() => pool.splice(Math.floor(next(run.rng) * pool.length), 1)[0]!);
}

/** Šanca na mýtický kus za prejdený úsek; čím ďalej, tým väčšia. */
export const MYTHIC_FROM = 4;
export const mythicChance = (leg: number) =>
  leg < MYTHIC_FROM ? 0 : Math.min(0.5, 0.12 + (leg - MYTHIC_FROM) * 0.06);
/** Za tento úsek príde prvý raz mýtický kus určite. */
export const SURE = 12;
/** Úsek, za ktorý príde prvý raz legendárny kus, a úseky, ktoré otvoria náter. */
export const LEGEND = 5;
export const PAINT_LEGS = { frost: 3, moss: 8, gold: 10 } as const;
export const PAINTS = ['plain', 'violet', 'frost', 'moss', 'gold'] as const;
