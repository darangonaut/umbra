import { describe, expect, it } from 'vitest';
import { MISSIONS } from '@/game/campaign';
import { land, newRun, nextLeg } from '@/game/endless';
import { newFlight, step, type Flight, type Input } from '@/game/flight';
import { loadout, newPilot, settle } from '@/game/pilot';
import { MAX_TIER, RELIC, RELIC_IDS, TROPHY_FROM, relicTier, type RelicId } from '@/game/relics';
import { migrate } from '@/ui/save';

const idle: Input = { x: 0, y: 0, target: null, fire: false, bomb: false };
const run = (f: Flight, seconds: number, input: Partial<Input> = {}) => {
  for (let i = 0; i < Math.round(seconds * 60); i++) step(f, { ...idle, ...input });
};
/** Let s reliktom, kde čaká len jeden nehybný odolný stroj pred loďou. */
function flight(id: RelicId, ahead = 8) {
  const pilot = { ...newPilot(1), relic: id, done: [9, 0, 0, 0] };
  const f = newFlight(loadout(pilot), 0, 0, 7);
  while (!f.enemies.length) run(f, 0.1);
  f.enemies = f.enemies.slice(0, 1);
  f.spawns = f.spawns.slice(-1).map((s) => ({ ...s, at: 1e6 }));
  f.bullets = [];
  f.safe = 0;
  const e = f.enemies[0]!;
  Object.assign(e, { x: f.x, y: f.y + ahead, hp: 1e6, max: 1e6 });
  return { f, e };
}
const bullet = (f: Flight, dx: number, dy: number) =>
  f.bullets.push({
    kind: 'ball',
    age: 0,
    fuse: Infinity,
    split: 0,
    x: f.x + dx,
    y: f.y + dy,
    vx: 0,
    vy: -4,
    radius: 0.3,
    damage: 5,
    grazed: false,
    dead: false,
  });

describe('relikty', () => {
  it('každý boss má svoj relikt a každá obťažnosť ho zosilní', () => {
    expect(MISSIONS.flatMap((m) => m.boss ?? []).sort()).toEqual([...RELIC_IDS].sort());
    const pilot = newPilot(1);
    expect(relicTier(pilot, 'mother')).toBe(0);
    pilot.trophies = ['mother'];
    expect(relicTier(pilot, 'mother')).toBe(0);
    pilot.done = [9, 9, 9, 9];
    expect(relicTier(pilot, 'mother')).toBe(MAX_TIER);
  });
  it('prvý porazený boss relikt rovno nasadí, ďalší ho nevymení', () => {
    const pilot = newPilot(1);
    const win = (mission: number) =>
      settle(pilot, {
        won: true,
        difficulty: 0,
        mission,
        xp: 0,
        credits: 0,
        loot: [],
        kills: 0,
        total: 0,
        found: null,
      });
    win(0);
    expect(pilot.relic).toBeNull();
    win(1);
    win(2);
    const first = MISSIONS.slice(0, 3).find((m) => m.boss)!.boss;
    expect(pilot.relic).toBe(first);
  });
  it('starší postup dostane relikty za už porazených bossov', () => {
    const old = { ...newPilot(1), version: 3, done: [9, 0, 0, 0] } as Record<string, unknown>;
    delete old.relic;
    delete old.trophies;
    const now = migrate(old)!;
    expect(now.relic).toBe('talon');
    expect(relicTier(now, 'mother')).toBe(1);
  });
  it('po použití sa nabíja a podržané tlačidlo ho nespustí znova', () => {
    const { f } = flight('orloj');
    run(f, 0.1, { relic: true });
    expect(f.relic).toBeLessThan(0.05);
    expect(f.bubble).toBeGreaterThan(2);
    f.relic = 1;
    f.bubble = 0;
    run(f, 0.1, { relic: true });
    expect(f.bubble).toBe(0);
  });
  it('Pazúr preletí skrz stroj, zraní ho a lodi sa nič nestane', () => {
    const { f, e } = flight('talon', 6);
    // Stroj sa drží svojej dráhy, preto sa pod neho postaví loď.
    run(f, 1 / 60);
    [f.x, f.y] = [e.x, e.y - 6];
    const { hull, y } = f;
    run(f, RELIC.talon.time + 0.05, { relic: true, y: 1 });
    expect(f.y).toBeGreaterThan(y + 4);
    expect(e.hp).toBeLessThan(1e6);
    expect(f.hull).toBe(hull);
  });
  it('Ľadové jadro vráti blízke strely, vzdialené nechá', () => {
    const { f } = flight('icebreaker', 14);
    bullet(f, 2, 2);
    bullet(f, 0, 20);
    run(f, 1 / 60, { relic: true });
    expect(f.bullets.length).toBe(1);
    expect(f.shots.filter((s) => s.kind === 'mirror').length).toBe(1);
  });
  it('Spriahlo pripojí tri vagóny, ktoré strieľajú a potom zmiznú', () => {
    const { f, e } = flight('convoy');
    run(f, 1, { relic: true });
    expect(f.allies.length).toBe(3);
    expect(e.hp).toBeLessThan(1e6);
    run(f, RELIC.convoy.time(1));
    expect(f.allies.length).toBe(0);
  });
  it('Žeravá pec páli, len kým hráč drží tlačidlo, a zvyšok nabitia ostane', () => {
    const { f, e } = flight('smelter');
    run(f, 0.5, { relic: true });
    expect(f.forging).toBe(true);
    expect(e.hp).toBeLessThan(1e6);
    run(f, 0.1);
    expect(f.forging).toBe(false);
    expect(f.relic).toBeGreaterThan(0.7);
  });
  it('Materské znamenie prevedie slabý stroj, bossa nie', () => {
    const { f, e } = flight('mother');
    Object.assign(e, { kind: 'fighter' });
    run(f, 1 / 60, { relic: true });
    expect(f.enemies).not.toContain(e);
    expect(f.allies.map((a) => a.kind)).toEqual(['fighter', 'dart']);
    const other = flight('mother');
    Object.assign(other.e, { kind: 'mother' });
    run(other.f, 1 / 60, { relic: true });
    expect(other.f.enemies).toContain(other.e);
  });
  it('v nekonečnom lete ho zosilní až boss od šiesteho úseku', () => {
    const pilot = { ...newPilot(1), done: [9, 0, 0, 0] };
    const run = newRun(pilot, 5);
    for (let leg = 1; leg <= TROPHY_FROM; leg++) {
      const f = nextLeg(run, pilot);
      f.mission.boss = RELIC_IDS[leg % 6]!;
      f.state = 'won';
      land(run, pilot, f);
      expect(pilot.trophies.length).toBe(leg < TROPHY_FROM ? 0 : 1);
    }
    expect(run.trophy).toBe(pilot.trophies[0]);
  });
  it('noví bossovia nekonečného letu relikt nemajú, nič nezosilnia', () => {
    const pilot = { ...newPilot(1), done: [9, 0, 0, 0] };
    const run = newRun(pilot, 5);
    run.legs = TROPHY_FROM;
    const f = nextLeg(run, pilot);
    f.mission.boss = 'swarm';
    f.state = 'won';
    land(run, pilot, f);
    expect([run.trophy, pilot.trophies]).toEqual([null, []]);
  });
});
