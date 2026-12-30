import { RELIC, type RelicId } from './relics';
import { ALL, SECRETS, threat, type Mission, type TargetKind } from './campaign';
import {
  ENEMIES,
  TRAITS,
  type Attack,
  type EnemyKind,
  type PathId,
  type Trait,
  type EnemySpec,
} from './enemies';
import {
  drawScale,
  BEYOND,
  growth,
  itemScale,
  makeItem,
  rollRarity,
  spec,
  type BaseId,
  type Item,
  type Slot,
} from './items';
import {
  drive,
  fallen,
  health,
  moveRays,
  rattle,
  COIL,
  SCORCH,
  type Ray,
  type Wall,
} from './bosses';
import { BOON, SHIELD_DRAW, gainXp, xpGrowth, type Loadout } from './pilot';
import { between, next, pick, type Rng } from './random';
import { PERK, type Perk } from './stats';

/** Polovica šírky a výšky herného poľa. Kladné y je vpred. */
export const FIELD = { x: 22, y: 15.5 } as const;
/** Vlny v kampani sú písané pre pole široké 2 × 16. */
const WIDE = FIELD.x / 16;
export const STEP = 1 / 60;
const OUT = 4;

export interface Input {
  /** Smer −1 až 1, alebo cieľový bod (prst). */
  x: number;
  y: number;
  target: { x: number; y: number } | null;
  fire: boolean;
  bomb: boolean;
  /** Tlačidlo reliktu. */
  relic?: boolean;
}

/** Stroj, ktorý na chvíľu bojuje za hráča, alebo vagón za jeho loďou. */
export interface Ally {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  left: number;
  reload: number;
}

export type ShotKind = 'bolt' | 'lance' | 'plasma' | 'rocket' | 'wave' | 'mirror' | 'spark';
type Source = 'front' | 'rear' | 'module';

export interface Shot {
  kind: ShotKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  source: Source;
  age: number;
  life: number;
  /** Koľko nepriateľov ešte prestrelí. */
  pierce: number;
  splash: number;
  homing: boolean;
  /** Stred vlnenia. */
  axis: number;
  hit: number[];
  bounced?: boolean;
  dead: boolean;
}
/**
 * Druhy nepriateľských striel; každý má vlastný tvar.
 * `shell` vybuchne v cieli, `seed` sa rozpadne na guľky, `missile` ide za hráčom, ostatné letia rovno.
 */
export type BulletKind = 'ball' | 'needle' | 'blade' | 'lump' | 'shell' | 'seed' | 'missile';
export interface Bullet {
  kind: BulletKind;
  age: number;
  /** Vek, v ktorom vybuchne, rozpadne sa alebo dohorí. */
  fuse: number;
  /** Na koľko guliek sa rozpadne. */
  split: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  grazed: boolean;
  dead: boolean;
  /** Bezčas ju zastavil: visí vo vzduchu a dá sa zostreliť. */
  held?: boolean;
}
/** Dosah výbuchu granátu; kruh na mieste dopadu svieti od výstrelu. */
export const BLAST = 2.7;
/** Kam granát dopadne. */
export const landing = (b: Bullet) => ({
  x: b.x + b.vx * (b.fuse - b.age),
  y: b.y + b.vy * (b.fuse - b.age),
});
/** Zvislý lúč: najprv varuje, potom páli. */
export interface Beam {
  x: number;
  y: number;
  age: number;
  owner: number;
  hit: boolean;
}
export const BEAM = { warn: 1.1, live: 0.7, width: 1.1 } as const;

/** Výbuch spod zeme: kruh najprv varuje, potom zasiahne všetko nad sebou, aj nepriateľov. */
export interface Vent {
  x: number;
  y: number;
  age: number;
  fired: boolean;
  /** Väčší kruh, z ktorého sa vynorí Hlbinár. */
  radius?: number;
}
export const VENT = { warn: 1.5, live: 0.6, radius: 2.8 } as const;
/** Brána cez celé pole, bezpečná je len medzera okolo `x`. */
export interface Gate {
  x: number;
  y: number;
  hit: boolean;
}
export const GATE = { half: 4.2, speed: 6 } as const;

/**
 * Laserový plot cez celé pole, letí s krajinou kúsok za svojou elektrárňou. Kto ju zničí, tomu zhasne;
 * inak ostáva úzka medzera okolo `x` na opačnej strane.
 */
export interface Fence {
  /** Číslo elektrárne v `ground`. */
  owner: number;
  x: number;
  y: number;
  at: number;
  on: boolean;
  hit: boolean;
}
export const FENCE = { half: 3, behind: 1.6, gap: 10 } as const;
/** Mína sa pri lodi rozbliká a potom vybuchne do `BLAST`; zasiahne aj stroje a susedné míny. */
export const MINE = { near: 4.8, chain: 0.25 } as const;
/** Koľko sekúnd mína bliká; na nižších obťažnostiach dlhšie. */
export const mineWarn = (difficulty: number) => Math.max(0.95, 1.25 - difficulty * 0.1);
/** Delo na zemi: ako často strieľa a ako dlho pred prvou ranou mieri. */
const GUN = { every: 1.9, first: 0.9 } as const;

export interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  hp: number;
  max: number;
  radius: number;
  age: number;
  path: PathId;
  /** Kde vletel; dráha sa počíta odtiaľ. */
  ox: number;
  oy: number;
  traits: Trait[];
  timers: number[];
  spin: number;
  flash: number;
  slow: number;
  parent: number;
  phase: number;
  dead: boolean;
  /** Boss s časťami sa nedá zraniť, kým aspoň jedna drží. */
  guarded: boolean;
  /** Privolaný stroj alebo úlomok: bez odmeny, inak by sa oplatilo súboj naťahovať. */
  bred: boolean;
  touch: number;
  /** Boss, ktorý sa vrhá: záporné je čas do ďalšieho útoku, od nuly svieti dráha, od `DIVE.warn` padá. */
  dive: number;
  /** Kam sa vrhne. */
  goal: number;
  /** Mína: čas do výbuchu, kým sa nerozbliká, tak nekonečno. */
  fuse: number;
  /** Bossovia zo `bosses.ts`: čo práve robia, koľko to ešte potrvá a čo si pamätajú. */
  mode: number;
  clock: number;
  memo: number[];
  links: { a: number; b: number; age: number }[];
  /** Výška oproti rovine letu; záporná je pod ňou. */
  up: number;
  /** Je pod zemou alebo mimo hry: nedá sa trafiť ani doň naraziť. */
  hidden: boolean;
  /** Bežné útoky mlčia. */
  quiet: boolean;
}
export const DIVE = { warn: 1.15, speed: 36, rest: [4.2, 3.4, 2.6], spray: 0.16 } as const;

/** Cieľ na zemi. Strely ho zasiahnu a letia ďalej, aby nekryl nepriateľov. */
export interface Target {
  id: number;
  kind: TargetKind;
  /** Kde je na hernom poli z pohľadu pilota; `y` sa mení, ako loď letí. */
  x: number;
  y: number;
  at: number;
  hp: number;
  max: number;
  /** Delo: čas do ďalšieho výstrelu. */
  reload: number;
  dead: boolean;
}
/** Rýchlosť zeme na hernom poli. Krajina je hlbšie, preto sa zdá pomalšia než jej `SCROLL`. */
export const GROUND = 5.8;
const TARGET_HP: Record<TargetKind, number> = {
  tank: 38,
  depot: 62,
  mast: 48,
  hatch: 105,
  plant: 62,
  gun: 48,
};
const TARGET_SIZE = 1.9;
/** Dosah výbuchu nádrže na nepriateľov aj susedné ciele. */
export const TANK = 5.5;
/** Koľko sekúnd po zničení antény nepriatelia nestrieľajú. */
export const JAM = 3.5;

export type PickupKind = 'credits' | 'repair' | 'energy' | 'bomb' | 'item';
export interface Pickup {
  kind: PickupKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  value: number;
  item?: Item;
  dead: boolean;
}

/** Čo sa stalo od posledného prečítania; obraz a zvuk si to vyberú. */
export type FlightEvent =
  | { type: 'boom'; x: number; y: number; size: number; tone: 'enemy' | 'boss' | 'ship' | 'plasma' }
  | { type: 'hit'; x: number; y: number; crit: boolean }
  | { type: 'arc'; points: [number, number][] }
  | { type: 'shoot'; source: Source; base: BaseId }
  | { type: 'pickup'; kind: PickupKind; item?: Item }
  | { type: 'hurt'; hull: boolean }
  | { type: 'pulse'; x: number; y: number; radius: number }
  | { type: 'bomb' }
  | { type: 'shieldBreak' }
  | { type: 'level'; level: number }
  | { type: 'boss' }
  | { type: 'phase' }
  /** Boss sa po dlhom boji začal prehrievať. */
  | { type: 'worn' }
  | { type: 'saved' }
  | { type: 'beam' }
  | { type: 'vent'; x: number; y: number; radius: number }
  | { type: 'blast'; x: number; y: number }
  | { type: 'split'; x: number; y: number }
  | { type: 'raze'; id: number; kind: TargetKind }
  | { type: 'jam' }
  /** Doba Dirigenta; `length` je jej dĺžka, aby sa hudba pridala. */
  | { type: 'beat'; strong: boolean; length: number; x: number; y: number }
  | { type: 'still'; x: number; y: number }
  | { type: 'unplug'; x: number; y: number }
  | { type: 'fury' }
  | { type: 'reload' }
  | { type: 'relic'; id: RelicId }
  | { type: 'charged' }
  | { type: 'secret'; id: string }
  | { type: 'end'; won: boolean };

interface Spawn {
  at: number;
  kind: EnemyKind;
  x: number;
  path: PathId;
  elite: boolean;
}

