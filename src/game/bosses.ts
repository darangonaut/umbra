import type { EnemyKind } from './enemies';
import { FIELD, VENT, add, hurt, bulletPower, spit, type Enemy, type Flight } from './flight';
import { between, next } from './random';

/**
 * Bossovia nekonečného letu, ktorí majú v `enemies.ts` pohyb `script`. Každý chce od hráča niečo iné než uhýbať a páliť.
 * Riadia sami seba aj svoje časti: kde sú, kedy sa dajú zraniť (`guarded`, `hidden`) a kedy mlčia (`quiet`).
 * Bežné útoky zo `phases` strieľa ďalej `moveEnemies`.
 */

/** Úsečka lasera; kým `live` nie je pravda, len varuje. `mend` je neškodné vlákno, ktorým Blíženec opravuje druhého. */
export interface Ray {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  live: boolean;
  mend?: boolean;
}
/** Stena Hradby: slabý diel alebo diera je okolo `x`. */
export interface Wall {
  x: number;
  y: number;
  open: boolean;
}
/** Dielov je deväť a spolu prikryjú celé pole. */
export const BRICK = { count: 9, width: 4.9 } as const;
/** Doba Dirigenta v sekundách podľa fázy; hudba sa jej prispôsobí. */
export const BEAT = [0.52, 0.49, 0.46] as const;
/** Ako dlho Blíženec opravuje druhého. */
export const MEND = 7;
/** Kruh, z ktorého sa vynorí Hlbinár. */
export const EMERGE = 4.4;
/** Kde má Magnet cievky. */
export const COIL = 4.7;

const TAU = Math.PI * 2;
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const smooth = (v: number) => {
  const k = Math.max(0, Math.min(1, v));
  return k * k * (3 - 2 * k);
};
const clamp = (v: number, most: number) => Math.max(-most, Math.min(most, v));

const partsOf = (f: Flight, e: Enemy) => f.enemies.filter((p) => p.parent === e.id && !p.dead);
/** Pridá časť; `bred`, aby sa neoplatilo súboj naťahovať. */
function join(f: Flight, e: Enemy, kind: EnemyKind, x: number, y: number): Enemy {
  const part = add(f, kind, x, y, 'part', false);
  part.parent = e.id;
  part.bred = true;
  return part;
}
function ease(e: Enemy, x: number, y: number, rate: number) {
  e.x += (x - e.x) * Math.min(1, rate);
  e.y += (y - e.y) * Math.min(1, rate);
}
const aim = (f: Flight, e: { x: number; y: number }) => Math.atan2(f.x - e.x, f.y - e.y);
/** Hneď po prílete nech si hráč bossa najprv prezrie. */
const READY = 2.6;

type Drive = (f: Flight, e: Enemy, dt: number, real: number) => void;

/** Zberač: zbrane na ramenách ho kryjú. Kým siaha po ďalších, je bezbranný. */
const collector: Drive = (f, e, dt) => {
  ease(e, Math.sin(e.age * 0.5) * 7, FIELD.y - 5.5, dt * 1.5);
  let arms = partsOf(f, e);
  if (e.mode === 1) {
    e.clock -= dt;
    if (e.clock <= 0) e.mode = 0;
  } else if (!arms.length) {
    if (e.memo.length && e.memo[1] === 1) {
      // Obe zbrane sú preč.
      e.memo[1] = 0;
      e.mode = 1;
      e.clock = 5 - e.phase * 0.5;
    } else {
      const spoils = f.mission.spoils ?? ['cannon', 'furnace'];
      const wave = e.memo[0] ?? 0;
      e.memo = [wave + 1, 1];
      arms = [-1, 1].map((side, i) => {
        // Od druhej fázy má na každom ramene niečo iné.
        const kind = spoils[(wave + (e.phase ? i : 0)) % spoils.length]!;
        const arm = join(f, e, kind, e.x + side * 16, e.y - 8);
        arm.hp = arm.max *= 0.7;
        arm.ox = side;
        arm.up = wave ? -7 : 0;
        arm.hidden = wave > 0;
        return arm;
      });
    }
  }
  for (const arm of arms) {
    arm.up = Math.min(0, arm.up + 4.5 * dt);
    arm.hidden = arm.up < -0.2;
    const k = 1 + arm.up / 7;
    arm.x = e.x + arm.ox * mix(16, 5.4, k);
    arm.y = e.y - mix(8, 1, k);
  }
  e.guarded = arms.some((arm) => !arm.hidden);
  e.quiet = e.guarded;
};

