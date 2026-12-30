import { LOOKS } from '@/world/scenes';
import { describe, expect, it } from 'vitest';
import { ALL, MISSIONS, type TargetKind } from '@/game/campaign';
import {
  BLAST,
  landing,
  newFlight,
  WORN,
  STEP,
  step,
  type Bullet,
  type Flight,
  type Input,
} from '@/game/flight';
import { makeItem } from '@/game/items';
import { loadout, newPilot } from '@/game/pilot';
import { PERK, type Perk } from '@/game/stats';

const idle: Input = { x: 0, y: 0, target: null, fire: false, bomb: false };
function flight(perks: Perk[] = [], mission = 0): Flight {
  const f = newFlight(loadout(newPilot(1)), 0, mission, 7);
  perks.forEach((p) => f.ship.perks.add(p));
  f.safe = 0;
  return f;
}
const run = (f: Flight, seconds: number, input: Partial<Input> = {}) => {
  for (let i = 0; i < seconds * 60; i++) step(f, { ...idle, ...input });
};
const bulletAt = (f: Flight, damage: number): Bullet => ({
  kind: 'ball',
  age: 0,
  fuse: Infinity,
  split: 0,
  x: f.x,
  y: f.y,
  vx: 0,
  vy: 0,
  radius: 0.3,
  damage,
  grazed: false,
  dead: false,
});

describe('dlhý boj s bossom', () => {
  /** Nezničiteľná loď so zbraňou, ktorá bossa za bežný boj nezdolá; Matka na Priepasti je najodolnejšia. */
  const duel = () => {
    const f = newFlight(loadout(newPilot(1)), 3, MISSIONS.length - 1, 7);
    f.spawns = [];
    f.time = f.bossAt;
    f.hull = f.ship.hull = 1e12;
    return f;
  };
  it('raz skončí výhrou, aj keď loď strieľa slabo a nikdy nezanikne', () => {
    const f = duel();
    const start = f.time;
    let warned = 0;
    while (f.state === 'flying' && f.time - start < 600) {
      const goal = f.enemies.find((e) => !e.guarded);
      step(f, { ...idle, fire: true, x: Math.sign((goal?.x ?? 0) - f.x) });
      if (f.events.some((e) => e.type === 'worn')) warned ||= f.time - start;
      f.events.length = 0;
    }
    expect(f.state).toBe('won');
    expect(warned).toBeGreaterThan(WORN.after - 5);
    expect(f.time - start).toBeGreaterThan(WORN.after);
  });
  it('bežne dlhý boj nemení', () => {
    const f = duel();
    run(f, WORN.after - 10, { fire: true });
    expect(f.state).toBe('flying');
    expect(f.events.some((e) => e.type === 'worn')).toBe(false);
  });
});