export interface Flight {
  rng: Rng;
  ship: Loadout;
  mission: Mission;
  difficulty: number;
  missionIndex: number;
  rules: Rules;
  threat: number;
  /** Misia je už splnená: kreditov je menej. */
  replay: boolean;
  time: number;
  state: 'flying' | 'won' | 'lost';
  /** Čas od konca, kým sa ukáže výsledok. */
  after: number;
  x: number;
  y: number;
  /** Naklonenie lode do strany, len pre obraz. */
  lean: number;
  hull: number;
  shield: number;
  energy: number;
  bombs: number;
  safe: number;
  sinceHurt: number;
  sinceFire: number;
  firing: number;
  streak: number;
  streakLeft: number;
  shots: Shot[];
  bullets: Bullet[];
  beams: Beam[];
  vents: Vent[];
  gates: Gate[];
  fences: Fence[];
  /** Čo práve robí boss zo `bosses.ts`; každý krok sa skladá nanovo. */
  rays: Ray[];
  wall: Wall | null;
  pull: { x: number; y: number } | null;
  magnet: { x: number; y: number } | null;
  /** Čas, kým môže laser alebo kus Roja znova popáliť. */
  scorch: number;
  /** Sila bočného vetra, kladná fúka doprava. */
  wind: number;
  hazardIn: number;
  enemies: Enemy[];
  pickups: Pickup[];
  spawns: Spawn[];
  ground: Target[];
  /** Čas letu nad krajinou; v časovej bubline plynie pomalšie ako `time`. */
  road: number;
  jam: number;
  /** Hnev Pyry: kladné sú zosilnené zbrane, záporné čas od konca. */
  fury: number;
  razed: number;
  /** Tajná misia nájdená v tomto lete. */
  found: string | null;
  /** Kedy podľa plánu misia skončí alebo príde boss. */
  ends: number;
  bossAt: number;
  boss: number;
  cooldowns: Partial<Record<Slot, number>>;
  /** Odpočty masteries a legendárnych vlastností. */
  clocks: Partial<Record<Perk | 'forge', number>>;
  volleys: number;
  bubble: number;
  hoped: boolean;
  /** Zničené stroje do ďalšej novy zo sady. */
  charge: number;
  bombHeld: boolean;
  /** Nabitie reliktu 0 až 1. */
  relic: number;
  relicHeld: boolean;
  /** Lúč Žeravej pece práve páli. */
  forging: boolean;
  dash: { x: number; y: number; left: number; hit: number[] } | null;
  allies: Ally[];
  nextId: number;
  xp: number;
  credits: number;
  loot: Item[];
  kills: number;
  total: number;
  level: number;
  levelXp: number;
  events: FlightEvent[];
}

/** O koľko sú nepriatelia odolnejší a silnejší než na prvej úrovni. */
export const enemyHp = (level: number) => 1.064 ** (level - 1);
export const enemyDamage = (level: number) => 1.056 ** (level - 1);
const foeDamage = (f: Flight) => enemyDamage(f.threat) * f.rules.foeDamage;

/** Čo v nekonečnom lete menia úpravy; v kampani platí `PLAIN`. */
export interface Rules {
  /** Násobok poškodenia hráča. */
  power: number;
  foeHp: number;
  /** Násobok výdrže bossa a jeho častí navyše k `foeHp`. */
  bossHp: number;
  foeDamage: number;
  foeSpeed: number;
  foeFire: number;
  /** Rýchlosť nepriateľských striel. */
  foeShots: number;
  /** Strely hráča sa raz odrazia od okraja. */
  bounce: boolean;
}
export const PLAIN: Rules = {
  power: 1,
  foeHp: 1,
  bossHp: 1,
  foeDamage: 1,
  foeSpeed: 1,
  foeFire: 1,
  foeShots: 1,
  bounce: false,
};

export const newFlight = (
  ship: Loadout,
  difficulty: number,
  mission: number,
  seed: number,
  replay = false,
  /** Pomoc po prehrách, pozri `help`. */
  aid = 0,
): Flight =>
  takeOff({
    ship,
    difficulty,
    plan: ALL[mission]!,
    index: mission,
    threat: threat(difficulty, mission),
    seed,
    replay,
    rules: { ...PLAIN, power: 1 + aid, foeDamage: 1 / (1 + aid) },
  });

export function takeOff({
  ship,
  difficulty,
  plan,
  index,
  threat: level,
  seed,
  replay,
  rules,
}: {
  ship: Loadout;
  difficulty: number;
  plan: Mission;
  /** Miesto v `ALL`; úsek nekonečného letu má −1. */
  index: number;
  threat: number;
  seed: number;
  replay: boolean;
  rules: Rules;
}): Flight {
  // Každá obťažnosť pridá ďalšiu sadu vĺn k tým predošlým.
  const spawns: Spawn[] = [...plan.waves, ...plan.harder.slice(0, difficulty).flat()]
    .flatMap((wave) =>
      Array.from({ length: wave.count }, (_, i): Spawn => ({
        at: wave.at + i * wave.gap,
        kind: wave.kind,
        // Bez odstupu stoja vedľa seba, s odstupom sa striedajú po stranách.
        x:
          WIDE *
          (wave.x + wave.spread * (wave.gap === 0 ? i - (wave.count - 1) / 2 : ((i * 2) % 5) - 2)),
        path: wave.path,
        elite: wave.elite ?? false,
      })),
    )
    .sort((a, b) => a.at - b.at);
  const last = spawns[spawns.length - 1]?.at ?? 0;
  const ends = last + (plan.boss ? 9 : 8);
  return {
    rng: { seed },
    ship,
    mission: plan,
    difficulty,
    missionIndex: index,
    rules,
    threat: level,
    replay,
    time: 0,
    state: 'flying',
    after: 0,
    x: 0,
    y: 4 - FIELD.y,
    lean: 0,
    hull: ship.hull,
    shield: plan.secret?.rule === 'bare' ? 0 : ship.shield,
    energy: ship.energy,
    bombs: 2 + (ship.perks.has('spareBomb') ? 1 : 0) + (ship.boons.silent ? BOON.silent.bombs : 0),
    safe: 2,
    sinceHurt: 9,
    sinceFire: 9,
    firing: 0,
    streak: 0,
    streakLeft: 0,
    shots: [],
    bullets: [],
    beams: [],
    vents: [],
    gates: [],
    rays: [],
    wall: null,
    pull: null,
    magnet: null,
    scorch: 0,
    wind: 0,
    hazardIn: 9,
    enemies: [],
    pickups: [],
    spawns,
    ground: plan.ground.map(([at, kind, x], i) => {
      const hp = TARGET_HP[kind] * enemyHp(level) * rules.foeHp;
      // Záporné čísla, aby sa neplietli s nepriateľmi v zozname zásahov strely.
      return {
        id: -1 - i,
        kind,
        x,
        y: at * ends * GROUND,
        at: at * ends,
        hp,
        max: hp,
        reload: GUN.first,
        dead: false,
      };
    }),
    fences: plan.ground.flatMap(([at, kind, x], i) =>
      kind === 'plant'
        ? {
            owner: -1 - i,
            x: x < 0 ? FENCE.gap : -FENCE.gap,
            y: Infinity,
            at: at * ends + FENCE.behind,
            on: true,
            hit: false,
          }
        : [],
    ),
    road: 0,
    jam: 0,
    fury: -BOON.bare.rest,
    razed: 0,
    found: null,
    ends,
    bossAt: plan.boss ? last + 9 : Infinity,
    boss: 0,
    cooldowns: {},
    clocks: {},
    volleys: 0,
    bubble: 0,
    hoped: false,
    charge: 0,
    bombHeld: false,
    relic: 1,
    relicHeld: false,
    forging: false,
    dash: null,
    allies: [],
    nextId: 1,
    xp: 0,
    credits: 0,
    loot: [],
    kills: 0,
    total: spawns.length,
    level: ship.level,
    levelXp: ship.xp,
    events: [],
  };
}

const rule = (f: Flight) => f.mission.secret?.rule;
const has = (f: Flight, perk: Perk) => f.ship.perks.has(perk);
/** Raz za `every` sekúnd vráti áno. */
function ready(f: Flight, perk: Perk, every: number): boolean {
  if (!has(f, perk) || (f.clocks[perk] ?? 0) > 0) return false;
  f.clocks[perk] = every;
  return true;
}
const inside = (x: number, y: number, by = 0) =>
  Math.abs(x) < FIELD.x + by && Math.abs(y) < FIELD.y + by;
const near = (ax: number, ay: number, bx: number, by: number, r: number) =>
  (ax - bx) ** 2 + (ay - by) ** 2 < r * r;

/** Priebeh misie 0 až 1 pre ukazovateľ. */
export const progress = (f: Flight) => Math.min(1, f.time / f.ends);

export function step(f: Flight, input: Input, dt = STEP) {
  f.time += dt;
  if (f.state !== 'flying') f.after += dt;
  if (f.state !== 'lost') {
    moveShip(f, input, dt);
    recover(f, dt);
    if (f.state === 'flying') {
      if (input.fire && rule(f) !== 'silent') fire(f, dt);
      else f.firing = 0;
      if (input.bomb && !f.bombHeld) bomb(f);
      moveRelic(f, input, dt);
    }
  }
  f.bombHeld = input.bomb;
  f.relicHeld = input.relic ?? false;
  for (const perk of Object.keys(f.clocks) as Perk[])
    f.clocks[perk] = Math.max(0, f.clocks[perk]! - dt);

  const pace = f.bubble > 0 ? PERK.timeBubbleSlow : 1;
  f.bubble = Math.max(0, f.bubble - dt);
  if (f.state === 'flying') spawn(f);
  moveGround(f, dt * pace);
  moveHazards(f, dt * pace);
  moveEnemies(f, dt * pace);
  moveBullets(f, dt * pace);
  moveBeams(f, dt * pace);
  moveRays(f, dt * pace);
  moveShots(f, dt);
  movePickups(f, dt);

  f.shots = f.shots.filter((s) => !s.dead);
  f.bullets = f.bullets.filter((b) => !b.dead);
  f.enemies = f.enemies.filter((e) => !e.dead);
  f.pickups = f.pickups.filter((p) => !p.dead);

  const over = f.spawns.length === 0 && f.enemies.length === 0 && (!f.mission.boss || f.boss > 0);
  if (f.state === 'flying' && over) finish(f, true);
}

function finish(f: Flight, won: boolean) {
  f.forging = false;
  f.state = won ? 'won' : 'lost';
  if (won) {
    // Tajná misia dá prvý raz aspoň epický kus.
    if (f.mission.secret && !f.replay)
      f.loot.push(makeItem(f.rng, f.threat, rollRarity(f.rng, f.difficulty * 0.25, 3)));
    f.bullets = [];
    f.beams = [];
    f.vents = [];
    f.gates = [];
    f.fences = [];
    f.rays = [];
    f.wall = f.pull = f.magnet = null;
  }
  f.events.push({ type: 'end', won });
}

function moveShip(f: Flight, input: Input, dt: number) {
  if (f.dash) {
    f.x = Math.max(-FIELD.x + 1, Math.min(FIELD.x - 1, f.x + f.dash.x * dt));
    f.y = Math.max(-FIELD.y + 1, Math.min(FIELD.y - 2, f.y + f.dash.y * dt));
    return;
  }
  let { x, y } = input;
  const speed = f.ship.speed;
  if (input.target) {
    x = (input.target.x - f.x) / (speed * dt);
    y = (input.target.y - f.y) / (speed * dt);
  }
  const length = Math.hypot(x, y);
  if (length > 1) {
    x /= length;
    y /= length;
  }
  f.x = Math.max(
    -FIELD.x + 1,
    Math.min(FIELD.x - 1, f.x + (x * speed + f.wind + (f.pull?.x ?? 0)) * dt),
  );
  f.y = Math.max(-FIELD.y + 1, Math.min(FIELD.y - 2, f.y + (y * speed + (f.pull?.y ?? 0)) * dt));
  f.lean += (x - f.lean) * Math.min(1, dt * 9);
}

