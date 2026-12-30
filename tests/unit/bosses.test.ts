import { describe, expect, it } from 'vitest';
import { BRICK, SCRIPTED, SPUN, apart, health, type ScriptId } from '@/game/bosses';
import { MISSIONS } from '@/game/campaign';
import { newRun, nextLeg } from '@/game/endless';
import { STEP, VENT, step, type Enemy, type Flight, type Input } from '@/game/flight';
import { newPilot } from '@/game/pilot';
import { BOSS, BOSS_HINT } from '@/ui/texts';
import { SKILLS, autopilot } from '../bot';

const IDLE: Input = { x: 0, y: 0, target: null, fire: false, bomb: false };
function duel(kind: ScriptId, seed = 1) {
  const run = newRun(newPilot(1), seed);
  const f = nextLeg(run, newPilot(1));
  f.mission = { ...f.mission, boss: kind };
  delete f.mission.hazard;
  f.spawns = [];
  f.ground = [];
  f.fences = [];
  f.time = f.bossAt;
  step(f, IDLE);
  const e = f.enemies.find((one) => one.id === f.boss)!;
  return { f, e };
}
/** Loď nič nezraní, aby sa dalo sledovať len správanie. */
function watch(f: Flight, seconds: number, each: () => boolean | void = () => {}) {
  for (let i = 0; i < seconds * 60; i++) {
    f.safe = 9;
    step(f, IDLE);
    if (each()) return true;
  }
  return false;
}
const parts = (f: Flight, e: Enemy) => f.enemies.filter((one) => one.parent === e.id);