describe('lasery, míny a delá', () => {
  /** Let v prvej mestskej misii s jedinou elektrárňou a jej plotom, loď pod ňou. */
  const fenced = () => {
    const f = newFlight(loadout(newPilot(1)), 0, 6, 7);
    f.spawns = [{ at: 1e6, kind: 'dart', x: 0, path: 'down', elite: false }];
    const [fence] = f.fences;
    f.ground = f.ground.filter((t) => t.id === fence!.owner);
    f.fences = [fence!];
    f.road = fence!.at - 4;
    f.safe = 0;
    return { f, fence: fence!, plant: f.ground[0]! };
  };
  it('každá elektráreň má plot, ktorý príde až po nej a medzeru má na druhej strane', () => {
    const f = newFlight(loadout(newPilot(1)), 0, 6, 7);
    const plants = f.ground.filter((t) => t.kind === 'plant');
    expect(plants.length).toBeGreaterThan(1);
    for (const plant of plants) {
      const fence = f.fences.find((one) => one.owner === plant.id)!;
      expect(fence.at).toBeGreaterThan(plant.at + 1);
      expect(Math.sign(fence.x)).toBe(-Math.sign(plant.x));
    }
  });
  it('zapnutý plot zraní, medzera a plot bez elektrárne nie', () => {
    const through = (where: 'fence' | 'gap' | 'off') => {
      const { f, fence, plant } = fenced();
      if (where === 'off') {
        // Loď ju zostrelí sama: letí pod ňou a páli.
        plant.hp = 1;
        for (let i = 0; i < 180 && fence.on; i++) {
          f.x = plant.x;
          step(f, { ...idle, fire: true });
        }
        expect(fence.on).toBe(false);
        f.shots = [];
      }
      const before = f.hull + f.shield;
      for (let i = 0; i < 6 * 60; i++) {
        f.x = where === 'gap' ? fence.x : 0;
        step(f, idle);
      }
      expect(fence.y).toBeLessThan(f.y);
      return before - (f.hull + f.shield);
    };
    expect(through('fence')).toBeGreaterThan(0);
    expect(through('gap')).toBeLessThanOrEqual(0);
    expect(through('off')).toBeLessThanOrEqual(0);
  });
  it('mína pri lodi najprv varuje, dá sa ujsť a zapáli susednú', () => {
    const near = (flee: boolean) => {
      const f = flight();
      f.ground = [];
      f.spawns = [0, 2].map((x) => ({
        at: 0,
        kind: 'mine' as const,
        x,
        path: 'down' as const,
        elite: false,
      }));
      step(f, idle);
      f.spawns = [{ at: 1e6, kind: 'dart', x: 0, path: 'down', elite: false }];
      Object.assign(f, { x: 0, y: 0, safe: 0 });
      f.enemies.forEach((e) => (e.y = 4));
      const before = f.hull + f.shield;
      run(f, 0.5);
      expect(f.enemies).toHaveLength(2);
      expect(f.hull + f.shield).toBe(before);
      f.enemies[1]!.fuse = Infinity;
      if (flee) f.x = -9;
      run(f, 1.2);
      expect(f.enemies).toHaveLength(0);
      return before - (f.hull + f.shield);
    };
    expect(near(false)).toBeGreaterThan(0);
    expect(near(true)).toBeLessThanOrEqual(0);
  });
  it('delo na zemi strieľa, kým stojí, nie je umlčané a loď ho neminula', () => {
    const bullets = (set: (f: Flight) => void) => {
      const f = flight([], 0);
      f.spawns = [{ at: 1e6, kind: 'dart', x: 0, path: 'down', elite: false }];
      f.ground = f.ground.filter((t) => t.kind === 'gun').slice(0, 1);
      f.road = f.ground[0]!.at - 2.5;
      f.safe = 1e6;
      set(f);
      run(f, 1.5);
      return f.bullets.length;
    };
    expect(bullets(() => {})).toBeGreaterThan(0);
    expect(bullets((f) => (f.jam = 9))).toBe(0);
    expect(bullets((f) => (f.ground[0]!.dead = true))).toBe(0);
    expect(bullets((f) => (f.road += 5))).toBe(0);
  });
});

describe('zadné zbrane', () => {
  /** Loď v strede len so skúšanou zadnou zbraňou a jedným strojom o `dy` od nej. */
  const salvo = (base: 'tail' | 'flank', dy: number) => {
    const pilot = newPilot(1);
    pilot.gear = { rear: { ...makeItem({ seed: 1 }, 1, 0, base), id: 900 } };
    const f = newFlight(loadout(pilot), 0, 0, 7);
    while (!f.enemies.length) step(f, idle);
    f.spawns = [];
    f.ground = [];
    f.safe = 9;
    Object.assign(f, { x: 0, y: 0, shots: [] });
    Object.assign(f.enemies[0]!, { x: 0, y: dy, hp: 1e9, max: 1e9 });
    f.enemies.length = 1;
    step(f, { ...idle, fire: true });
    return f.shots;
  };
  it('Chvostovka páli dozadu na toho, kto je za loďou, inak slabšie dopredu', () => {
    const back = salvo('tail', -8);
    const ahead = salvo('tail', 8);
    expect(back.length).toBeGreaterThan(0);
    expect(back.every((s) => s.vy < 0)).toBe(true);
    expect(ahead.length).toBeGreaterThan(0);
    expect(ahead.every((s) => s.vy > 0)).toBe(true);
    const sum = (shots: typeof back) => shots.reduce((all, s) => all + s.damage, 0);
    expect(sum(ahead)).toBeLessThan(sum(back));
  });
  it('Bočné delá mieria jedným párom na cieľ pred loďou, druhým do strán', () => {
    const tilts = salvo('flank', 8).map((s) => Math.abs(Math.atan2(s.vx, s.vy)));
    expect(tilts.filter((t) => t < 0.2)).toHaveLength(2);
    expect(tilts.filter((t) => t > 0.5)).toHaveLength(2);
  });
});