function recover(f: Flight, dt: number) {
  const { ship } = f;
  f.fury -= dt;
  f.safe = Math.max(0, f.safe - dt);
  f.sinceHurt += dt;
  f.streakLeft -= dt;
  if (f.streakLeft <= 0) f.streak = 0;
  f.energy = Math.min(ship.energy, f.energy + ship.energyRegen * dt);
  const bare = rule(f) === 'bare';
  const resting = f.sinceHurt < ship.shieldDelay && !has(f, 'bastion');
  if (!bare && f.shield < ship.shield && !resting && f.energy > 0) {
    // Obnovuje sa len toľko, na koľko je energia.
    const paid = Math.min(f.energy, SHIELD_DRAW * dt);
    f.shield = Math.min(ship.shield, f.shield + (ship.shieldRegen * paid) / SHIELD_DRAW);
    f.energy -= paid;
  }
  if (has(f, 'nanites')) heal(f, ship.hull * PERK.nanites * dt);
  if (ready(f, 'recharge', PERK.recharge) && f.time > 1) refill(f);
  if (ready(f, 'halo', PERK.haloEvery)) wipe(f, f.x, f.y, PERK.haloRadius);
}

/** Letí sa najviac s piatimi novami; z nekonečného letu ich môže byť viac a tie sa neberú. */
const refill = (f: Flight) => {
  f.bombs = Math.max(f.bombs, Math.min(5, f.bombs + 1));
};
const heal = (f: Flight, amount: number) => {
  f.hull = Math.min(f.ship.hull, f.hull + amount);
};

/** Zmaže nepriateľské strely v okolí. */
function wipe(f: Flight, x: number, y: number, radius: number) {
  for (const b of f.bullets) if (near(b.x, b.y, x, y, radius)) b.dead = true;
  f.events.push({ type: 'pulse', x, y, radius });
}

// -------------------------------------------------------------------- relikty

/** V misii bez zbraní relikt nefunguje, tam má pilot len novu. */
export const relicOf = (f: Pick<Flight, 'ship' | 'mission'>) =>
  f.mission.secret?.rule === 'silent' ? null : f.ship.relic;

function charge(f: Flight, seconds: number) {
  if (!relicOf(f) || f.relic >= 1 || f.forging) return;
  f.relic = Math.min(1, f.relic + seconds / RELIC.charge);
  if (f.relic >= 1) f.events.push({ type: 'charged' });
}

function moveRelic(f: Flight, input: Input, dt: number) {
  const relic = relicOf(f);
  if (!relic) return;
  charge(f, dt);
  const pressed = input.relic && !f.relicHeld;
  if (relic.id === 'smelter') forge(f, relic.tier, input.relic ?? false, Boolean(pressed), dt);
  else if (pressed && f.relic >= 1) {
    f.relic = 0;
    f.events.push({ type: 'relic', id: relic.id });
    invoke(f, relic.id, relic.tier, input);
  }
  if (f.dash) rush(f, relic.tier, dt);
  moveAllies(f, relic.id, relic.tier, dt);
}

function invoke(f: Flight, id: Exclude<RelicId, 'smelter'>, tier: number, input: Input) {
  switch (id) {
    case 'talon': {
      const [dx, dy] = input.target
        ? [input.target.x - f.x, input.target.y - f.y]
        : [input.x, input.y];
      const length = Math.hypot(dx, dy);
      // Stojaca loď uskočí na tú stranu, kde má viac miesta.
      const [x, y] = length > 0.5 ? [dx / length, dy / length] : [f.x < 0 ? 1 : -1, 0];
      const { speed, time, safe } = RELIC.talon;
      f.dash = { x: x * speed, y: y * speed, left: time, hit: [] };
      f.safe = Math.max(f.safe, time + safe);
      break;
    }
    case 'icebreaker': {
      const { radius, power } = RELIC.icebreaker;
      const reach = radius(tier);
      const damage = gunPower(f, 'front') * power(tier);
      for (const b of f.bullets) {
        if (!near(b.x, b.y, f.x, f.y, reach)) continue;
        b.dead = true;
        // Granát stojí nad svojím cieľom, preto sa smer berie od lode.
        const angle = b.vx || b.vy ? Math.atan2(-b.vx, -b.vy) : Math.atan2(b.x - f.x, b.y - f.y);
        shoot(f, 'module', b.x, b.y, angle, 28, damage, { kind: 'mirror', homing: true });
      }
      for (const e of f.enemies) if (near(e.x, e.y, f.x, f.y, reach + e.radius)) e.slow = 3;
      f.safe = Math.max(f.safe, 0.5);
      f.events.push({ type: 'pulse', x: f.x, y: f.y, radius: reach });
      break;
    }
    case 'convoy': {
      const side = f.x < 0 ? 1 : -1;
      f.allies = [1, 2, 3].map((i) => ({
        id: f.nextId++,
        kind: 'wagon',
        x: f.x + side * i * RELIC.convoy.gap,
        y: f.y,
        left: RELIC.convoy.time(tier),
        reload: i * 0.1,
      }));
      break;
    }
    case 'orloj':
      f.bubble = Math.max(f.bubble, RELIC.orloj.time(tier));
      break;
    case 'mother': {
      const count = RELIC.mother.count(tier);
      const join = (kind: EnemyKind, x: number, y: number, i: number) =>
        f.allies.push({ id: f.nextId++, kind, x, y, left: RELIC.mother.time, reload: i * 0.08 });
      const weak = f.enemies
        .filter((e) => !e.dead && !e.parent && WEAK.has(e.kind) && inside(e.x, e.y))
        .slice(0, count);
      weak.forEach((e, i) => {
        kill(f, e, true);
        join(e.kind, e.x, e.y, i);
      });
      // Pri bossovi nie je koho pozvať, preto aspoň dva stroje priletia samy.
      for (let i = weak.length; i < 2; i++) join('dart', f.x + (i ? 3 : -3), -FIELD.y, i);
    }
  }
}
/** Koho Materské znamenie presvedčí. */
const WEAK = new Set<EnemyKind>(['dart', 'fighter', 'wasp', 'gunship', 'sniper', 'bomber']);

/** Pazúr: loď letí skrz nepriateľov a každého raz zasiahne. */
function rush(f: Flight, tier: number, dt: number) {
  const dash = f.dash!;
  for (const e of f.enemies) {
    if (e.dead || dash.hit.includes(e.id) || !near(e.x, e.y, f.x, f.y, e.radius + 1.4)) continue;
    dash.hit.push(e.id);
    wound(f, e, gunPower(f, 'front') * RELIC.talon.power(tier), false);
  }
  dash.left -= dt;
  if (dash.left <= 0) f.dash = null;
}

/** Žeravá pec páli, kým hráč drží tlačidlo; čo nevypáli, to mu ostane. */
function forge(f: Flight, tier: number, held: boolean, pressed: boolean, dt: number) {
  if (pressed && f.relic >= RELIC.smelter.least && !f.forging) {
    f.forging = true;
    f.events.push({ type: 'relic', id: 'smelter' });
  }
  if (!f.forging) return;
  const { time, width, power } = RELIC.smelter;
  f.relic = Math.max(0, f.relic - dt / time);
  const before = f.clocks.forge ?? 0;
  if (before <= 0) {
    // Desaťkrát za sekundu, aby zásahy blikali a nezahltili zvuk.
    f.clocks.forge = 0.1;
    const damage = gunPower(f, 'front') * power(tier) * 0.1;
    for (const e of [...f.enemies])
      if (!e.dead && e.y > f.y && inside(e.x, e.y, 1) && Math.abs(e.x - f.x) < width + e.radius)
        wound(f, e, damage, false);
    for (const t of f.ground)
      if (!t.dead && t.y > f.y && inside(t.x, t.y) && Math.abs(t.x - f.x) < width + 1)
        hitTarget(f, t, damage);
  }
  if (!held || f.relic <= 0) f.forging = false;
}

function moveAllies(f: Flight, id: RelicId, tier: number, dt: number) {
  const { convoy, mother } = RELIC;
  f.allies.forEach((a, i) => {
    a.left -= dt;
    a.reload -= dt;
    if (id === 'convoy') {
      const front = f.allies[i - 1] ?? f;
      const far = Math.hypot(front.x - a.x, front.y - a.y);
      const pull = far > convoy.gap ? (far - convoy.gap) / far : 0;
      a.x += (front.x - a.x) * pull;
      a.y += (front.y - a.y) * pull;
    } else {
      // Rad pred loďou, striedavo vľavo a vpravo.
      const place = Math.ceil(i / 2) * (i % 2 ? -1 : 1) * 3.4;
      const goal = { x: f.x + place, y: Math.min(FIELD.y - 3, f.y + 6 - Math.abs(place) * 0.3) };
      a.x += (goal.x - a.x) * Math.min(1, dt * 3);
      a.y += (goal.y - a.y) * Math.min(1, dt * 3);
    }
    const goal = a.reload <= 0 && closest(f, a.x, a.y, 40);
    if (goal) {
      const every = id === 'convoy' ? 0.3 : 0.4;
      const power = id === 'convoy' ? convoy.power(tier) / 3 : mother.power;
      a.reload = every;
      const angle = Math.atan2(goal.x - a.x, goal.y - a.y);
      shoot(f, 'module', a.x, a.y, angle, 30, gunPower(f, 'front') * power * every);
    }
    if (a.left <= 0) f.events.push({ type: 'boom', x: a.x, y: a.y, size: 0.7, tone: 'plasma' });
  });
  f.allies = f.allies.filter((a) => a.left > 0);
}

function bomb(f: Flight) {
  if (f.bombs <= 0) return;
  f.bombs--;
  f.safe = Math.max(f.safe, 1.2);
  f.bullets = [];
  f.beams = [];
  f.events.push({ type: 'bomb' });
  const reserve = f.ship.boons.silent ? BOON.silent.power(f.ship.boons.silent) : 0;
  const power = gunPower(f, 'front') * 7 * (1 + (has(f, 'bigBomb') ? PERK.bigBomb : 0) + reserve);
  for (const e of [...f.enemies]) if (inside(e.x, e.y, 2)) wound(f, e, power, false);
  for (const t of f.ground) hitTarget(f, t, power);
  // Aj strely, ktoré práve vypustili zničené míny.
  f.bullets = [];
}

/** Poškodenie zbrane za sekundu so všetkými stálymi bonusmi. */
function gunPower(f: Flight, slot: Slot): number {
  const item = f.ship.gear[slot];
  const gun = item && spec(item.base).gun;
  if (!gun) return 0;
  const { stats } = f.ship;
  const source = slot === 'front' ? stats.front : slot === 'rear' ? stats.rear : stats.module;
  const charged =
    (rule(f) === 'bare' ? 2 : 1) * (f.fury > 0 ? 1 + BOON.bare.boost : 1) * f.rules.power;
  return gun.dps * itemScale(item) * (1 + stats.damage + source) * charged;
}