/** Hradba: boss je slabý diel, ostatné sa zničiť nedajú. Po každej tretine zdravia v nej ostane diera. */
const rampart: Drive = (f, e, dt) => {
  const slotX = (slot: number) => (slot - (BRICK.count - 1) / 2) * BRICK.width;
  let bricks = partsOf(f, e);
  const rebuild = () => {
    const old = e.memo[0];
    let slot = Math.floor(next(f.rng) * (BRICK.count - 1));
    if (old !== undefined && slot >= old) slot++;
    e.memo = [slot, 0, 1.2];
    e.y = FIELD.y + 3;
    e.mode = 0;
    e.hidden = false;
    let free = 0;
    for (const brick of bricks) {
      if (free === slot) free++;
      brick.ox = free++;
    }
  };
  if (!e.memo.length) {
    for (let i = 1; i < BRICK.count; i++) join(f, e, 'brick', 0, FIELD.y + 3);
    bricks = partsOf(f, e);
    rebuild();
    e.goal = 0;
  }
  if (e.mode === 0 && e.phase > e.goal) {
    e.goal = e.phase;
    e.mode = 1;
    e.hidden = true;
    f.events.push({ type: 'boom', x: e.x, y: e.y, size: 3, tone: 'enemy' });
  }
  e.y -= (e.mode ? 4.2 : 2.2 + e.phase * 0.35) * dt;
  if (e.y < -FIELD.y - 4) rebuild();
  e.x = slotX(e.memo[0]!);
  const open = e.mode === 1;
  f.wall = { x: e.x, y: e.y, open };
  const through = open && Math.abs(f.x - e.x) < BRICK.width / 2 + 0.2;
  if (Math.abs(e.y - f.y) < 1.5 && !e.memo[1] && !through) {
    e.memo[1] = 1;
    hurt(f, bulletPower(f) * 1.8, false);
  }
  e.memo[2]! -= dt;
  const volley = e.memo[2]! <= 0 && e.y > f.y + 4 && f.state === 'flying';
  if (volley) e.memo[2] = 1.5 - e.phase * 0.15;
  const turn = Math.floor(next(f.rng) * 3);
  for (const brick of bricks) {
    brick.x = slotX(brick.ox);
    brick.y = e.y;
    brick.guarded = true;
    brick.touch = 1;
    if (volley && brick.ox % 3 === turn) spit(f, brick.x, e.y - 2, Math.PI, 8);
  }
  e.touch = 1;
};

/** Dvojník: letí zrkadlovo a vracia hráčovi jeho salvy. Štít mu zoberie len výbuch zo zeme, do ktorého ho hráč navedie. */
const echo: Drive = (f, e, dt) => {
  e.memo.push(f.x);
  if (e.memo.length > 90) e.memo.shift();
  e.guarded = e.mode === 0;
  e.quiet = e.mode === 0;
  e.y += (FIELD.y - 5.5 - e.y) * Math.min(1, dt * 1.6);
  e.clock -= dt;
  if (e.mode === 1) {
    if (e.clock <= 0) {
      e.mode = 0;
      e.clock = 2.2;
    }
    return;
  }
  // V poslednej fáze hráča predbieha.
  const lead = e.phase === 2 ? (f.x - (e.memo[e.memo.length - 12] ?? f.x)) * 1.6 : 0;
  e.x += clamp((clamp(-f.x - lead, FIELD.x - 2) - e.x) * Math.min(1, dt * 9), 30 * dt);
  if (e.age < READY || f.state !== 'flying') return;
  if (e.clock <= 0) {
    e.clock = 5.4 - e.phase * 0.5;
    const middle = e.phase ? between(f.rng, -7, 7) : e.x;
    for (const by of [-9, 0, 9])
      if (Math.abs(middle + by) < FIELD.x)
        f.vents.push({ x: middle + by, y: e.y, age: 0, fired: false });
  }
  e.spin += dt;
  if (e.spin > 0.36) {
    e.spin = 0;
    for (const by of [-0.9, 0.9])
      spit(f, -e.memo[0]! + by, e.y - 2.6, Math.PI, 12, { kind: 'needle', radius: 0.28 });
  }
};
/** Výbuch zo zeme trafil bossa. */
export function rattle(f: Flight, e: Enemy) {
  if (e.kind !== 'echo' || e.mode) return;
  e.mode = 1;
  e.clock = 4.8;
  f.events.push({ type: 'boom', x: e.x, y: e.y, size: 2, tone: 'enemy' });
}

