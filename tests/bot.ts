import { MISSIONS, SECRETS, hostOf } from '@/game/campaign';
import { BRICK, SCORCH, apart } from '@/game/bosses';
import { land, newRun, nextLeg, offers } from '@/game/endless';
import {
  BEAM,
  BLAST,
  FIELD,
  landing,
  newFlight,
  relicOf,
  step,
  STEP,
  type Flight,
  type Input,
  GATE,
  FENCE,
  VENT,
} from '@/game/flight';
import {
  SETTABLE,
  SLOTS,
  kindOf,
  maxPower,
  price,
  rating,
  setCount,
  spec,
  upgradePrice,
  type BaseId,
  type Item,
} from '@/game/items';
import { SET_IDS } from '@/game/stats';
import { MASTERIES, masteryProblem, type Branch } from '@/game/masteries';
import {
  buy,
  demand,
  equip,
  frontier,
  help,
  learn,
  reset,
  loadout,
  newPilot,
  sell,
  settle,
  upgrade,
  type Pilot,
  type Report,
} from '@/game/pilot';

export interface Skill {
  /** Ako často sa bot rozhoduje; človek má reakciu okolo štvrť sekundy. */
  react: number;
  /** Koľko smerov si všimne. */
  dodge: number;
}
export const SKILLS = {
  /** Strelám sa nevyhýba vôbec; na ňom sa meria pomoc po prehrách. */
  beginner: { react: 1.5, dodge: 0 },
  clumsy: { react: 0.6, dodge: 0.25 },
  novice: { react: 0.4, dodge: 0.6 },
  average: { react: 0.22, dodge: 1 },
  good: { react: 0.1, dodge: 1.3 },
  /** Radšej uhýba, než mieri: neumiera, ale na bossa skoro nestrieľa. */
  cautious: { react: 0.22, dodge: 6 },
} satisfies Record<string, Skill>;

const MOVES: [number, number][] = [
  [0, 0],
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [0.7, 0.7],
  [-0.7, 0.7],
  [0.7, -0.7],
  [-0.7, -0.7],
];

/** Dvojníka treba naviesť do kruhu pod ním, preto sa letí na opačnú stranu. */
function lure(f: Flight): number | null {
  const boss = f.enemies.find((e) => e.kind === 'echo' && e.guarded);
  const vent = boss && f.vents.find((v) => !v.fired && Math.abs(v.y - boss.y) < 3);
  return vent ? -vent.x : null;
}