/** Zbrane, ktoré si cieľ hľadajú samy, a kam dosiahnu. Mimo dosahu mlčia, aby nemíňali energiu naprázdno. */
const REACH: Partial<Record<BaseId, number>> = { arc: 18, turret: 23, guard: 40 };
/** Na bossa dosiahne blesk aj od spodného okraja, kam sa pred ním uhýba. */
const ARC_BOSS = 27;

function fire(f: Flight, dt: number) {
  f.firing += dt;
  const heated = has(f, 'heated') && f.firing > PERK.heatedAfter ? PERK.heated : 0;
  const rate = 1 + f.ship.stats.rate + heated;
  const main = f.ship.gear.front;
  const mainGun = main && spec(main.base).gun;
  const reserve = mainGun ? mainGun.draw * mainGun.every * drawScale(main) : 0;
  for (const slot of ['front', 'rear', 'left', 'right'] as const) {
    const item = f.ship.gear[slot];
    const gun = item && spec(item.base).gun;
    if (!gun) continue;
    // Sada zrýchli moduly bez toho, aby brali viac energie.
    const quick = has(f, 'salvo') && (slot === 'left' || slot === 'right') ? 1 + PERK.salvo : 1;
    f.cooldowns[slot] = (f.cooldowns[slot] ?? 0) - dt * rate * quick;
    const cost = (gun.draw * gun.every * drawScale(item)) / quick;
    if (f.cooldowns[slot]! > 0) continue;
    const reach = REACH[item.base];
    const from = slot === 'left' || slot === 'right' ? modulePlace(f, slot, item.base) : f;
    const idle = reach && !closest(f, from.x, from.y, reach);
    if (idle && !(item.base === 'arc' && (below(f) || closest(f, f.x, f.y, ARC_BOSS, [], true)))) {
      f.cooldowns[slot] = 0;
      continue;
    }
    // Predná zbraň má prednosť, inak by jej lacné moduly energiu vždy vybrali.
    if (f.energy < cost + (slot === 'front' ? 0 : reserve)) {
      f.cooldowns[slot] = 0;
      continue;
    }
    f.cooldowns[slot]! += gun.every;
    const full = f.energy > f.ship.energy * PERK.overchargeAbove;
    f.energy -= cost;
    const extra = has(f, 'overcharge') && full ? 1 + PERK.overcharge : 1;
    const damage = gunPower(f, slot) * gun.every * extra;
    volley(f, slot, item, damage, f.x, f.y);
    if (slot === 'front') {
      f.volleys++;
      // Dvojča letí šikmo za loďou a opakuje len prednú zbraň.
      if (has(f, 'twin'))
        volley(f, slot, item, damage * PERK.twin, f.x - twinSide(f) * 3.4, f.y - 1.5);
    }
  }
}
/** Dvojča ostáva na tej strane, kde je viac miesta. */
export const twinSide = (f: Pick<Flight, 'x'>) => (f.x < 0 ? -1 : 1);

function shoot(
  f: Flight,
  source: Source,
  x: number,
  y: number,
  angle: number,
  speed: number,
  damage: number,
  extra: Partial<Shot> = {},
) {
  f.shots.push({
    kind: 'bolt',
    x,
    y,
    damage,
    source,
    vx: Math.sin(angle) * speed,
    vy: Math.cos(angle) * speed,
    age: 0,
    life: 2,
    pierce: 0,
    splash: 0,
    homing: false,
    axis: x,
    hit: [],
    dead: false,
    ...extra,
  });
}

/** Kde práve je bočný modul; používa to aj obraz. */
export function modulePlace(
  f: Pick<Flight, 'x' | 'y' | 'time'>,
  slot: 'left' | 'right',
  base: BaseId,
) {
  const side = slot === 'left' ? -1 : 1;
  if (base === 'guard') {
    const a = f.time * 3 + (side > 0 ? Math.PI : 0);
    return { x: f.x + Math.sin(a) * 2.8, y: f.y + Math.cos(a) * 2.8 };
  }
  return { x: f.x + side * 2.3, y: f.y - 0.6 + Math.sin(f.time * 2 + side) * 0.15 };
}

function volley(f: Flight, slot: Slot, item: Item, damage: number, x: number, y: number) {
  const more = Math.floor(Math.min(item.power, BEYOND.from) / 3);
  const { base } = item;
  const source: Source = slot === 'front' ? 'front' : slot === 'rear' ? 'rear' : 'module';
  f.events.push({ type: 'shoot', source, base });
  const pierce =
    source === 'front' && has(f, 'piercing') && f.volleys % PERK.piercingEvery === 0 ? 2 : 0;
  switch (base) {
    case 'pulse': {
      const count = 2 + more;
      for (let i = 0; i < count; i++)
        shoot(f, source, x + (i - (count - 1) / 2) * 0.62, y + 1, 0, 34, damage / count, {
          pierce,
        });
      break;
    }
    case 'fan': {
      const count = 3 + more;
      for (let i = 0; i < count; i++)
        shoot(f, source, x, y + 1, (i - (count - 1) / 2) * 0.13, 28, damage / count, { pierce });
      break;
    }
    case 'lance':
      shoot(f, source, x, y + 1.5, 0, 48, damage * (pierce ? PERK.piercingLance : 1), {
        kind: 'lance',
        pierce: 99,
      });
      break;
    case 'plasma':
      shoot(f, source, x, y + 1, 0, 19, damage, {
        kind: 'plasma',
        splash: 2.4 + more * 0.4,
        pierce,
      });
      break;
    case 'arc':
      zap(f, x, y, damage, 2 + more + pierce, REACH.arc!, ARC_BOSS);
      {
        // Blesk nemá strelu, ktorá by cez cieľ na zemi preletela, preto doň udrie zvlášť.
        const t = below(f);
        if (t) {
          f.events.push({
            type: 'arc',
            points: [
              [x, y + 1],
              [t.x, t.y],
            ],
          });
          hitTarget(f, t, damage);
        }
      }
      break;
    case 'flank':
      for (const side of [-1, 1])
        for (const tilt of [0.1, 0.8]) shoot(f, source, x + side, y, side * tilt, 26, damage / 4);
      break;
    case 'tail':
      if (chased(f))
        for (const tilt of [-0.25, 0, 0.25])
          shoot(f, source, x, y - 1, Math.PI + tilt, 26, damage / 3);
      else
        for (const side of [-1, 1])
          shoot(f, source, x + side * 0.9, y + 0.5, 0, 26, (damage * TAIL_AHEAD) / 2);
      break;
    case 'seeker':
      for (let i = 0; i < 2 + more; i++) {
        const side = i % 2 ? 1 : -1;
        shoot(f, source, x + side, y, side * (0.7 + i * 0.2), 17, damage / (2 + more), {
          kind: 'rocket',
          homing: true,
          life: 3,
        });
      }
      break;
    case 'wave':
      for (const side of [-1, 1])
        shoot(f, source, x, y, 0, 20, damage / 2, { kind: 'wave', axis: side, life: 3, pierce: 1 });
      break;
    case 'drone':
    case 'turret':
    case 'pod': {
      const from = modulePlace(f, slot as 'left' | 'right', base);
      if (base === 'drone') shoot(f, source, from.x, from.y + 0.6, 0, 30, damage);
      else if (base === 'turret') {
        const goal = closest(f, from.x, from.y, 23);
        if (goal)
          shoot(
            f,
            source,
            from.x,
            from.y,
            Math.atan2(goal.x - from.x, goal.y - from.y),
            28,
            damage,
          );
      } else
        for (let i = -1; i <= 1; i++)
          shoot(f, source, from.x, from.y, i * 0.35, 18, damage / 3, {
            kind: 'rocket',
            homing: true,
            splash: 1.8,
          });
      break;
    }
    case 'guard': {
      const at = modulePlace(f, slot as 'left' | 'right', base);
      for (const e of f.enemies)
        if (near(at.x, at.y, e.x, e.y, e.radius + 0.9)) damageEnemy(f, e, damage, source);
      break;
    }
  }
}

/** Diel poškodenia Chvostovky, keď za loďou nikto nie je a strieľa dopredu; inak by na bossa nedala nič. */
const TAIL_AHEAD = 0.8;
/** Je za loďou niekto, koho Chvostovka trafí? */
const chased = (f: Flight) =>
  f.enemies.some(
    (e) =>
      !e.dead &&
      !e.guarded &&
      !e.hidden &&
      e.y < f.y - 1 &&
      inside(e.x, e.y, 0.5) &&
      Math.abs(e.x - f.x) < e.radius + 1 + (f.y - e.y) * 0.3,
  );

/** Najbližší cieľ na zemi pred loďou v dosahu blesku. */
function below(f: Flight): Target | null {
  let best: Target | null = null;
  for (const t of f.ground)
    if (!t.dead && t.y > f.y && Math.abs(t.x - f.x) < 6 && inside(t.x, t.y))
      if (near(t.x, t.y, f.x, f.y, REACH.arc!) && (!best || t.y < best.y)) best = t;
  return best;
}

function moveGround(f: Flight, dt: number) {
  f.road += dt;
  f.jam = Math.max(0, f.jam - dt);
  for (const t of f.ground) {
    t.y = (t.at - f.road) * GROUND;
    // Po lodi, ktorá ho už minula, delo nestrieľa: rana odzadu by sa nedala čakať.
    if (t.kind !== 'gun' || t.dead || f.jam > 0 || f.state !== 'flying') continue;
    if (!inside(t.x, t.y) || t.y < f.y + 2) continue;
    t.reload -= dt * (1 + f.difficulty * 0.06);
    if (t.reload > 0) continue;
    t.reload += GUN.every;
    spit(f, t.x, t.y, Math.atan2(f.x - t.x, f.y - t.y), 9, { kind: 'lump', radius: 0.45 });
  }
  for (const fence of f.fences) {
    fence.y = (fence.at - f.road) * GROUND;
    if (!fence.on || fence.hit || Math.abs(fence.y - f.y) > 0.6) continue;
    if (Math.abs(fence.x - f.x) < FENCE.half) continue;
    fence.hit = true;
    hurt(f, bulletPower(f) * 2.2, false);
  }
}