/** Hlbinár: hryzie sa pod hráčom, kruh ukáže, kde vylezie, a len vtedy sa dá zraniť. */
const borer: Drive = (f, e, dt) => {
  if (!e.memo.length) {
    e.memo = [1];
    e.hidden = true;
    e.up = -11;
    e.y = 6;
    e.clock = 4;
  }
  e.clock -= dt;
  e.quiet = e.mode !== 2;
  switch (e.mode) {
    case 0: {
      // Kúsok nad hráčom: v kruhu hráč ešte je, ale keď ujde, má pod ním miesto na streľbu.
      const [dx, dy] = [f.x - e.x, Math.max(-4.5, f.y + 3.5) - e.y];
      const far = Math.hypot(dx, dy);
      const go = Math.min(far, (8 + e.phase * 1.5) * dt);
      if (far > 0.1) {
        e.x += (dx / far) * go;
        e.y += (dy / far) * go;
      }
      if (e.clock > 0 || f.state !== 'flying') break;
      e.mode = 1;
      e.clock = VENT.warn;
      f.vents.push({ x: e.x, y: e.y, age: 0, fired: false, radius: EMERGE });
      // Falošné trhliny: kruhy, z ktorých nevylezie nikto, ale vybuchnú.
      for (let i = 0; i < e.phase; i++)
        f.vents.push({
          x: clamp(e.x + (i ? -1 : 1) * (e.x > 0 ? -1 : 1) * 12, FIELD.x - 2),
          y: between(f.rng, -10, 0),
          age: 0,
          fired: false,
        });
      break;
    }
    case 1:
      if (e.clock > 0) break;
      e.mode = 2;
      e.clock = 5 - e.phase * 0.4;
      e.hidden = false;
      for (let i = 0; i < 14; i++)
        spit(f, e.x, e.y, (i / 14) * TAU, 7.5, { kind: 'lump', radius: 0.45 });
      break;
    case 2:
      e.up = Math.min(0, e.up + 32 * dt);
      if (e.clock > 0) break;
      e.mode = 3;
      e.clock = 0.7;
      break;
    default:
      e.up -= 16 * dt;
      if (e.clock > 0) break;
      e.mode = 0;
      e.up = -11;
      e.hidden = true;
      e.clock = 3 - e.phase * 0.3;
  }
};

/** Útvary dronov Dirigenta: miesto `i`-teho z `n`. */
function figure(bar: number, i: number, n: number, age: number): [number, number] {
  const side = i % 2 ? 1 : -1;
  const pair = Math.floor(i / 2);
  if (bar === 0) return [side * (1.5 + pair * 2.7), 1 + pair * 1.3];
  if (bar === 1) return [((i % 4) - 1.5) * 9, 6.5 - Math.floor(i / 4) * 2.4];
  if (bar === 2) {
    const a = 0.55 + (i / n) * 5.3 + age * 0.3;
    return [Math.sin(a) * 11, -3 + Math.cos(a) * 8.5];
  }
  return [(i - (n - 1) / 2) * 3, 4 + Math.sin(i * 0.8 + age * 2) * 2.4];
}
/** Dirigent: drony menia útvar každé dva takty a strieľajú na prvú dobu. Bez nich ostane chvíľu sám. */
const conductor: Drive = (f, e, dt, real) => {
  ease(e, 0, FIELD.y - 4, dt * 1.4);
  if (!e.memo.length) e.memo = [0, 0];
  const drones = partsOf(f, e);
  if (!drones.length) {
    e.memo[1]! -= dt;
    if (e.memo[1]! <= 0) {
      const count = 12 + e.phase * 2;
      for (let i = 0; i < count; i++)
        join(f, e, 'drone', (i - count / 2) * 2.4, FIELD.y + 3).ox = i;
      e.memo[1] = 6.5 - e.phase * 0.5;
      e.memo[2] = count;
    }
  }
  const length = BEAT[e.phase]!;
  e.clock += real;
  const hit = e.clock >= length;
  if (hit) {
    e.clock -= length;
    e.memo[0]!++;
    f.events.push({ type: 'beat', strong: e.memo[0]! % 4 === 0, length, x: e.x, y: e.y });
  }
  const beat = e.memo[0]!;
  const bar = Math.floor(beat / 8) % 4;
  const shift = bar === 2 ? 0 : Math.sin(e.age * 0.6) * 3;
  // Na prvú dobu nového útvaru ešte len preletujú.
  const fire = hit && beat % 8 === 4 && e.age > READY && f.state === 'flying';
  for (const drone of drones) {
    const [x, y] = figure(bar, drone.ox, e.memo[2]!, e.age);
    ease(drone, x + shift, y, dt * 5.5);
    drone.spin = bar === 2 ? aim(f, drone) : Math.PI;
    if (fire && (bar !== 2 || drone.ox % 2))
      spit(f, drone.x, drone.y, drone.spin, bar === 2 ? 5.5 : 8.5);
  }
  e.guarded = drones.length > 0;
  e.quiet = e.guarded;
};