describe('bossovia nekonečného letu', () => {
  it('je ich desať, v kampani nie sú a každý má meno aj radu', () => {
    expect(SCRIPTED).toHaveLength(10);
    for (const kind of SCRIPTED) {
      expect(MISSIONS.some((m) => m.boss === kind)).toBe(false);
      expect([BOSS[kind], BOSS_HINT[kind]].every(Boolean), kind).toBe(true);
    }
  });
  it('v nekonečnom lete sa vystriedajú všetci noví aj pôvodní', () => {
    const run = newRun(newPilot(1), 3);
    const seen = new Set<string>();
    for (run.legs = 0; run.legs < 16; run.legs++) seen.add(nextLeg(run, newPilot(1)).mission.boss!);
    expect(seen.size).toBe(16);
  });
  it.each(SCRIPTED)('%s sa dá poraziť a nič po sebe nenechá', (kind) => {
    const { f, e } = duel(kind);
    f.ship.stats.damage = 6;
    f.ship.hull = f.hull = 1e6;
    const fly = autopilot(SKILLS.average);
    while (f.state === 'flying' && f.time < f.bossAt + 200) step(f, fly(f));
    expect(f.state).toBe('won');
    expect(e.dead).toBe(true);
    step(f, IDLE);
    expect([f.enemies.length, f.bullets.length, f.rays.length, f.wall, f.pull]).toEqual([
      0,
      0,
      0,
      null,
      null,
    ]);
  });
  it.each(SCRIPTED)('%s sa pri rovnakom lete správa rovnako', (kind) => {
    const trace = () => {
      const { f, e } = duel(kind, 4);
      watch(f, 12);
      return [e.x, e.y, e.mode, f.bullets.length, f.enemies.length, f.rng.seed];
    };
    expect(trace()).toEqual(trace());
  });

  it('Zberača chránia zbrane, bez nich je chvíľu bezbranný a potom si zoberie ďalšie', () => {
    const { f, e } = duel('collector');
    watch(f, 3);
    expect([parts(f, e).length, e.guarded]).toEqual([2, true]);
    parts(f, e).forEach((arm) => (arm.dead = true));
    watch(f, 0.1);
    expect([e.guarded, parts(f, e).length]).toEqual([false, 0]);
    expect(watch(f, 9, () => e.guarded)).toBe(true);
  });
  it('stena Hradby zraní toho, kto neletí dierou, a cez dieru sa prejde', () => {
    for (const through of [true, false]) {
      const { f, e } = duel('rampart');
      f.hull = f.ship.hull = 1e6;
      e.hp = e.max * 0.6;
      while (e.y > f.y - 3) {
        f.x = e.x + (through ? 0 : BRICK.width * (e.x > 0 ? -1 : 1));
        f.bullets = [];
        step(f, IDLE);
      }
      expect(f.events.some((one) => one.type === 'hurt')).toBe(!through);
    }
  });
  it('Dvojníkovi zoberie štít len výbuch, do ktorého ho hráč navedie', () => {
    const { f, e } = duel('echo');
    watch(f, 2);
    expect(e.guarded).toBe(true);
    const lured = watch(f, 12, () => {
      const vent = f.vents.find((one) => !one.fired);
      if (vent) f.x = -vent.x;
      return !e.guarded;
    });
    expect(lured).toBe(true);
  });
  it('Hlbinár pred vynorením ukáže kruh a pod zemou sa nedá trafiť', () => {
    const { f, e } = duel('borer');
    let warned = 0;
    watch(f, 12, () => {
      if (e.hidden && f.vents.some((v) => v.radius && !v.fired)) warned += STEP;
      return !e.hidden;
    });
    expect(warned).toBeGreaterThan(VENT.warn - 0.1);
    expect(e.hidden).toBe(false);
  });
  it('Dirigentove drony strieľajú len na dobu', () => {
    const { f } = duel('conductor');
    watch(f, 14, () => {
      const beat = f.events.some((one) => one.type === 'beat');
      if (f.bullets.some((b) => b.age <= STEP * 1.5)) expect(beat).toBe(true);
      f.events.length = 0;
    });
  });
  it('Blíženec padne, len keď druhý už leží, inak ho opraví', () => {
    const { f, e } = duel('gemini');
    watch(f, 5);
    f.ship.stats.damage = 1e6;
    const other = parts(f, e)[0]!;
    const strike = (one: Enemy) =>
      watch(f, 10, () => {
        f.x = one.x;
        f.y = one.y - 3;
        f.energy = 99;
        step(f, { ...IDLE, fire: true });
        return one.mode === 1 || one.dead;
      });
    strike(other);
    const first = other.mode === 1 ? other : e;
    expect([first.mode, first.dead, f.state]).toEqual([1, false, 'flying']);
    let warned = 0;
    const mended = watch(f, 9, () => {
      if (f.rays.some((ray) => !ray.live && !ray.mend)) warned += STEP;
      return first.mode === 0;
    });
    expect(mended).toBe(true);
    expect(warned).toBeGreaterThan(SPUN - 0.1);
    expect(health(f, e)).toBeGreaterThan(0.4);
  });
  it('vlákno Tkáča najprv varuje a so zostreleným uzlom zhasne', () => {
    const { f, e } = duel('weaver');
    let warned = 0;
    watch(f, 12, () => {
      if (f.rays.length && !f.rays.some((ray) => ray.live)) warned += STEP;
      return e.links.length > 2;
    });
    expect(warned).toBeGreaterThan(SPUN - 0.1);
    const knot = parts(f, e).find((one) => one.goal === 1)!;
    knot.dead = true;
    watch(f, STEP * 2);
    expect(e.links.some(({ a, b }) => a === 1 || b === 1)).toBe(false);
  });
  it('Magnet ťahá loď k sebe a kým má šrot, nedá sa zraniť', () => {
    const { f, e } = duel('magnet');
    watch(f, 2.2);
    const from = f.y;
    watch(f, 1.5);
    expect(f.y).toBeGreaterThan(from + 2);
    expect(e.guarded).toBe(true);
    expect(watch(f, 9, () => !e.guarded)).toBe(true);
  });
  it('zostrelený kus Roja chýba a jadro sa dá trafiť hneď', () => {
    const { f, e } = duel('swarm');
    watch(f, 3);
    const before = parts(f, e).length;
    parts(f, e)[0]!.dead = true;
    watch(f, 6);
    expect([parts(f, e).length, e.guarded]).toEqual([before - 1, false]);
  });
  it('strely Bezčasu zastanú, dajú sa zostreliť a potom letia na hráča', () => {
    const { f } = duel('timeless');
    f.x = 20;
    expect(watch(f, 9, () => f.bullets.some((b) => b.held))).toBe(true);
    const still = f.bullets.map((b) => [b.x, b.y]);
    watch(f, 1);
    expect(f.bullets.map((b) => [b.x, b.y])).toEqual(still);
    const b = f.bullets.find((one) => one.y > f.y + 2)!;
    f.x = b.x;
    f.y = b.y - 2;
    for (let i = 0; i < 30; i++) step(f, { ...IDLE, fire: true });
    expect(b.dead).toBe(true);
    expect(watch(f, 4, () => f.bullets.length > 0 && f.bullets.every((one) => !one.held))).toBe(
      true,
    );
  });
  it('vzdialenosť od lasera', () => {
    const ray = { x1: 0, y1: 0, x2: 10, y2: 0, live: true };
    expect([apart(ray, 5, 3), apart(ray, 13, 4)]).toEqual([3, 5]);
  });
});