function hitTarget(f: Flight, t: Target, amount: number) {
  if (t.dead || !inside(t.x, t.y) || f.state !== 'flying') return;
  t.hp -= amount;
  f.events.push({ type: 'hit', x: t.x, y: t.y, crit: false });
  if (t.hp > 0) return;
  t.dead = true;
  f.razed++;
  f.events.push({ type: 'raze', id: t.id, kind: t.kind });
  const pay =
    growth(f.threat) *
    (f.replay ? 0.5 : 1) *
    (rule(f) === 'plunder' ? 3 : 1) *
    (1 + (f.ship.boons.plunder ? BOON.plunder.credits(f.ship.boons.plunder) : 0));
  switch (t.kind) {
    case 'tank':
      drop(f, 'credits', t, 6 * pay);
      for (const e of [...f.enemies])
        if (!e.parent && !ENEMIES[e.kind].phases && near(t.x, t.y, e.x, e.y, TANK + e.radius))
          wound(f, e, e.max * 0.5, false);
      for (const other of f.ground)
        if (near(t.x, t.y, other.x, other.y, TANK)) hitTarget(f, other, other.max * 0.6);
      break;
    case 'depot':
      for (let i = 0; i < 3; i++) drop(f, 'credits', t, 9 * pay * between(f.rng, 0.8, 1.2));
      if (next(f.rng) < BOON.plunder.find(f.ship.boons.plunder) * (1 + f.ship.stats.loot)) {
        const luck = f.difficulty * 0.25 + f.ship.stats.loot;
        drop(f, 'item', t, 0, makeItem(f.rng, f.threat, rollRarity(f.rng, luck, 0)));
      }
      break;
    case 'mast':
      f.jam = JAM;
      f.events.push({ type: 'jam' });
      break;
    case 'plant': {
      drop(f, 'credits', t, 12 * pay);
      const fence = f.fences.find((one) => one.owner === t.id);
      if (!fence) break;
      fence.on = false;
      f.events.push({ type: 'unplug', x: fence.x, y: fence.y });
      break;
    }
    case 'gun':
      drop(f, 'credits', t, 12 * pay);
      break;
    case 'hatch':
      drop(f, 'credits', t, 40 * pay);
      f.found = SECRETS.find((m) => m.secret!.host === f.mission.id)!.id;
      f.events.push({ type: 'secret', id: f.found });
  }
}

function closest(
  f: Flight,
  x: number,
  y: number,
  range: number,
  skip: number[] = [],
  bossOnly = false,
): Enemy | null {
  let best: Enemy | null = null;
  let distance = range * range;
  for (const e of f.enemies) {
    if (e.dead || e.guarded || e.hidden || skip.includes(e.id) || !inside(e.x, e.y, 0.5)) continue;
    if (bossOnly && !e.parent && !ENEMIES[e.kind].phases) continue;
    const d = (e.x - x) ** 2 + (e.y - y) ** 2;
    if (d < distance) {
      best = e;
      distance = d;
    }
  }
  return best;
}

/** Blesk preskakuje z najbližšieho nepriateľa na ďalších, každý ďalší dostane menej. */
function zap(
  f: Flight,
  x: number,
  y: number,
  damage: number,
  targets: number,
  range: number,
  far = range + 4,
) {
  const points: [number, number][] = [[x, y + 1]];
  const hit: number[] = [];
  let from = { x, y };
  let power = damage;
  for (let i = 0; i < targets; i++) {
    // Prvý úder patrí bossovi, inak by ho stíhačky, ktoré vypúšťa, donekonečna kryli.
    const goal =
      (i ? null : closest(f, x, y, far, [], true)) ??
      closest(f, from.x, from.y, i ? 7 : range, hit);
    if (!goal) break;
    hit.push(goal.id);
    points.push([goal.x, goal.y]);
    from = goal;
    damageEnemy(f, goal, power, 'front');
    power *= 0.75;
  }
  if (points.length > 1) f.events.push({ type: 'arc', points });
}

/** Zásah zbraňou: tu sa pripočíta všetko, čo závisí od okamihu a cieľa. */
function damageEnemy(f: Flight, e: Enemy, base: number, source: Source) {
  if (e.guarded) return;
  const { stats } = f.ship;
  let more = 0;
  if (has(f, 'opener') && e.hp >= e.max) more += PERK.opener;
  if (has(f, 'finisher') && e.hp < e.max * PERK.finisherBelow) more += PERK.finisher;
  if (has(f, 'rage') && f.hull < f.ship.hull * PERK.rageBelow) more += PERK.rage;
  if (has(f, 'streak')) more += f.streak * PERK.streak;
  if (ENEMIES[e.kind].phases || e.parent) more += stats.boss;
  let amount = base * (1 + more);
  const crit = next(f.rng) < stats.crit;
  if (crit) amount *= 1 + stats.critDamage;
  if (source !== 'module' && ready(f, 'warlord', PERK.warlordEvery)) amount *= PERK.warlord;
  if (has(f, 'frost')) e.slow = 1;
  if (crit && has(f, 'shrapnel'))
    for (const other of f.enemies)
      if (other !== e && near(other.x, other.y, e.x, e.y, 3 + other.radius))
        wound(f, other, amount * PERK.shrapnel, false);
  wound(f, e, amount, crit);
}

/**
 * Boss sa po čase prehreje a zásahy do neho aj do jeho častí sú stále silnejšie. Pomoc po prehrách sa viaže na zánik lode,
 * preto by slabo vyzbrojený pilot, ktorý vie uhýbať, inak bojoval donekonečna.
 */
export const WORN = { after: 120, double: 20 } as const;

function wound(f: Flight, e: Enemy, amount: number, crit: boolean) {
  if (e.dead || e.guarded || e.hidden) return;
  if (ENEMIES[e.kind].phases || e.parent)
    amount *= 2 ** (Math.max(0, e.age - WORN.after) / WORN.double);
  e.hp -= amount;
  // Pod súvislou paľbou bliká, nesvieti nepretržite.
  if (e.flash <= -0.08) e.flash = 0.05;
  f.events.push({ type: 'hit', x: e.x, y: e.y, crit });
  if (e.hp > 0) return;
  const victim = fallen(f, e);
  if (victim) kill(f, victim);
}

/** `joined`: stroj nevybuchol, len prešiel na stranu hráča; odmena je rovnaká. */
function kill(f: Flight, e: Enemy, joined = false) {
  e.dead = true;
  const info = ENEMIES[e.kind];
  const { stats } = f.ship;
  const boss = info.phases !== undefined;
  const elite = e.traits.length > 0;
  const worth = elite ? 3 : 1;
  if (!boss && !e.parent && !e.bred) f.kills++;
  if (!e.bred && !joined) charge(f, RELIC.kill);
  if (!joined)
    f.events.push({
      type: 'boom',
      x: e.x,
      y: e.y,
      size: boss ? info.radius * 2.4 : has(f, 'chain') ? PERK.chainRadius : info.radius * 1.3,
      tone: boss ? 'boss' : 'enemy',
    });

  // Slabší nepriatelia pilota veľa nenaučia, na úroveň 100 treba ísť ďalej.
  const ahead = Math.max(0, f.level - f.threat - 9);
  const lesson = e.bred ? 0 : Math.max(0.1, 1 - ahead * 0.12);
  const xp = info.xp * worth * xpGrowth(f.threat) * (1 + stats.xp) * lesson;
  f.xp += xp;
  const pilot = { level: f.level, xp: f.levelXp };
  if (gainXp(pilot, xp)) {
    heal(f, f.ship.hull * 0.3);
    f.events.push({ type: 'level', level: pilot.level });
  }
  f.level = pilot.level;
  f.levelXp = pilot.xp;

  const pay = worth * growth(f.threat) * (f.replay ? 0.5 : 1);
  if (!e.bred) drop(f, 'credits', e, info.credits * pay * between(f.rng, 0.8, 1.2));
  const chance = e.bred ? 0 : (boss || elite ? 1 : info.xp * 0.0022) * (1 + stats.loot);
  const luck = f.difficulty * 0.25 + stats.loot;
  for (let left = boss && !info.minor ? 2 + chance : chance; left > 0; left--)
    if (next(f.rng) < left) {
      const level = Math.max(1, Math.min(100, f.threat + Math.round(between(f.rng, -1, 3))));
      drop(
        f,
        'item',
        e,
        0,
        makeItem(
          f.rng,
          level,
          rollRarity(f.rng, luck, boss && !info.minor ? 2 : boss || elite ? 1 : 0),
        ),
      );
    }
  if (!boss && info.xp >= 5) {
    const roll = next(f.rng);
    if (roll < 0.05) drop(f, 'repair', e, 0.18);
    else if (roll < 0.1) drop(f, 'energy', e, 0.6);
    else if (roll < 0.115) drop(f, 'bomb', e, 1);
  }

  f.streak = Math.min(PERK.streakMax, f.streak + 1);
  f.streakLeft = PERK.streakTime;
  if (has(f, 'salvage')) heal(f, f.ship.hull * PERK.salvage);
  if (has(f, 'leech')) heal(f, f.ship.hull * PERK.leech);
  if (has(f, 'siphon')) f.energy = Math.min(f.ship.energy, f.energy + PERK.siphon);
  if (has(f, 'fork') && !boss)
    for (const side of [-1, 1])
      shoot(f, 'module', e.x, e.y, side * 0.8, 18, gunPower(f, 'front') * 0.12, {
        kind: 'spark',
        homing: true,
        life: 1.5,
      });

  if (joined) return;
  if (has(f, 'reload') && !e.bred && ++f.charge >= PERK.reloadKills) {
    f.charge = 0;
    refill(f);
    f.events.push({ type: 'reload' });
  }
  if (has(f, 'chain') && !boss)
    for (const other of [...f.enemies])
      if (!other.dead && near(other.x, other.y, e.x, e.y, PERK.chainRadius + other.radius))
        wound(f, other, gunPower(f, 'front') * PERK.chain, false);

  if (e.kind === 'mine' || e.traits.includes('volatile'))
    ring(f, e.x, e.y, e.kind === 'mine' ? 8 : 12, 6, next(f.rng));
  if (e.kind === 'rock' && info.radius === e.radius)
    for (const side of [-1, 1]) {
      const piece = add(f, 'rock', e.x + side, e.y, 'down', false);
      piece.bred = true;
      piece.radius = 0.8;
      piece.hp = piece.max = piece.max * 0.3;
      piece.spin = side * 2.5;
    }
  if (boss) {
    // Čo práve letí s bossom, padá s ním.
    for (const other of f.enemies)
      if (!other.dead) {
        other.dead = true;
        f.events.push({ type: 'boom', x: other.x, y: other.y, size: 1.5, tone: 'enemy' });
      }
    f.bullets = [];
    f.beams = [];
  }
}

function drop(
  f: Flight,
  kind: PickupKind,
  at: { x: number; y: number },
  value: number,
  item?: Item,
) {
  const pickup: Pickup = {
    kind,
    value,
    age: 0,
    dead: false,
    x: at.x + between(f.rng, -0.5, 0.5),
    y: at.y,
    vx: between(f.rng, -2.5, 2.5),
    vy: between(f.rng, 0, 4),
  };
  if (item) pickup.item = item;
  f.pickups.push(pickup);
}

// ---------------------------------------------------------------- nepriatelia