describe('blesk', () => {
  /** Loď dole v strede s bleskom, bez ďalších zbraní; `mission` 2 má bossa. */
  const armed = (mission: number) => {
    const pilot = newPilot(1);
    pilot.gear = { ...pilot.gear, front: { ...makeItem({ seed: 1 }, 1, 0, 'arc'), id: 900 } };
    const f = newFlight(loadout(pilot), 0, mission, 7);
    f.spawns = [];
    f.ground = [];
    f.hull = f.ship.hull = 1e12;
    f.y = -14.5;
    return f;
  };
  const volleys = (f: Flight, seconds: number) => {
    for (let i = 0; i < seconds * 60; i++) {
      f.y = -14.5;
      step(f, { ...idle, fire: true });
    }
    return f.volleys;
  };
  it('na stroj mimo dosahu nepáli a nemíňa energiu, na blízky áno', () => {
    const f = armed(0);
    f.spawns = newFlight(loadout(newPilot(1)), 0, 0, 7).spawns.slice(0, 1);
    while (!f.enemies.length) step(f, idle);
    const [e] = f.enemies;
    Object.assign(e!, { x: f.x, hp: 1e9, max: 1e9 });
    const at = (y: number) => {
      f.volleys = 0;
      f.energy = f.ship.energy;
      for (let i = 0; i < 60; i++) {
        Object.assign(e!, { x: f.x, y: f.y + y });
        step(f, { ...idle, fire: true });
      }
      return f.volleys;
    };
    expect(at(22)).toBe(0);
    expect(f.energy).toBe(f.ship.energy);
    expect(at(10)).toBeGreaterThan(1);
  });
  it('na bossa dosiahne aj od spodného okraja', () => {
    const f = armed(2);
    f.time = f.bossAt;
    const hp = () => f.enemies.reduce((sum, e) => sum + e.hp, 0);
    volleys(f, 6);
    const before = hp();
    f.volleys = 0;
    expect(volleys(f, 4)).toBeGreaterThan(1);
    expect(hp()).toBeLessThan(before);
  });
});

describe('ciele na zemi', () => {
  /** Jediný cieľ kúsok pred loďou, bez nepriateľov. */
  const over = (kind: TargetKind, mission = 0) => {
    const f = flight([], mission);
    f.spawns = f.spawns.slice(-1);
    const near = {
      id: -1,
      kind,
      x: f.x,
      y: 0,
      at: f.road + 1,
      hp: 5,
      max: 5,
      reload: 9,
      dead: false,
    };
    f.ground = [near];
    return f;
  };
  it('strela cieľ poškodí, ale letí ďalej na nepriateľa', () => {
    const f = over('depot');
    f.ground[0]!.hp = 1e6;
    run(f, 0.8, { fire: true });
    expect(f.ground[0]!.hp).toBeLessThan(1e6);
    const passed = f.shots.filter((s) => s.hit.includes(-1) && !s.dead);
    expect(passed.length).toBeGreaterThan(0);
  });
  it('sklad dá kredity a na zostrely sa nepočíta', () => {
    const f = over('depot');
    run(f, 1, { fire: true });
    expect(f.razed).toBe(1);
    expect(f.kills).toBe(0);
    expect(f.pickups.some((p) => p.kind === 'credits') || f.credits > 0).toBe(true);
  });
  it('po zničení antény nepriatelia chvíľu nestrieľajú, potom zasa áno', () => {
    const f = over('mast');
    run(f, 1, { fire: true });
    expect(f.jam).toBeGreaterThan(2);
    f.spawns.unshift({ at: 0, kind: 'fighter', x: 12, path: 'hover', elite: false });
    f.jam = 6;
    run(f, 5.5);
    expect(f.enemies).toHaveLength(1);
    expect(f.bullets).toHaveLength(0);
    run(f, 3);
    expect(f.bullets.length).toBeGreaterThan(0);
  });
  it('poklop prezradí tajnú misiu', () => {
    const f = over('hatch', 1);
    run(f, 1, { fire: true });
    expect(f.found).toBe('ice-x');
  });
  it('v tichej trhline zbrane mlčia a v srdci Pyry nie je štít', () => {
    const silent = flight([], MISSIONS.length);
    run(silent, 1, { fire: true });
    expect(silent.shots).toHaveLength(0);
    const bare = flight([], MISSIONS.length + 1);
    run(bare, 8);
    expect(bare.shield).toBe(0);
  });
  it('prvé splnenie tajnej misie dá aspoň epický kus', () => {
    const f = flight([], MISSIONS.length + 2);
    f.spawns = [];
    f.enemies = [];
    step(f, idle);
    expect(f.state).toBe('won');
    expect(f.loot).toHaveLength(1);
    expect(f.loot[0]!.rarity).toBeGreaterThanOrEqual(3);
  });
});