/** Vyberie smer s najmenším očakávaným poškodením, inak ide pod cieľ. */
function decide(f: Flight, skill: Skill): [number, number] {
  const goal = f.enemies
    .filter((e) => !e.guarded && !e.hidden && e.y > f.y && f.mission.secret?.rule !== 'silent')
    .sort((a, b) => a.y - b.y || a.id - b.id)[0];
  const loot = f.pickups
    .filter((p) => p.y < 4)
    .sort((a, b) => Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(b.x - f.x, b.y - f.y))[0];
  const wantX =
    loot && Math.hypot(loot.x - f.x, loot.y - f.y) < 7 ? loot.x : (lure(f) ?? goal?.x ?? 0);
  let best: [number, number] = [0, 0];
  let cost = Infinity;
  for (const [mx, my] of MOVES) {
    let c = 0;
    for (const ahead of [0.12, 0.25, 0.4, 0.6]) {
      const reach = Math.min(ahead, 0.35) * f.ship.speed;
      const x = Math.max(
        -FIELD.x + 1,
        Math.min(FIELD.x - 1, f.x + mx * reach + (f.pull?.x ?? 0) * ahead),
      );
      const y = Math.max(
        -FIELD.y + 1,
        Math.min(FIELD.y - 2, f.y + my * reach + (f.pull?.y ?? 0) * ahead),
      );
      for (const b of f.bullets) {
        if (b.held) continue;
        const d = Math.hypot(b.x + b.vx * ahead - x, b.y + b.vy * ahead - y);
        if (d < b.radius + 1.2) c += (12 * skill.dodge) / (0.3 + d);
        if (b.kind !== 'shell' || b.fuse - b.age > ahead + 0.7) continue;
        const goal = landing(b);
        if (Math.hypot(goal.x - x, goal.y - y) < BLAST + 0.8) c += 16 * skill.dodge;
      }
      for (const ray of f.rays)
        if (!ray.mend && apart(ray, x, y) < SCORCH.width + 0.9) c += 16 * skill.dodge;
      if (f.wall?.open && f.wall.y > f.y - 2 && f.wall.y - f.y < 16)
        c += Math.max(0, Math.abs(f.wall.x - x) - BRICK.width / 2 + 1) * 1.5 * skill.dodge;
      for (const e of f.enemies) {
        if (e.hidden) continue;
        const d = Math.hypot(e.x - x, e.y - 6 * ahead - y);
        if (d < e.radius + 1.8) c += (20 * skill.dodge) / (0.3 + d);
        if (e.dive > 0 && e.y > y && Math.abs(e.goal - x) < e.radius + 1.6) c += 14 * skill.dodge;
      }
      for (const beam of f.beams)
        if (beam.age < BEAM.warn + BEAM.live && Math.abs(beam.x - x) < 1.6 && y < beam.y)
          c += 14 * skill.dodge;
      for (const v of f.vents)
        if (
          !v.fired &&
          v.age + ahead > VENT.warn - 0.7 &&
          Math.hypot(v.x - x, v.y - y) < (v.radius ?? VENT.radius) + 0.8
        )
          c += 16 * skill.dodge;
      for (const g of f.gates)
        if (g.y > f.y - 1 && g.y - f.y < 12)
          c += Math.max(0, Math.abs(g.x - x) - GATE.half + 1) * 1.5 * skill.dodge;
      for (const g of f.fences)
        if (g.on && g.y > f.y - 1 && g.y - f.y < 14)
          c += Math.max(0, Math.abs(g.x - x) - FENCE.half + 1) * 1.5 * skill.dodge;
      for (const e of f.enemies)
        if (e.fuse < Infinity && Math.hypot(e.x - x, e.y - y) < BLAST + 1) c += 16 * skill.dodge;
      c += Math.abs(wantX - x) * 0.09 + Math.abs(4.5 - FIELD.y - y) * 0.12;
    }
    if (c < cost) {
      cost = c;
      best = [mx, my];
    }
  }
  return best;
}

/** Pilot, ktorý sa rozhoduje len tak často, ako stíha človek s danou šikovnosťou. */
export function autopilot(skill: Skill): (f: Flight) => Input {
  const input: Input = { x: 0, y: 0, target: null, fire: true, bomb: false };
  let wait = 0;
  return (f) => {
    wait -= STEP;
    if (wait <= 0) {
      wait = skill.react;
      [input.x, input.y] = decide(f, skill);
      const relic = relicOf(f)?.id;
      const target = f.enemies.some(
        (e) => !e.guarded && !e.hidden && e.y > f.y && Math.abs(e.x - f.x) < 3,
      );
      const pressed = f.bullets.filter((b) => Math.hypot(b.x - f.x, b.y - f.y) < 7).length > 3;
      const want =
        relic === 'smelter'
          ? target
          : f.relic >= 1 && (pressed || (f.boss > 0 && relic !== 'talon'));
      // Okrem lúča treba tlačidlo medzi použitiami pustiť.
      input.relic = want && (relic === 'smelter' || !input.relic);
      input.bomb = f.bombs > 0 && f.hull < f.ship.hull * 0.45 && f.bullets.length > 8;
    }
    return input;
  };
}

/** Najnižší stav trupu počas posledného letu. */
let lowest = 1;
/** Koľkokrát v ňom použil relikt a novu. */
let used = { relic: 0, bomb: 0 };

export function fly(
  pilot: Pilot,
  difficulty: number,
  mission: number,
  seed: number,
  skill: Skill,
  aided = true,
): Flight {
  const aid = aided ? help(pilot, difficulty, mission) : 0;
  return finish(newFlight(loadout(pilot), difficulty, mission, seed, false, aid), skill);
}