export function add(
  f: Flight,
  kind: EnemyKind,
  x: number,
  y: number,
  path: PathId,
  elite: boolean,
): Enemy {
  const info = ENEMIES[kind];
  const traits: Trait[] = [];
  while (elite && traits.length < (f.difficulty >= 2 ? 2 : 1)) {
    const one = pick(f.rng, TRAITS);
    if (!traits.includes(one)) traits.push(one);
  }
  const max =
    info.hp *
    enemyHp(f.threat) *
    f.rules.foeHp *
    (info.phases || path === 'part' ? f.rules.bossHp : 1) *
    (elite ? 2.6 : 1) *
    (traits.includes('tough') ? 1.7 : 1);
  const e: Enemy = {
    id: f.nextId++,
    kind,
    x,
    y,
    ox: x,
    oy: y,
    hp: max,
    max,
    radius: info.radius,
    age: 0,
    path,
    traits,
    timers: attacksOf(info, 0, f.difficulty).map((a) => a.every * between(f.rng, 0.5, 1)),
    spin: 0,
    flash: 0,
    slow: 0,
    parent: 0,
    phase: 0,
    dead: false,
    guarded: false,
    bred: false,
    touch: 0,
    dive: 0,
    goal: 0,
    fuse: Infinity,
    mode: 0,
    clock: 0,
    memo: [],
    links: [],
    up: 0,
    hidden: false,
    quiet: false,
  };
  f.enemies.push(e);
  return e;
}

function spawn(f: Flight) {
  while (f.spawns[0] && f.spawns[0].at <= f.time) {
    const s = f.spawns.shift()!;
    // Na vyšších obťažnostiach sa silnejší kus objaví aj mimo plánu.
    const lucky =
      ENEMIES[s.kind].xp >= 5 &&
      s.kind !== 'rock' &&
      s.kind !== 'mine' &&
      next(f.rng) < 0.02 + f.difficulty * 0.03;
    add(f, s.kind, s.x, FIELD.y + 2, s.path, s.elite || lucky);
  }
  // Boss počká, kým je pole prázdne, najviac však desať sekúnd.
  if (!f.boss && f.time >= f.bossAt && (f.enemies.length === 0 || f.time > f.bossAt + 10)) {
    const boss = add(f, f.mission.boss!, 0, FIELD.y + 6, 'boss', false);
    f.boss = boss.id;
    f.events.push({ type: 'boss' });
    for (const part of ENEMIES[boss.kind].parts ?? []) {
      const e = add(f, part.kind, part.x, boss.y + part.y, 'part', false);
      e.ox = part.x;
      e.oy = part.y;
      e.parent = boss.id;
      if (ENEMIES[boss.kind].move === 'orbit') e.spin = part.x;
    }
  }
}

function attacksOf(info: EnemySpec, phase: number, difficulty: number): Attack[] {
  if (!info.phases) return info.attacks ?? [];
  const more = difficulty > phase ? info.harder?.[phase] : undefined;
  return more ? [...info.phases[phase]!, more] : info.phases[phase]!;
}

const HOVER = 11;
const FLANK = 6;
function moveEnemies(f: Flight, dt: number) {
  f.rays = [];
  f.wall = f.pull = f.magnet = null;
  for (const e of f.enemies) {
    if (e.dead) continue;
    const info = ENEMIES[e.kind];
    e.flash = Math.max(-0.1, e.flash - dt);
    e.slow = Math.max(0, e.slow - dt);
    e.touch = Math.max(0, e.touch - dt);
    const own =
      dt *
      (e.slow > 0 ? 1 - PERK.frost : 1) *
      (e.traits.includes('fast') ? 1.4 : 1) *
      f.rules.foeSpeed;
    if (info.phases && e.age < WORN.after && e.age + own >= WORN.after)
      f.events.push({ type: 'worn' });
    e.age += own;
    travel(f, e, info.speed, own, dt);
    if (e.kind === 'mine') arm(f, e, own);
    if (e.dead) continue;
    if (info.phases) {
      if (info.move !== 'script')
        e.guarded = !info.open && f.enemies.some((p) => p.parent === e.id && !p.dead);
      const phase = Math.min(2, Math.floor((1 - health(f, e)) * 3));
      if (phase > e.phase) {
        e.phase = phase;
        e.timers = attacksOf(info, phase, f.difficulty).map((a) => a.every + 0.8);
        f.bullets = [];
        f.events.push({ type: 'phase' });
      }
    }
    const attacks = attacksOf(info, e.phase, f.difficulty);
    const settled =
      info.phases || e.parent
        ? f.enemies.some((b) => b.path === 'boss' && b.age > 2.6)
        : e.y > -FIELD.y * 0.45;
    // Anténa riadi obyčajné stroje; boss mieri sám.
    const mute = f.jam > 0 && !info.phases && !e.parent;
    const silent = mute || e.quiet || e.hidden;
    if (settled && !silent && e.dive <= 0 && inside(e.x, e.y) && f.state === 'flying')
      attacks.forEach((attack, i) => {
        const fury =
          (1 + f.difficulty * 0.12) * (e.traits.includes('furious') ? 1.6 : 1) * f.rules.foeFire;
        e.timers[i] = (e.timers[i] ?? attack.every) - own * fury;
        if (e.timers[i]! <= 0) {
          e.timers[i]! += attack.every;
          strike(f, e, attack);
        }
      });
    const swarm = e.kind === 'cell';
    if (e.hidden || (swarm && f.scorch > 0)) continue;
    if (f.state === 'flying' && !e.touch && near(e.x, e.y, f.x, f.y, e.radius + 0.7)) {
      e.touch = 0.7;
      if (swarm) f.scorch = SCORCH.every;
      hurt(f, 13 * info.ram * foeDamage(f) * (has(f, 'bumper') ? 1 - PERK.bumper : 1), false);
      wound(f, e, gunPower(f, 'front') * 0.8, false);
    }
  }
}

function arm(f: Flight, e: Enemy, dt: number) {
  if (f.state !== 'flying') return;
  if (e.fuse === Infinity && near(e.x, e.y, f.x, f.y, MINE.near)) e.fuse = mineWarn(f.difficulty);
  e.fuse -= dt;
  if (e.fuse > 0) return;
  e.dead = true;
  f.events.push({ type: 'blast', x: e.x, y: e.y });
  if (near(e.x, e.y, f.x, f.y, BLAST + 0.3)) hurt(f, bulletPower(f) * 1.8, true);
  for (const other of [...f.enemies]) {
    if (other.dead || !near(e.x, e.y, other.x, other.y, BLAST + other.radius)) continue;
    if (other.kind === 'mine') other.fuse = Math.min(other.fuse, MINE.chain);
    else if (!other.parent && !ENEMIES[other.kind].phases) wound(f, other, other.max * 0.5, false);
  }
}

function travel(f: Flight, e: Enemy, speed: number, dt: number, real: number) {
  const t = e.age;
  switch (e.path) {
    case 'down':
      e.y -= speed * dt;
      e.x += e.spin * dt;
      // Osa sa stáča za hráčom, kým je nad ním.
      if (e.kind === 'wasp' && e.y > f.y) e.x += Math.max(-6, Math.min(6, (f.x - e.x) * 1.5)) * dt;
      break;
    case 'sine':
      e.y -= speed * 0.8 * dt;
      e.x = e.ox + Math.sin(t * 2.2) * 4 * WIDE * Math.sign(-e.ox || 1);
      break;
    case 'loopLeft':
    case 'loopRight': {
      const side = e.path === 'loopLeft' ? -1 : 1;
      const a = t * 0.85;
      e.x = side * (FIELD.x + 1 - (FIELD.x - 1) * Math.sin(a) + Math.max(0, a - 1.6) * 3);
      e.y = FIELD.y - 1 - (FIELD.y + 3) * Math.sin(a * 0.75) + Math.max(0, a - 2) * 12;
      if (a > 3.8) e.dead = true;
      break;
    }
    case 'hover': {
      const depth = FIELD.y - 3.5 - (e.id % 3) * 1.6;
      if (t > HOVER) e.y -= (speed + 3) * dt;
      else {
        e.y += (depth - e.y) * Math.min(1, dt * 1.6);
        e.x = e.ox + Math.sin(t * 0.9 + (e.id % 2) * Math.PI) * 2.2;
      }
      break;
    }
    case 'dash': {
      if (t > HOVER) {
        e.y -= (speed + 3) * dt;
        break;
      }
      e.y += (FIELD.y - 3.5 - (e.id % 3) * 2 - e.y) * Math.min(1, dt * 1.6);
      // Nové miesto závisí len od čísla stroja a poradia skoku, aby bol let opakovateľný.
      const jump = Math.floor(t / 2.2);
      const goal = jump ? Math.sin(e.id * 7.3 + jump * 2.4) * (FIELD.x - 4) : e.ox;
      e.x += Math.max(-26 * dt, Math.min(26 * dt, (goal - e.x) * Math.min(1, dt * 5)));
      break;
    }
    case 'flank': {
      const side = Math.sign(e.ox) || 1;
      e.y = 9 - (e.id % 4) * 3 + Math.sin(t * 1.4 + e.id) * 0.9;
      if (t < FLANK) e.x = side * (FIELD.x - 2.5 + 5 * Math.exp(-t * 2));
      else e.x -= side * (speed + 9) * dt;
      if (t > FLANK && Math.abs(e.x) > FIELD.x + 2) e.dead = true;
      break;
    }
    case 'cross': {
      const side = e.id % 2 ? 1 : -1;
      e.y = FIELD.y - 3 - (e.id % 3) * 2;
      e.x = side * (FIELD.x + 2 - speed * t);
      if (t * speed > FIELD.x * 2 + 4) e.dead = true;
      break;
    }
    case 'boss':
      if (ENEMIES[e.kind].move === 'script') {
        drive(f, e, dt, real);
        return;
      }
      if (ENEMIES[e.kind].move === 'dive' && t > 2) {
        dive(f, e, dt);
        break;
      }
      if (ENEMIES[e.kind].move === 'snake') {
        const s = Math.max(0, t - 2);
        e.x = Math.sin(s * 0.55) * (FIELD.x - 5);
        e.y += (FIELD.y - 6.5 + Math.sin(s * 0.9) * 3.5 - e.y) * Math.min(1, dt * 1.6);
        break;
      }
      e.y += (FIELD.y - 5 - e.y) * Math.min(1, dt * 1.1);
      e.x = t > 3 ? Math.sin((t - 3) * 0.45) * 6 * WIDE : 0;
      break;
    case 'part': {
      const boss = f.enemies.find((b) => b.id === e.parent);
      const move = boss && ENEMIES[boss.kind].move;
      if (move === 'script') return;
      if (move === 'snake') follow(f, e, boss!, dt);
      else if (move === 'orbit') {
        e.spin += dt * 0.7 * (1 + boss!.phase * 0.35);
        e.x = boss!.x + Math.cos(e.spin) * e.oy;
        e.y = boss!.y + Math.sin(e.spin) * e.oy;
      } else if (boss) {
        e.x = boss.x + e.ox;
        e.y = boss.y + e.oy;
      }
      break;
    }
  }
  if (e.y < -FIELD.y - OUT) e.dead = true;
}