/** Blíženci: laser medzi nimi zametá pole. Padnú len obaja naraz, inak jeden druhého opraví. */
const gemini: Drive = (f, e, dt) => {
  if (!e.memo.length) {
    e.memo = [0, 0, 0];
    const twin = join(f, e, 'sibling', 0, e.y);
    twin.hp = twin.max = e.max;
  }
  const other = f.enemies.find((p) => p.parent === e.id)!;
  const down = e.mode ? e : other.mode ? other : null;
  e.memo[0]! += dt * (down ? 0.15 : 0.62 + e.phase * 0.1);
  e.memo[2]! += (clamp(f.x, 9) - e.memo[2]!) * Math.min(1, dt * 0.5);
  const reach = 8.5 + Math.sin(e.age * 0.8) * 2;
  const enter = smooth(e.age / 2.4);
  [e, other].forEach((one, i) => {
    const a = e.memo[0]! + i * Math.PI;
    one.x = e.memo[2]! + Math.cos(a) * reach;
    one.y = mix(FIELD.y + 6, 1.5 + Math.sin(a) * reach * 0.85, enter);
    one.spin = a;
    one.guarded = one.mode === 1;
    one.quiet = one.mode === 1;
    if (one.mode === 0) return;
    one.clock -= dt;
    if (one.clock > 0) return;
    one.mode = 0;
    one.hp = one.max * ([0.5, 0.35][e.memo[1]!] ?? 0.2);
    e.memo[1]!++;
    f.events.push({ type: 'pulse', x: one.x, y: one.y, radius: 4 });
  });
  const [x1, y1, x2, y2] = [e.x, e.y, other.x, other.y];
  if (e.age > READY)
    f.rays.push(
      down
        ? // Poslednú sekundu opravy vlákno prebliká, potom znova páli.
          { x1, y1, x2, y2, live: false, mend: down.clock > SPUN }
        : { x1, y1, x2, y2, live: e.age > READY + 1 },
    );
};
/** Komu došlo zdravie: vráti, kto má naozaj vybuchnúť, alebo nič, ak len padol a druhý ho opravuje. */
export function fallen(f: Flight, e: Enemy): Enemy | null {
  if (e.kind !== 'gemini' && e.kind !== 'sibling') return e;
  const other = f.enemies.find((one) =>
    e.kind === 'gemini' ? one.parent === e.id : one.id === e.parent,
  );
  if (!other || other.mode === 1) return e.kind === 'gemini' ? e : (other ?? e);
  e.hp = 0;
  e.mode = 1;
  e.clock = MEND;
  e.guarded = true;
  f.events.push({ type: 'boom', x: e.x, y: e.y, size: 2.4, tone: 'enemy' });
  return null;
}
/** Zdravie bossa 0 až 1; Blíženci ho majú spoločné. */
export function health(f: Flight, e: Enemy): number {
  if (e.kind !== 'gemini') return e.hp / e.max;
  const other = f.enemies.find((one) => one.parent === e.id);
  return (e.hp + (other?.hp ?? e.max)) / (e.max * 2);
}