export function finish(f: Flight, skill: Skill): Flight {
  const pilotage = autopilot(skill);
  lowest = 1;
  used = { relic: 0, bomb: 0 };
  while (f.after < 4 && f.time < 400) {
    step(f, pilotage(f));
    for (const { type } of f.events) if (type === 'relic' || type === 'bomb') used[type]++;
    f.events.length = 0;
    lowest = Math.min(lowest, f.hull / f.ship.hull);
  }
  return f;
}

/** Jeden nekonečný let; z ponuky berie prvú úpravu. Vráti aj trvanie, aby sa našiel bot, ktorý len vyčerpal čas. */
export function endless(pilot: Pilot, seed: number, skill: Skill, limit = 30) {
  const run = newRun(pilot, seed);
  let time = 0;
  let longest = 0;
  let stuck = false;
  while (run.legs < limit) {
    const f = finish(nextLeg(run, pilot), skill);
    time += f.time;
    longest = Math.max(longest, f.time);
    land(run, pilot, f);
    if (f.state !== 'won') {
      stuck = f.state === 'flying';
      break;
    }
    run.mods.push(offers(run, pilot)[0]!);
  }
  return { run, time, longest, stuck };
}

export const report = (f: Flight): Report => ({
  won: f.state === 'won',
  lost: f.state === 'lost',
  difficulty: f.difficulty,
  mission: f.missionIndex,
  xp: f.xp,
  credits: f.credits,
  loot: f.loot,
  kills: f.kills,
  total: f.total,
  found: f.found,
});

/** `thrifty` nič nekupuje ani nevylepšuje, `story` vynechá tajné misie, `collector` skladá sadu. */
export type Style = 'normal' | 'thrifty' | 'story' | 'collector';

/** Nákupy a montáž ako rozumný, nie dokonalý hráč. */
export function manage(
  pilot: Pilot,
  branches: [Branch, Branch] = ['weapons', 'defense'],
  style: Style = 'normal',
) {
  const spent = { shop: 0, upgrades: 0, forge: 0 };
  const pay = (kind: keyof typeof spent, act: () => boolean) => {
    const before = pilot.credits;
    const done = act();
    spent[kind] += before - pilot.credits;
    return done;
  };
  /** Zberateľ dá prednosť kusom, ktoré patria do sady. */
  const worth = (item: Item) => rating(item) * (style === 'collector' && item.set ? 1.5 : 1);
  const fits = () => demand(pilot.gear) <= loadout(pilot).energyRegen * 1.15;
  const wear = () => {
    for (const slot of SLOTS) {
      const options = pilot.bag
        .filter((i) => spec(i.base).kind === kindOf(slot))
        .sort((a, b) => worth(b) - worth(a));
      const best = options[0];
      const now = pilot.gear[slot];
      if (!best || (now && worth(best) <= worth(now))) continue;
      equip(pilot, best.id, slot);
      if (now && !fits() && spec(best.base).gun) equip(pilot, now.id, slot);
    }
  };
  wear();
  for (const item of style === 'thrifty' ? [] : [...pilot.stock]) {
    const slot = SLOTS.find(
      (s) =>
        kindOf(s) === spec(item.base).kind &&
        (!pilot.gear[s] || rating(item) > rating(pilot.gear[s]) * 1.25),
    );
    if (slot && price(item) < pilot.credits * 0.7) pay('shop', () => buy(pilot, item.id));
  }
  wear();
  for (const item of [...pilot.bag]) sell(pilot, item.id);
  if (style === 'collector') {
    const goal = [...SET_IDS].sort((a, b) => setCount(pilot.gear, b) - setCount(pilot.gear, a))[0]!;
    for (const one of Object.values(pilot.gear))
      if (one.rarity >= SETTABLE && one.set !== goal)
        pay('forge', () => reset(pilot, one.id, goal));
  }
  for (let i = 0; i < 60 && style !== 'thrifty'; i++) {
    const cheapest = Object.values(pilot.gear)
      .filter((it) => it.power < maxPower(it))
      .sort((a, b) => upgradePrice(a) - upgradePrice(b))[0];
    if (!cheapest || !pay('upgrades', () => upgrade(pilot, cheapest.id))) break;
  }
  const order = [...MASTERIES]
    .filter((m) => branches.includes(m.branch))
    .sort((a, b) => b.row - a.row);
  for (;;) {
    const one = order.find((m) => !masteryProblem(pilot.masteries, pilot.level, m.id));
    if (!one) break;
    learn(pilot, one.id);
  }
  return spent;
}