/** Vyhliadne si hráča, rozsvieti dráhu a prefrčí ňou cez celé pole. */
function dive(f: Flight, e: Enemy, dt: number) {
  if (!e.dive) e.dive = -2;
  const waiting = e.dive < 0;
  e.dive += dt;
  if (e.dive < 0) {
    e.x += (Math.sin(e.age * 0.7) * 9 - e.x) * Math.min(1, dt * 2);
    e.y += (FIELD.y - 5 - e.y) * Math.min(1, dt * 1.8);
    return;
  }
  if (waiting) {
    e.goal = Math.max(-FIELD.x + 3, Math.min(FIELD.x - 3, f.x));
    e.dive = Math.max(e.dive, 1e-6);
    f.events.push({ type: 'beam' });
  }
  if (e.dive < DIVE.warn) {
    e.x += (e.goal - e.x) * Math.min(1, dt * 6);
    return;
  }
  e.y -= DIVE.speed * dt;
  e.spin += dt;
  // Od druhej fázy rozhadzuje strely do strán, takže nestačí uhnúť len o kúsok.
  if (e.phase && e.spin > DIVE.spray) {
    e.spin = 0;
    for (const side of [-1, 1]) spit(f, e.x, e.y, side * Math.PI * 0.5, 5.5, { kind: 'blade' });
  }
  if (e.y < -FIELD.y - 3) {
    e.y = FIELD.y + 6;
    e.dive = -DIVE.rest[e.phase]!;
  }
}

const LINK = 3.5;
/** Vagón drží odstup od toho pred sebou; keď ten vybuchne, dotiahne sa. */
function follow(f: Flight, e: Enemy, boss: Enemy, dt: number) {
  const ahead = f.enemies.filter((b) => b.parent === boss.id && b.id < e.id && !b.dead);
  const front = ahead[ahead.length - 1] ?? boss;
  const far = Math.hypot(front.x - e.x, front.y - e.y);
  const gap = LINK + (front === boss ? 0.6 : 0);
  if (far <= gap) return;
  const pull = Math.min(far - gap, 24 * dt) / far;
  e.x += (front.x - e.x) * pull;
  e.y += (front.y - e.y) * pull;
}

export const bulletPower = (f: Flight) => 12 * foeDamage(f);

export function spit(
  f: Flight,
  x: number,
  y: number,
  angle: number,
  speed: number,
  extra: Partial<Bullet> = {},
) {
  const v =
    speed * (1 + f.difficulty * 0.08) * (has(f, 'calm') ? 1 - PERK.calm : 1) * f.rules.foeShots;
  f.bullets.push({
    kind: 'ball',
    age: 0,
    fuse: Infinity,
    split: 0,
    x,
    y,
    radius: 0.32,
    vx: Math.sin(angle) * v,
    vy: Math.cos(angle) * v,
    damage: bulletPower(f),
    grazed: false,
    dead: false,
    ...extra,
  });
}
/** Granát letí aspoň `LOB` sekúnd, aby sa z kruhu dalo ujsť aj zblízka. */
const LOB = 1.25;
function lob(f: Flight, x: number, y: number, tx: number, ty: number, speed: number) {
  const gx = Math.max(-FIELD.x + 1, Math.min(FIELD.x - 1, tx));
  const gy = Math.max(-FIELD.y + 1, Math.min(FIELD.y - 2, ty));
  const fuse = Math.max(LOB, Math.hypot(gx - x, gy - y) / speed);
  spit(f, x, y, 0, 0, {
    kind: 'shell',
    radius: 0.5,
    fuse,
    vx: (gx - x) / fuse,
    vy: (gy - y) / fuse,
    damage: bulletPower(f) * 1.8,
  });
}
function ring(f: Flight, x: number, y: number, count: number, speed: number, turn: number) {
  for (let i = 0; i < count; i++) spit(f, x, y, ((i + turn) / count) * Math.PI * 2, speed);
}

function strike(f: Flight, e: Enemy, attack: Attack) {
  const { count = 1, speed = 8 } = attack;
  const aim = Math.atan2(f.x - e.x, f.y - e.y);
  const y = e.y - e.radius * 0.6;
  switch (attack.fire) {
    case 'aimed':
      spit(f, e.x, y, aim, speed, { kind: 'needle', radius: 0.28 });
      break;
    case 'fan':
      for (let i = 0; i < count; i++) spit(f, e.x, y, aim + (i - (count - 1) / 2) * 0.22, speed);
      break;
    case 'burst':
      for (let i = 0; i < count; i++)
        spit(f, e.x, y, aim + (i % 2 ? 0.05 : -0.05), speed - i * 0.9, {
          kind: 'needle',
          radius: 0.28,
        });
      break;
    case 'ring':
      ring(f, e.x, e.y, count, speed, next(f.rng));
      break;
    case 'spiral':
      e.spin += 0.31;
      for (let i = 0; i < count; i++) spit(f, e.x, e.y, e.spin + (i / count) * Math.PI * 2, speed);
      break;
    case 'cross':
      e.spin -= 0.17;
      for (let i = 0; i < count; i++)
        spit(f, e.x, e.y, e.spin + (i / count) * Math.PI * 2, speed, { kind: 'blade' });
      break;
    case 'drop':
      lob(f, e.x, y, e.x, between(f.rng, -FIELD.y + 2, 3), speed);
      break;
    case 'lob':
      // Prvý mieri na hráča, ďalšie mu zatvárajú cestu do strán.
      for (let i = 0; i < count; i++)
        lob(f, e.x, y, f.x + Math.ceil(i / 2) * (i % 2 ? -5.5 : 5.5), f.y, speed);
      break;
    case 'homing':
      for (let i = 0; i < count; i++)
        spit(f, e.x + (i - (count - 1) / 2) * 1.8, y, aim + (i - (count - 1) / 2) * 1.1, speed, {
          kind: 'missile',
          radius: 0.36,
          fuse: 4.2,
          damage: bulletPower(f) * 1.4,
        });
      break;
    case 'split':
      spit(f, e.x, y, aim, speed, {
        kind: 'seed',
        radius: 0.6,
        fuse: 1.15,
        split: count,
        damage: bulletPower(f) * 1.6,
      });
      break;
    case 'rain':
      spit(f, between(f.rng, -FIELD.x, FIELD.x), FIELD.y - 0.5, Math.PI, speed, {
        kind: 'lump',
        radius: 0.45,
        damage: bulletPower(f) * 1.6,
      });
      break;
    case 'beam':
      f.beams.push({ x: e.x, y: e.y, age: 0, owner: e.id, hit: false });
      f.events.push({ type: 'beam' });
      break;
    case 'brood':
      if (f.enemies.length < 30)
        for (const side of [-1, 1]) {
          const child = add(f, 'dart', e.x + side * 1.6, e.y - 1, 'down', false);
          child.bred = true;
          child.spin = side * 1.5;
        }
      break;
  }
}

// -------------------------------------------------------------------- strely

function moveBullets(f: Flight, dt: number) {
  const guards = (['left', 'right'] as const)
    .filter((slot) => f.ship.gear[slot]?.base === 'guard')
    .map((slot) => modulePlace(f, slot, 'guard'));
  for (const b of f.bullets) {
    if (!b.held) {
      b.age += dt;
      if (b.kind === 'missile' && f.state === 'flying')
        turn(b, Math.atan2(f.x - b.x, f.y - b.y), 1.5 * dt);
      // Granát vietor neodfúkne, musí dopadnúť do svojho kruhu.
      b.x += (b.vx + (b.kind === 'shell' ? 0 : f.wind * 0.5)) * dt;
      b.y += b.vy * dt;
    }
    if (!inside(b.x, b.y, 1.5)) b.dead = true;
    if (guards.some((g) => near(g.x, g.y, b.x, b.y, 0.9 + b.radius))) {
      b.dead = true;
      continue;
    }
    if (b.age >= b.fuse) {
      burn(f, b);
      continue;
    }
    if (f.state !== 'flying') continue;
    // Zásahová plocha lode je menšia než loď, aby sa dalo prešmyknúť.
    if (near(b.x, b.y, f.x, f.y, b.radius + 0.42)) {
      b.dead = true;
      if (has(f, 'mirror') && f.shield > 0 && next(f.rng) < PERK.mirror) {
        shoot(f, 'module', b.x, b.y, 0, 26, gunPower(f, 'front') * 0.25, { kind: 'mirror' });
        continue;
      }
      if (b.kind === 'shell') f.events.push({ type: 'blast', x: b.x, y: b.y });
      hurt(f, b.damage, true);
    } else if (
      has(f, 'graze') &&
      !b.grazed &&
      near(b.x, b.y, f.x, f.y, 1.7) &&
      (b.x - f.x) * b.vx + (b.y - f.y) * b.vy > 0
    ) {
      b.grazed = true;
      f.energy = Math.min(f.ship.energy, f.energy + PERK.graze);
    }
  }
}

/** Strela dožila: granát vybuchne do okolia, semeno sa rozpadne, raketa len zhasne. */
function burn(f: Flight, b: Bullet) {
  b.dead = true;
  if (b.kind === 'shell') {
    f.events.push({ type: 'blast', x: b.x, y: b.y });
    if (near(b.x, b.y, f.x, f.y, BLAST + 0.3)) hurt(f, b.damage, true);
  } else if (b.kind === 'seed') {
    f.events.push({ type: 'split', x: b.x, y: b.y });
    ring(f, b.x, b.y, b.split, 6, next(f.rng));
  } else f.events.push({ type: 'boom', x: b.x, y: b.y, size: 0.4, tone: 'enemy' });
}