const KNOTS = 6;
const WEB = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [4, 5],
  [1, 3],
  [2, 4],
] as const;
/** Ako dlho vlákno prebliká, kým začne páliť. */
export const SPUN = 1;
/** Tkáč: medzi uzlami spriada lasery. Zostrelený uzol zhasne všetky vlákna, ktoré doň vedú. */
const weaver: Drive = (f, e, dt) => {
  let knots = partsOf(f, e);
  e.clock -= dt;
  if (e.mode === 0 && e.age > 2 && e.clock <= 0) {
    // Kríž hore a dole, aby medzi vláknami ostalo miesto na loď.
    for (let i = 0; i < KNOTS; i++) {
      const knot = join(f, e, 'knot', e.x, e.y);
      knot.ox = (i - (KNOTS - 1) / 2) * 7.4 + between(f.rng, -1.2, 1.2);
      knot.oy = (i % 2 ? -7 : 3.5) + between(f.rng, -1.5, 1.5);
      knot.goal = i;
    }
    knots = partsOf(f, e);
    e.links = [];
    e.memo = [0];
    e.mode = 1;
    e.clock = 1.2;
  } else if (e.mode === 1 && e.clock <= 0) {
    const pair = WEB[e.memo[0]!++];
    if (!pair) {
      e.mode = 2;
      e.clock = 3.5;
    } else if (pair.every((i) => knots.some((k) => k.goal === i))) {
      e.links.push({ a: pair[0], b: pair[1], age: 0 });
      e.clock = 0.95 - e.phase * 0.12;
    }
  } else if (e.mode === 2 && e.clock <= 0) {
    for (const knot of knots) knot.dead = true;
    e.links = [];
    e.mode = 0;
    e.clock = 1.6;
  }
  for (const knot of knots) {
    ease(knot, knot.ox, knot.oy, dt * 4);
    // Neskôr sa sieť sťahuje k hráčovi.
    knot.oy = Math.max(-FIELD.y + 3, knot.oy - e.phase * 0.3 * dt);
  }
  const at = (i: number) => knots.find((k) => k.goal === i && !k.dead);
  e.links = e.links.filter(({ a, b }) => at(a) && at(b));
  for (const link of e.links) {
    link.age += dt;
    const [a, b] = [at(link.a)!, at(link.b)!];
    f.rays.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, live: link.age > SPUN });
  }
  const last = e.links[e.links.length - 1];
  const x = e.mode === 1 && last ? ((at(last.a)?.x ?? 0) + (at(last.b)?.x ?? 0)) * 0.4 : 0;
  ease(e, x + Math.sin(e.age * 0.8) * 3, FIELD.y - 4.5, dt * 1.6);
};

/** Magnet: ťahá loď, strely aj šrot, ktorým sa obalí. Potom všetko, čo mu ostalo, vymrští. */
const magnet: Drive = (f, e, dt) => {
  ease(e, Math.sin(e.age * 0.35) * 5, FIELD.y - 6.5, dt * 1.4);
  if (e.age < 2 || f.state !== 'flying') return;
  let scrap = partsOf(f, e);
  if (!e.memo.length) {
    e.memo = [1];
    e.clock = 5.2;
    const count = 8 + e.phase * 2;
    for (let i = 0; i < count; i++) {
      const piece = join(f, e, 'scrap', (i % 2 ? 1 : -1) * FIELD.x, between(f.rng, -8, 14));
      piece.ox = i / count;
    }
    scrap = partsOf(f, e);
  }
  e.clock -= dt;
  const hurry = e.mode === 1 ? 4 : 1;
  for (const piece of scrap) {
    piece.ox += dt * 0.14 * hurry;
    const a = piece.ox * TAU;
    ease(piece, e.x + Math.cos(a) * 8, e.y + Math.sin(a) * 5.4, dt * 2.2);
  }
  e.guarded = scrap.length > 0;
  e.quiet = e.mode !== 2;
  const fan = (i: number, n: number) => Math.PI + (i - (n - 1) / 2) * 0.2;
  if (e.mode === 0) {
    f.magnet = { x: e.x, y: e.y };
    f.pull = {
      x: clamp((e.x - f.x) * 0.25, 2.5),
      y: f.y < e.y - 8 ? 4.5 + e.phase * 0.7 : 0,
    };
    if (e.clock > 0) return;
    e.mode = 1;
    e.clock = 1.1;
    f.events.push({ type: 'beam' });
  } else if (e.mode === 1) {
    const n = scrap.length + 3;
    for (let i = 0; i < n; i++) {
      const a = fan(i, n);
      const [x2, y2] = [e.x + Math.sin(a) * 34, e.y + Math.cos(a) * 34];
      f.rays.push({ x1: e.x, y1: e.y, x2, y2, live: false });
    }
    if (e.clock > 0) return;
    for (const piece of scrap) piece.dead = true;
    for (let i = 0; i < n; i++)
      spit(f, e.x, e.y, fan(i, n), 13 + (i % 2) * 2, {
        kind: 'lump',
        radius: 0.6,
        damage: bulletPower(f) * 1.5,
      });
    f.events.push({ type: 'blast', x: e.x, y: e.y - 2 });
    e.mode = 2;
    e.clock = 4.8 - e.phase * 0.3;
  } else if (e.clock <= 0) {
    e.mode = 0;
    e.memo = [];
  }
};