describe('trvalé odmeny za tajné misie', () => {
  const rewarded = (secrets: Record<string, number[]>) => {
    const f = newFlight(loadout({ ...newPilot(1), secrets }), 0, 0, 7);
    f.safe = 0;
    return f;
  };
  it('Spiaca trhlina pridá novu', () => {
    expect(rewarded({}).bombs).toBe(2);
    expect(rewarded({ 'ice-x': [] }).bombs).toBe(2);
    expect(rewarded({ 'ice-x': [0] }).bombs).toBe(3);
  });
  it('po zrútení štítu zbrane zosilnejú, ale nie hneď znova', () => {
    const f = rewarded({ 'lava-x': [0, 1] });
    const crash = () => {
      f.safe = 0;
      f.shield = 1;
      f.bullets = [bulletAt(f, 5)];
      step(f, idle);
    };
    crash();
    expect(f.fury).toBe(5);
    run(f, 6);
    crash();
    expect(f.fury).toBeLessThan(0);
    const plain = rewarded({});
    plain.shield = 1;
    plain.bullets = [bulletAt(plain, 5)];
    step(plain, idle);
    expect(plain.fury).toBeLessThan(0);
  });
  it('Zabudnuté sklady zvýšia kredity zo zeme', () => {
    const earned = (secrets: Record<string, number[]>) => {
      const f = rewarded(secrets);
      f.spawns = f.spawns.slice(-1);
      f.ground = [
        { id: -1, kind: 'tank', x: f.x, y: 0, at: 1, hp: 1, max: 1, reload: 9, dead: false },
      ];
      run(f, 0.8, { fire: true });
      return f.credits + f.pickups.reduce((sum, p) => sum + p.value, 0);
    };
    expect(earned({ 'colony-x': [0] })).toBeCloseTo(earned({}) * 1.5);
  });
});