function moveHazards(f: Flight, dt: number) {
  const { hazard } = f.mission;
  if (hazard?.kind === 'wind') {
    const calm = Math.min(1, Math.max(0, f.time - 4) / 3);
    f.wind = calm * (Math.sin(f.time * 0.5) + Math.sin(f.time * 0.23 + 1)) * 5;
  } else if (hazard) {
    // Pri bossovi a po poslednej vlne už krajina mlčí.
    const active = f.state === 'flying' && !f.boss && f.spawns.length > 0;
    f.hazardIn -= dt;
    if (active && f.hazardIn <= 0) {
      f.hazardIn += hazard.every * (1 - f.difficulty * 0.08);
      if (hazard.kind === 'gates')
        f.gates.push({
          x: between(f.rng, -FIELD.x * 0.7, FIELD.x * 0.7),
          y: FIELD.y + 1,
          hit: false,
        });
      else {
        const x = f.x + between(f.rng, -8, 8);
        f.vents.push({
          x: Math.max(-FIELD.x, Math.min(FIELD.x, x)),
          y: between(f.rng, -FIELD.y + 2, FIELD.y * 0.3),
          age: 0,
          fired: false,
        });
      }
    }
  }
  for (const vent of f.vents) {
    vent.age += dt;
    if (vent.fired || vent.age < VENT.warn) continue;
    vent.fired = true;
    const radius = vent.radius ?? VENT.radius;
    f.events.push({ type: 'vent', x: vent.x, y: vent.y, radius });
    if (near(vent.x, vent.y, f.x, f.y, radius + 0.3)) hurt(f, bulletPower(f) * 2, false);
    for (const e of [...f.enemies])
      if (near(vent.x, vent.y, e.x, e.y, radius + e.radius)) {
        // Bossovi by dve päťtiny zdravia zobrať nesmel.
        if (ENEMIES[e.kind].move === 'script') rattle(f, e);
        else wound(f, e, e.max * 0.4, false);
      }
  }
  f.vents = f.vents.filter((v) => v.age < VENT.warn + VENT.live);
  for (const gate of f.gates) {
    gate.y -= GATE.speed * dt;
    if (!gate.hit && Math.abs(gate.y - f.y) < 0.6 && Math.abs(gate.x - f.x) > GATE.half) {
      gate.hit = true;
      hurt(f, bulletPower(f) * 2.2, false);
    }
  }
  f.gates = f.gates.filter((g) => g.y > -FIELD.y - 2);
}

function moveBeams(f: Flight, dt: number) {
  for (const beam of f.beams) {
    beam.age += dt;
    const owner = f.enemies.find((e) => e.id === beam.owner);
    // Kým varuje, ide s lietadlom; tesne pred výstrelom zamrzne, aby sa dalo uhnúť.
    if (owner) {
      beam.y = owner.y;
      if (beam.age < BEAM.warn * 0.7) beam.x = owner.x;
    } else if (beam.age < BEAM.warn) beam.age = 99;
    const live = beam.age > BEAM.warn && beam.age < BEAM.warn + BEAM.live;
    if (
      live &&
      !beam.hit &&
      f.state === 'flying' &&
      f.y < beam.y &&
      Math.abs(f.x - beam.x) < BEAM.width * 0.5 + 0.4
    ) {
      beam.hit = true;
      hurt(f, bulletPower(f) * 2.2, true);
    }
  }
  f.beams = f.beams.filter((b) => b.age < BEAM.warn + BEAM.live);
}

function moveShots(f: Flight, dt: number) {
  if (f.state === 'flying' && rule(f) !== 'silent' && ready(f, 'thunder', PERK.thunderEvery))
    zap(f, f.x, f.y, gunPower(f, 'front') * PERK.thunder, PERK.thunderTargets, 20);
  for (const s of f.shots) {
    s.age += dt;
    if (s.homing) steer(f, s, dt);
    else if (f.magnet && s.y < f.magnet.y && near(s.x, s.y, f.magnet.x, f.magnet.y, 16))
      turn(
        s,
        Math.atan2(f.magnet.x + (s.x > f.magnet.x ? COIL : -COIL) - s.x, f.magnet.y - s.y),
        2.2 * dt,
      );
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (s.kind === 'wave') s.x += Math.cos(s.age * 7) * 20 * s.axis * dt;
    if (f.rules.bounce && !s.bounced && s.kind !== 'wave' && !inside(s.x, s.y)) rebound(s);
    if (s.age > s.life || !inside(s.x, s.y, 1)) {
      s.dead = true;
      continue;
    }
    for (const b of f.bullets) {
      if (s.dead || b.dead || !(b.held || b.kind === 'missile')) continue;
      if (!near(s.x, s.y, b.x, b.y, 0.8)) continue;
      if (b.held) {
        b.dead = true;
        f.events.push({ type: 'boom', x: b.x, y: b.y, size: 0.4, tone: 'enemy' });
      } else burn(f, b);
      if (s.pierce-- <= 0) s.dead = true;
    }
    if (s.dead) continue;
    for (const t of f.ground)
      if (!t.dead && !s.hit.includes(t.id) && near(s.x, s.y, t.x, t.y, TARGET_SIZE)) {
        s.hit.push(t.id);
        hitTarget(f, t, s.damage);
      }
    const reach = s.kind === 'plasma' ? 0.7 : s.kind === 'lance' ? 0.45 : 0.25;
    for (const e of f.enemies) {
      if (e.dead || e.hidden || s.hit.includes(e.id) || !near(s.x, s.y, e.x, e.y, e.radius + reach))
        continue;
      if (s.splash) {
        f.events.push({ type: 'boom', x: s.x, y: s.y, size: s.splash * 0.5, tone: 'plasma' });
        for (const other of f.enemies)
          if (
            other !== e &&
            !other.dead &&
            near(s.x, s.y, other.x, other.y, s.splash + other.radius)
          )
            damageEnemy(f, other, s.damage * 0.6, s.source);
      }
      damageEnemy(f, e, s.damage, s.source);
      s.hit.push(e.id);
      if (s.pierce-- <= 0) {
        s.dead = true;
        break;
      }
    }
  }
}

/** Odraz od okraja; strela potom môže zasiahnuť znova aj toho istého. */
function rebound(s: Shot) {
  s.bounced = true;
  s.hit = [];
  s.age = 0;
  if (Math.abs(s.x) >= FIELD.x) s.vx = -Math.sign(s.x) * Math.abs(s.vx);
  if (Math.abs(s.y) >= FIELD.y) s.vy = -Math.sign(s.y) * Math.abs(s.vy);
  // Rovné strely by sa vrátili presne po svojej dráhe, preto sa trochu rozídu.
  s.vx += Math.sign(s.x || 1) * -4;
  s.x = Math.max(-FIELD.x + 0.1, Math.min(FIELD.x - 0.1, s.x));
  s.y = Math.max(-FIELD.y + 0.1, Math.min(FIELD.y - 0.1, s.y));
}

function steer(f: Flight, s: Shot, dt: number) {
  const goal = closest(f, s.x, s.y, 30, s.hit);
  if (!goal) return;
  turn(s, Math.atan2(goal.x - s.x, goal.y - s.y), 7 * dt);
}
/** Stočí let k uhlu `want`, najviac o `most`. */
function turn(body: { vx: number; vy: number }, want: number, most: number) {
  const speed = Math.hypot(body.vx, body.vy);
  const now = Math.atan2(body.vx, body.vy);
  const diff = Math.atan2(Math.sin(want - now), Math.cos(want - now));
  const angle = now + Math.max(-most, Math.min(most, diff));
  body.vx = Math.sin(angle) * speed;
  body.vy = Math.cos(angle) * speed;
}

function movePickups(f: Flight, dt: number) {
  const reach = 3.2 * (1 + f.ship.stats.magnet);
  for (const p of f.pickups) {
    p.age += dt;
    const dx = f.x - p.x;
    const dy = f.y - p.y;
    const distance = Math.hypot(dx, dy);
    // Po víťazstve sa všetko pritiahne samo, nič sa nestratí.
    if (f.state !== 'lost' && (distance < reach || f.state === 'won')) {
      const pull = f.state === 'won' ? 32 : 24;
      p.vx = (dx / (distance || 1)) * pull;
      p.vy = (dy / (distance || 1)) * pull;
    } else {
      p.vx *= 1 - 2 * dt;
      p.vy += (-3.2 - p.vy) * Math.min(1, 2 * dt);
    }
    p.x = Math.max(-FIELD.x + 0.5, Math.min(FIELD.x - 0.5, p.x + p.vx * dt));
    p.y += p.vy * dt;
    if (f.state !== 'lost' && distance < 1.3) collect(f, p);
    // Nález výbavy z obrazu nevypadne, počká dole.
    else if (p.kind === 'item') p.y = Math.max(-FIELD.y + 1.2, p.y);
    else if (p.y < -FIELD.y - 1) p.dead = true;
  }
}

function collect(f: Flight, p: Pickup) {
  p.dead = true;
  if (p.kind === 'credits') {
    f.credits += p.value * (1 + f.ship.stats.credits);
    if (has(f, 'greed')) f.shield = Math.min(f.ship.shield, f.shield + f.ship.shield * PERK.greed);
  } else if (p.kind === 'repair') heal(f, f.ship.hull * p.value);
  else if (p.kind === 'energy')
    f.energy = Math.min(f.ship.energy, f.energy + f.ship.energy * p.value);
  else if (p.kind === 'bomb') refill(f);
  else if (p.item) f.loot.push(p.item);
  f.events.push(
    p.item ? { type: 'pickup', kind: p.kind, item: p.item } : { type: 'pickup', kind: p.kind },
  );
}

/** Poškodenie lode: najprv štít, zvyšok trup. */
export function hurt(f: Flight, amount: number, shot: boolean) {
  if (f.safe > 0 || f.state !== 'flying') return;
  if (shot && has(f, 'dodge') && next(f.rng) < PERK.dodge) return;
  const { ship } = f;
  let armor = ship.stats.armor;
  if (has(f, 'bulkhead') && f.hull < ship.hull * PERK.bulkheadBelow) armor += PERK.bulkhead;
  let left = amount * (1 - armor) * (shot && has(f, 'plating') ? 1 - PERK.plating : 1);
  const before = f.shield;
  const absorbed = Math.min(f.shield, left);
  f.shield -= absorbed;
  left -= absorbed;
  // Úder, ktorý štít zlomí, sa celý zastaví na ňom.
  if (before > 0 && left > 0 && ready(f, 'crust', PERK.crustEvery)) {
    left = 0;
    f.safe = PERK.crust;
  }
  f.sinceHurt = 0;
  if (before > 0 && f.shield <= 0) {
    f.events.push({ type: 'shieldBreak' });
    if (ship.boons.bare && f.fury <= -BOON.bare.rest) {
      f.fury = BOON.bare.time(ship.boons.bare);
      f.events.push({ type: 'fury' });
    }
    if (ready(f, 'burst', PERK.burstEvery)) wipe(f, f.x, f.y, 7);
  }
  f.events.push({ type: 'hurt', hull: left > 0 });
  if (left <= 0) return;
  f.hull -= left;
  f.safe = (shot ? 0.35 : 0.6) + (has(f, 'afterglow') ? PERK.afterglow : 0);
  if (ready(f, 'timeBubble', PERK.timeBubbleEvery)) f.bubble = PERK.timeBubble;
  if (f.hull > 0) return;
  if (has(f, 'lastHope') && !f.hoped) {
    f.hoped = true;
    f.hull = ship.hull * PERK.lastHope;
    f.safe = 3;
    wipe(f, f.x, f.y, 9);
    f.events.push({ type: 'saved' });
    return;
  }
  f.hull = 0;
  f.events.push({ type: 'boom', x: f.x, y: f.y, size: 3, tone: 'ship' });
  finish(f, false);
}