export const CELLS = 36;
/** Koľko sekúnd drží Roj jeden tvar. */
const SHAPE = 4.4;
/** Roj: kusy držia tvar okolo jadra, ktoré je samotný boss. Zostrelený kus chýba aj v ďalšom tvare. */
const swarm: Drive = (f, e, dt) => {
  if (!e.memo.length) {
    for (let i = 0; i < CELLS; i++) join(f, e, 'cell', ((i % 9) - 4) * 3, FIELD.y + 3 + i * 0.2);
    e.memo = [0, 0, 0, -1];
  }
  const cells = partsOf(f, e);
  const n = cells.length;
  // Čím menej kusov, tým rýchlejšie tvary strieda.
  e.clock += dt * (1 + (1 - n / CELLS) * 0.35);
  const turn = Math.floor(e.clock / SHAPE);
  const form = turn % 4;
  const k = (e.clock % SHAPE) / SHAPE;
  if (turn !== e.memo[3]) e.memo = [clamp(f.x, FIELD.x - 4), f.x, f.y, turn];
  const [lane, cx, cy] = e.memo as [number, number, number, number];
  const fall = form === 2 ? smooth((k - 0.45) / 0.32) * 25 - smooth((k - 0.8) / 0.2) * 25 : 0;
  const bite = form === 1 ? smooth((k - 0.45) / 0.35) : 0;
  const gap = 5.75 + e.age * 0.45;
  const place = (i: number): [number, number] => {
    const side = i % 2 ? 1 : -1;
    const pair = Math.floor(i / 2);
    const half = Math.max(1, Math.ceil(n / 2) - 1);
    if (form === 0) {
      const row = pair % 2;
      const a = (pair / half - 0.5) * 1.9;
      return [Math.sin(a) * (12 + row * 2), 14 - Math.cos(a) * (8.5 + row * 2)];
    }
    if (form === 1) {
      const t = pair / half;
      return [cx * 0.5 + side * (Math.sin(t * 2.5) * 12 + 3.4 - bite * t * 8), 9 - t * 19];
    }
    if (form === 2) return [lane + side * pair * 0.7, 2 + pair * 1.05 - fall];
    const a = (i / Math.max(1, n)) * 5.2 + e.age * 0.45 + 0.3;
    const r = 10 - k * 3 + (i % 2) * 1.4;
    return [clamp(cx, 12) + Math.sin(a) * r, Math.max(-6, cy) + Math.cos(a) * r];
  };
  cells.forEach((cell, i) => {
    const [x, y] = place(i);
    const [ox, oy] = [cell.x, cell.y];
    ease(cell, x, y, dt * (fall ? 14 : 4));
    const [dx, dy] = [cell.x - ox, cell.y - oy];
    // Kto letí, mieri dopredu, kto stojí, díva sa na hráča.
    cell.spin = Math.hypot(dx, dy) > 5 * dt ? Math.atan2(dx, dy) : aim(f, cell);
  });
  const core: [number, number] = [
    [Math.sin(e.age) * 5, 9.5],
    [cx * 0.5, 9.5],
    [lane, 11 - Math.min(10, fall)],
    [
      clamp(clamp(cx, 12) + Math.sin(gap) * 11, FIELD.x - 1.5),
      Math.max(-6, cy) + Math.cos(gap) * 11,
    ],
  ][form] as [number, number];
  // Dole pod hráčom by sa jadro nedalo trafiť.
  ease(e, core[0], Math.min(FIELD.y - 3, Math.max(0, core[1])), dt * 3);
  if (form === 2 && k < 0.5 && k > 0.12)
    for (const side of [-2.6, 2.6]) {
      const x = lane + side;
      f.rays.push({ x1: x, y1: 1, x2: x, y2: -FIELD.y - 2, live: false });
    }
  e.quiet = form !== 0 && n > 0;
  e.spin += dt;
  if (e.spin > 0.8 && e.age > READY && n && form !== 2 && f.state === 'flying') {
    e.spin = 0;
    for (let i = 0; i < 2 + e.phase; i++) {
      const cell = cells[Math.floor(next(f.rng) * n)]!;
      spit(f, cell.x, cell.y, aim(f, cell), form === 3 ? 5 : 8);
    }
  }
};