describe('let', () => {
  it('rovnaké semienko a vstup dajú rovnaký priebeh', () => {
    const [a, b] = [flight([], 1), flight([], 1)];
    run(a, 25, { fire: true });
    run(b, 25, { fire: true });
    expect(a).toEqual(b);
  });
  it('zásah berie najprv štít, zvyšok trup', () => {
    const f = flight();
    f.bullets = [bulletAt(f, f.shield + 10)];
    step(f, idle);
    expect(f.shield).toBe(0);
    expect(f.hull).toBeCloseTo(f.ship.hull - 10);
  });
  it('zničená loď prehrá a po prehre sa už nič nezbiera', () => {
    const f = flight();
    f.bullets = [bulletAt(f, 1e6)];
    step(f, idle);
    expect(f.state).toBe('lost');
    f.pickups = [{ kind: 'credits', x: f.x, y: f.y, vx: 0, vy: 0, age: 0, value: 50, dead: false }];
    run(f, 0.5);
    expect(f.credits).toBe(0);
  });
  it('Posledná nádej zachráni raz', () => {
    const f = flight(['lastHope']);
    f.bullets = [bulletAt(f, 1e6)];
    step(f, idle);
    expect(f.state).toBe('flying');
    expect(f.hull).toBeCloseTo(f.ship.hull * 0.4, 0);
    f.safe = 0;
    f.bullets = [bulletAt(f, 1e6)];
    step(f, idle);
    expect(f.state).toBe('lost');
  });
  it('granát zraní aj toho, koho priamo netrafil, ale len v označenom kruhu', () => {
    for (const [off, hit] of [
      [BLAST - 0.3, true],
      [BLAST + 1, false],
    ] as const) {
      const f = flight();
      const shell: Bullet = { ...bulletAt(f, 5), kind: 'shell', x: f.x + off, y: 0, fuse: 1 };
      shell.vy = f.y;
      expect(landing(shell).x).toBeCloseTo(f.x + off);
      expect(landing(shell).y).toBeCloseTo(f.y);
      f.bullets = [shell];
      run(f, 0.9);
      expect(f.shield).toBe(f.ship.shield);
      run(f, 0.2);
      expect(f.bullets).toHaveLength(0);
      expect(f.shield < f.ship.shield).toBe(hit);
    }
  });
  it('veľká strela sa rozpadne do kruhu', () => {
    const f = flight();
    f.bullets = [{ ...bulletAt(f, 5), kind: 'seed', x: 9, y: 5, fuse: 0.5, split: 12 }];
    run(f, 0.6);
    expect(f.bullets.map((b) => b.kind)).toEqual(Array(12).fill('ball'));
  });
  it('raketa sa stáča za loďou a dá sa zostreliť', () => {
    const f = flight();
    const missile: Bullet = {
      ...bulletAt(f, 5),
      kind: 'missile',
      y: f.y + 14,
      vx: 6,
      vy: -6,
      fuse: 4,
    };
    f.bullets = [missile];
    run(f, 0.8);
    expect(missile.vx).toBeLessThan(3);
    Object.assign(missile, { x: f.x, y: f.y + 8, vx: 0, vy: -4 });
    run(f, 0.6, { fire: true });
    expect(missile.dead).toBe(true);
    expect(f.shield).toBe(f.ship.shield);
  });
  it('nova zmaže strely a držané tlačidlo minie len jednu', () => {
    const f = flight();
    f.bullets = [{ ...bulletAt(f, 5), x: 9 }];
    run(f, 1, { bomb: true });
    expect(f.bullets).toHaveLength(0);
    expect(f.bombs).toBe(1);
  });
  it('bez energie sa nestrieľa', () => {
    const f = flight();
    f.ship.energyRegen = 0;
    f.energy = 0;
    run(f, 1, { fire: true });
    expect(f.shots).toHaveLength(0);
  });
  it('boss sa nedá zraniť, kým má časti', () => {
    const f = flight([], 2);
    f.spawns = [];
    f.time = f.bossAt;
    f.y = -11;
    run(f, 0.1);
    const boss = f.enemies.find((e) => e.id === f.boss)!;
    expect(boss.guarded).toBe(true);
    f.ship.stats.damage = 1e6;
    f.x = boss.x;
    f.safe = 60;
    boss.y = 4;
    f.energy = 60;
    run(f, 0.6, { fire: true });
    expect(boss.hp).toBe(boss.max);
    f.enemies.filter((e) => e.parent).forEach((e) => (e.dead = true));
    run(f, 3, { fire: true });
    expect(f.state).toBe('won');
  });
  const boss = (mission: number) => {
    const f = flight([], mission);
    f.spawns = [];
    f.time = f.bossAt;
    f.ground = [];
    run(f, STEP);
    return { f, e: f.enemies.find((one) => one.id === f.boss)! };
  };
  it('každý boss v kampani je iný', () => {
    const all = ALL.flatMap((m) => m.boss ?? []);
    expect(all).toHaveLength(6);
    expect(new Set(all).size).toBe(6);
  });
  it('Dravec najprv ukáže dráhu, potom ňou prefrčí a vráti sa hore', () => {
    const { f, e } = boss(1);
    // Vietor by loď počas čakania odniesol.
    while (e.dive <= 0) {
      f.x = 9;
      run(f, STEP);
    }
    expect(e.goal).toBeCloseTo(9, 0);
    f.x = -15;
    const top = e.y;
    run(f, 1);
    expect(e.y).toBeCloseTo(top, 0);
    expect(e.x).toBeCloseTo(9, 0);
    run(f, 0.8);
    expect(e.y).toBeLessThan(0);
    expect(f.shield).toBe(f.ship.shield);
    run(f, 3);
    expect([e.dead, e.dive < 0, e.y > 5]).toEqual([false, true, true]);
  });
  it('vagóny Konvoja idú za sebou a medzera po zničenom sa zatvorí', () => {
    const { f, e } = boss(4);
    f.safe = 60;
    run(f, 9);
    const wagons = f.enemies.filter((one) => one.parent === e.id);
    expect([wagons.length, e.guarded]).toEqual([5, true]);
    const far = () => Math.hypot(wagons[1]!.x - e.x, wagons[1]!.y - e.y);
    wagons[0]!.dead = true;
    run(f, 2);
    expect(far()).toBeLessThan(4.6);
    wagons.forEach((one) => (one.dead = true));
    run(f, STEP);
    expect(e.guarded).toBe(false);
  });
  it('pláty Orloja zachytia strelu, medzi nimi sa dá trafiť', () => {
    const { f, e } = boss(7);
    f.safe = 60;
    run(f, 5);
    expect(e.guarded).toBe(false);
    const plates = f.enemies.filter((one) => one.parent === e.id);
    for (let i = 0; i < 12 * 60; i++) {
      f.x = e.x;
      f.energy = 60;
      run(f, STEP, { fire: true });
    }
    expect(e.hp).toBeLessThan(e.max);
    expect(plates.some((one) => one.hp < one.max)).toBe(true);
  });
  /** Dva stroje vedľa seba, zasiahne sa len prvý. */
  const pair = (perk?: Perk) => {
    const f = flight(perk ? [perk] : []);
    f.spawns = [-2, 2].map((x) => ({ at: 0, kind: 'tower', x, path: 'down', elite: false }));
    run(f, STEP);
    const [one, two] = f.enemies;
    one!.y = two!.y = 6;
    f.x = one!.x;
    f.y = 2;
    one!.hp = 1;
    run(f, 0.3, { fire: true });
    expect(one!.dead).toBe(true);
    return { f, two: two! };
  };
  it('sada Srdce pece: zničený stroj zraní aj suseda', () => {
    expect(pair().two.hp).toBe(pair().two.max);
    const { two } = pair('chain');
    expect(two.hp).toBeLessThan(two.max);
  });
  it('sada Nočná zmena: nova za zostrely, nad päť nepridá a nič nevezme', () => {
    for (const [bombs, after] of [
      [1, 2],
      [6, 6],
    ]) {
      const f = flight(['reload']);
      f.bombs = bombs!;
      f.charge = PERK.reloadKills - 1;
      f.spawns = [{ at: 0, kind: 'dart', x: 0, path: 'down', elite: false }];
      run(f, STEP);
      Object.assign(f.enemies[0]!, { x: f.x, y: f.y + 5, hp: 1 });
      run(f, 0.5, { fire: true });
      expect([f.bombs, f.charge]).toEqual([after, 0]);
    }
  });
  it('sada Ľadová kôra: úder, ktorý zlomí štít, nezraní trup', () => {
    for (const perks of [[], ['crust']] as Perk[][]) {
      const f = flight(perks);
      f.shield = 1;
      f.bullets = [bulletAt(f, 40)];
      run(f, STEP);
      expect(f.hull < f.ship.hull).toBe(perks.length === 0);
      expect(f.shield).toBeLessThan(1);
    }
  });
  it('sada Roj z Tisy: moduly strieľajú rýchlejšie za rovnakú energiu', () => {
    const shots = (perks: Perk[]) => {
      const f = flight(perks);
      f.ship.gear = { left: { ...makeItem({ seed: 1 }, 1, 0, 'drone') } };
      f.ship.energyRegen = 0;
      f.shield = f.ship.shield;
      f.energy = 60;
      let count = 0;
      for (let i = 0; i < 360; i++) {
        step(f, { ...idle, fire: true });
        count += f.events.filter((one) => one.type === 'shoot').length;
        f.events = [];
      }
      return { count, spent: 60 - f.energy };
    };
    const [plain, quick] = [shots([]), shots(['salvo'])];
    expect(quick.count / plain.count).toBeGreaterThan(1.4);
    expect(quick.spent / plain.spent).toBeLessThan(1.15);
  });
  it('nález výbavy z obrazu nevypadne', () => {
    const f = flight();
    f.x = -14;
    f.y = 9;
    f.pickups = [
      {
        kind: 'item',
        x: 14,
        y: 0,
        vx: 0,
        vy: 0,
        age: 0,
        value: 0,
        item: makeItem({ seed: 1 }, 1, 1),
        dead: false,
      },
    ];
    f.bullets = [];
    f.spawns = [{ at: 1e6, kind: 'dart', x: 0, path: 'down', elite: false }];
    run(f, 20);
    expect(f.pickups).toHaveLength(1);
    f.spawns = [];
    run(f, 3);
    expect(f.loot).toHaveLength(1);
  });
  it('nova zmaže aj strely z mín, ktoré sama zničí', () => {
    const f = flight();
    f.ship.stats.damage = 1000;
    f.spawns = [{ at: 0, kind: 'mine', x: 5, path: 'down', elite: false }];
    run(f, 2);
    expect(f.enemies).toHaveLength(1);
    step(f, { ...idle, bomb: true });
    expect(f.enemies).toHaveLength(0);
    expect(f.bullets).toHaveLength(0);
  });
  it('odrazená strela neublíži', () => {
    const f = flight(['mirror']);
    f.ship.shieldRegen = 0;
    let taken = 0;
    for (let i = 0; i < 300; i++) {
      f.shield = 1000;
      f.shots = [];
      f.bullets = [bulletAt(f, 10)];
      step(f, idle);
      const mirrored = f.shots.length > 0;
      expect(f.shield === 1000).toBe(mirrored);
      if (!mirrored) taken++;
    }
    expect(taken).toBeLessThan(300);
  });
  it('pri nedostatku energie má prednosť predná zbraň', () => {
    const f = flight();
    f.ship.gear = {
      front: makeItem({ seed: 1 }, 1, 0, 'plasma'),
      left: makeItem({ seed: 1 }, 1, 0, 'drone'),
      right: makeItem({ seed: 1 }, 1, 0, 'drone'),
    };
    f.ship.energyRegen = 12;
    f.energy = 0;
    f.shield = f.ship.shield;
    f.spawns = [{ at: 1e6, kind: 'dart', x: 0, path: 'down', elite: false }];
    let plasma = 0;
    for (let i = 0; i < 60 * 60; i++) {
      step(f, { ...idle, fire: true });
      plasma += f.events.filter((e) => e.type === 'shoot' && e.base === 'plasma').length;
      f.events.length = 0;
    }
    expect(plasma).toBeGreaterThan(90);
  });
  it('výbuch spod zeme zraní len toho, kto ostane v kruhu', () => {
    for (const away of [0, 6]) {
      const f = flight([], 3);
      f.vents = [{ x: f.x + away, y: f.y, age: 0, fired: false }];
      run(f, 1);
      expect(f.shield).toBe(f.ship.shield);
      run(f, 0.6);
      expect(f.shield < f.ship.shield).toBe(away === 0);
    }
  });
  it('bránou sa dá preletieť medzerou, inak raz zasiahne', () => {
    for (const away of [0, 8]) {
      const f = flight([], 7);
      f.ship.shieldRegen = 0;
      f.gates = [{ x: f.x + away, y: f.y + 1, hit: false }];
      run(f, 1);
      expect(f.shield < f.ship.shield).toBe(away > 0);
    }
  });
  it('každá misia má vlastnú krajinu', () => {
    const looks = ALL.map((m) => LOOKS[m.id]!);
    expect(new Set(looks.map((l) => `${l.low}${l.liquid}`)).size).toBe(ALL.length);
  });
  it('každá misia sa skončí aj bez jediného výstrelu, ak nemá bossa', () => {
    ALL.forEach((m, i) => {
      if (m.boss) return;
      const f = flight([], i);
      for (let n = 0; n < 200 * 60 && f.state === 'flying'; n++) {
        f.safe = 1;
        step(f, idle);
        f.events.length = 0;
      }
      expect(f.state, m.id).toBe('won');
    });
  });
});