/** Všetky kusy na rovnaké miesto zmení na skúšaný druh; nálezy, ceny aj vlastnosti ostanú rovnaké. `norear` nechá zadnú zbraň prázdnu. */
export function only(pilot: Pilot, front: BaseId | 'norear') {
  if (front === 'norear') {
    const other = (item: Item) => spec(item.base).kind !== 'rear';
    delete pilot.gear.rear;
    pilot.bag = pilot.bag.filter(other);
    pilot.stock = pilot.stock.filter(other);
    return;
  }
  for (const item of [...Object.values(pilot.gear), ...pilot.bag, ...pilot.stock])
    if (spec(item.base).kind === spec(front).kind) item.base = front;
}

export interface Log {
  difficulty: number;
  mission: number;
  tries: number;
  level: number;
  time: number;
  boss: number;
  hull: number;
  kills: number;
}

export function campaign(
  seed: number,
  skill: Skill,
  branches?: [Branch, Branch],
  limit = 160,
  until = { difficulty: 4, mission: 0 },
  {
    style = 'normal',
    aided = true,
    front,
  }: { style?: Style; aided?: boolean; front?: BaseId | 'norear' } = {},
) {
  const pilot = newPilot(seed);
  const log: Log[] = [];
  let tries = 0;
  let flights = 0;
  const sum = { deaths: 0, minutes: 0, relic: 0, bomb: 0, shop: 0, upgrades: 0, forge: 0, sets: 0 };
  const prepare = () => {
    if (front) only(pilot, front);
    const spent = manage(pilot, branches, style);
    for (const kind of ['shop', 'upgrades', 'forge'] as const) sum[kind] += spent[kind];
    sum.sets = Math.max(sum.sets, ...SET_IDS.map((id) => setCount(pilot.gear, id)));
  };
  /** Každý let sa počíta a zapíše, aj neúspešný, presne ako hráčovi. */
  const go = (difficulty: number, mission: number, seed: number) => {
    prepare();
    const f = fly(pilot, difficulty, mission, seed, skill, aided);
    flights++;
    sum.minutes += f.time / 60;
    sum.relic += used.relic;
    sum.bomb += used.bomb;
    if (f.state === 'lost') sum.deaths++;
    settle(pilot, report(f));
    return f;
  };
  /** Na koľký pokus vyšla tajná misia; 0, ak ani na piaty. */
  const secrets: string[] = [];
  while (flights < limit) {
    const { difficulty, mission } = frontier(pilot);
    if (pilot.done[difficulty]! >= MISSIONS.length) break;
    if (difficulty === until.difficulty && mission === until.mission) break;
    const f = go(difficulty, mission, seed * 1000 + flights);
    tries++;
    if (f.state === 'won') {
      log.push({
        difficulty,
        mission,
        tries,
        level: pilot.level,
        time: Math.round(f.time),
        boss: f.boss ? Math.round(f.time - f.ends) : 0,
        hull: Math.round(100 * lowest),
        kills: Math.round((100 * f.kills) / f.total),
      });
      tries = 0;
      SECRETS.forEach((one, i) => {
        const index = MISSIONS.length + i;
        if (hostOf(index) !== mission || style === 'story') return;
        const at = [1, 2, 3, 4, 5].find((n) => {
          return go(difficulty, index, seed * 100 + n).state === 'won';
        });
        secrets.push(`${one.id}/${difficulty}:×${at ?? 0} ${Math.round(100 * lowest)}%`);
      });
    }
  }
  return { pilot, log, flights, secrets, sum };
}