/** Bezčas: zasype pole, zastaví strely vo vzduchu a potom ich pošle na hráča. Zastavené sa dajú zostreliť. */
const timeless: Drive = (f, e, dt) => {
  ease(e, Math.sin(e.age * 0.3) * 4, FIELD.y - 6, dt * 1.4);
  if (e.age < READY || f.state !== 'flying') return;
  e.clock -= dt;
  const release = (some: (i: number) => boolean) => {
    f.bullets.forEach((b, i) => {
      if (!b.held || !some(i)) return;
      const a = aim(f, b);
      b.held = false;
      b.kind = 'needle';
      b.vx = Math.sin(a) * 11 * f.rules.foeShots;
      b.vy = Math.cos(a) * 11 * f.rules.foeShots;
    });
  };
  e.quiet = e.mode !== 3;
  if (e.mode === 0) {
    e.mode = 1;
    e.clock = 3.4;
  } else if (e.mode === 1) {
    e.spin += dt;
    if (e.spin > 0.16) {
      e.spin = 0;
      e.goal += 0.31;
      const arms = 3 + (e.phase === 2 ? 1 : 0);
      for (let i = 0; i < arms; i++) spit(f, e.x, e.y, e.goal + (i / arms) * TAU, 6);
    }
    if (e.clock > 0) return;
    e.mode = 2;
    e.clock = 3 - e.phase * 0.25;
    for (const b of f.bullets) b.held = true;
    f.events.push({ type: 'still', x: e.x, y: e.y });
  } else if (e.mode === 2) {
    if (e.clock > 0) return;
    // Neskôr ich pustí nadvakrát.
    release((i) => !e.phase || i % 2 === 0);
    e.mode = 3;
    e.clock = 3.4;
  } else {
    if (e.clock < 2.4) release(() => true);
    if (e.clock <= 0) e.mode = 0;
  }
};

const DRIVES = {
  collector,
  rampart,
  echo,
  borer,
  conductor,
  gemini,
  weaver,
  magnet,
  swarm,
  timeless,
} satisfies Partial<Record<EnemyKind, Drive>>;
export type ScriptId = keyof typeof DRIVES;
export const SCRIPTED = Object.keys(DRIVES) as ScriptId[];

export const drive: Drive = (f, e, dt, real) => DRIVES[e.kind as ScriptId](f, e, dt, real);

/** Ako ďaleko je bod od úsečky. */
export function apart({ x1, y1, x2, y2 }: Ray, x: number, y: number): number {
  const [dx, dy] = [x2 - x1, y2 - y1];
  const k = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x1 + dx * k - x, y1 + dy * k - y);
}
/** Zásah laserom alebo kusom Roja: jeden naraz, inak by za okamih zobrali celý štít. */
export const SCORCH = { every: 0.7, width: 0.75, power: 1.6 } as const;
export function moveRays(f: Flight, dt: number) {
  f.scorch = Math.max(0, f.scorch - dt);
  if (f.scorch || !f.rays.some((ray) => ray.live && apart(ray, f.x, f.y) < SCORCH.width)) return;
  f.scorch = SCORCH.every;
  hurt(f, bulletPower(f) * SCORCH.power, false);
}
