import { describe, expect, it } from 'vitest';
import { MISSIONS } from '@/game/campaign';
import {
  LEGEND,
  MOD,
  MYTHIC_FROM,
  SURE,
  PAINT_LEGS,
  endlessOpen,
  land,
  newRun,
  nextLeg,
  offers,
  type ModId,
} from '@/game/endless';
import {
  FIELD,
  STEP,
  add,
  bulletPower,
  enemyHp,
  step,
  type Flight,
  type Input,
} from '@/game/flight';
import { newPilot } from '@/game/pilot';

const IDLE: Input = { x: 0, y: 0, target: null, fire: true, bomb: false };
const veteran = () => {
  const pilot = newPilot(1);
  pilot.done = [MISSIONS.length, 0, 0, 0];
  return pilot;
};
const won = (f: Flight) => Object.assign(f, { state: 'won' as const });

describe('nekonečný let', () => {
  it('otvorí sa až po kampani na všetkých obťažnostiach', () => {
    const all = MISSIONS.length;
    expect(endlessOpen(veteran())).toBe(false);
    expect(endlessOpen({ done: [all, all, all, all - 1], endless: 0 })).toBe(false);
    expect(endlessOpen({ done: [all, all, all, all], endless: 0 })).toBe(true);
  });
  it('komu sa otvoril ešte po Normálnej a má rekord, tomu ostane', () => {
    expect(endlessOpen({ ...veteran(), endless: 1 })).toBe(true);
  });
  it('každý úsek má bossa, je ťažší a bossovia ani krajina sa hneď neopakujú', () => {
    const pilot = veteran();
    const run = newRun(pilot, 5);
    let before: Flight | null = null;
    for (let i = 0; i < 12; i++) {
      const f = nextLeg(run, pilot);
      expect(f.mission.boss).toBeTruthy();
      expect(f.total).toBeGreaterThan(20);
      if (before) {
        expect(f.threat).toBeGreaterThan(before.threat);
        expect(f.mission.id).not.toBe(before.mission.id);
        expect(f.mission.boss).not.toBe(before.mission.boss);
      }
      land(run, pilot, won(f));
      before = f;
    }
  });
  it('každý úsek má navyše plot, delá alebo mínové pole a zakaždým iné', () => {
    const pilot = veteran();
    const seen = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      const run = newRun(pilot, seed);
      let before = '';
      for (run.legs = 0; run.legs < 8; run.legs++) {
        const f = nextLeg(run, pilot);
        // Matka má v kampani ploty aj delá, chýbajú jej len míny.
        if (f.mission.id !== 'colony-3') expect(run.extra).not.toBe(before);
        before = run.extra;
        seen.add(`${f.mission.id} ${run.extra}`);
        if (run.extra === 'mine')
          expect(f.spawns.filter((s) => s.kind === 'mine').length).toBeGreaterThan(20);
        else
          expect(f.ground.filter((t) => t.kind === run.extra).length, f.mission.id).toBeGreaterThan(
            1,
          );
        // Ploty idú za sebou s odstupom a nikdy nie spolu s bránami.
        const fences = f.fences.map((one) => one.at).sort((a, b) => a - b);
        fences.forEach((at, i) => i && expect(at - fences[i - 1]!).toBeGreaterThan(5));
        if (f.mission.hazard?.kind === 'gates') expect(fences).toHaveLength(0);
      }
    }
    // Aj tichá krajina bez cieľov na zemi.
    expect(seen).toContain('ice-x plant');
  });
  it('boss aj jeho časti s úsekmi rastú viac než ostatné stroje', () => {
    const pilot = veteran();
    const at = (legs: number, kind: 'talon' | 'wasp' | 'pylon', path: 'part' | 'sine') => {
      const f = nextLeg({ ...newRun(pilot, 5), legs }, pilot);
      return add(f, kind, 0, 5, path, false).max / enemyHp(f.threat);
    };
    expect(at(8, 'talon', 'part') / at(0, 'talon', 'part')).toBeCloseTo(3);
    expect(at(8, 'pylon', 'part') / at(0, 'pylon', 'part')).toBeCloseTo(3);
    expect(at(8, 'wasp', 'sine') / at(0, 'wasp', 'sine')).toBeCloseTo(1);
  });
  it('poškodenie nepriateľov rastie stále, ale ďaleko v lete pomalšie', () => {
    const pilot = veteran();
    const power = (legs: number) => bulletPower(nextLeg({ ...newRun(pilot, 5), legs }, pilot));
    const early = power(3) / power(2);
    const late = power(13) / power(12);
    expect(late).toBeGreaterThan(1.05);
    expect(early).toBeGreaterThan(late * 1.1);
  });
  it('korisť sa pripíše po každom úseku a prehra ju nevezme', () => {
    const pilot = veteran();
    const run = newRun(pilot, 5);
    const { credits } = pilot;
    land(run, pilot, Object.assign(won(nextLeg(run, pilot)), { credits: 500 }));
    const after = pilot.credits;
    expect(after).toBeGreaterThan(credits + 500);
    land(run, pilot, Object.assign(nextLeg(run, pilot), { state: 'lost' as const, credits: 70 }));
    expect(pilot.credits).toBe(after + 70);
    expect([run.legs, pilot.endless]).toEqual([1, 1]);
    expect(pilot.done).toEqual([MISSIONS.length, 0, 0, 0]);
  });
  it('poškodenie sa prenáša, po bossovi sa opraví len časť', () => {
    const pilot = veteran();
    const run = newRun(pilot, 5);
    const f = won(nextLeg(run, pilot));
    f.hull = f.ship.hull * 0.2;
    land(run, pilot, f);
    const next = nextLeg(run, pilot);
    expect(next.hull / next.ship.hull).toBeCloseTo(0.55);
    expect(next.bombs).toBe(f.bombs + 1);
  });
  it('míľniky dajú náter a legendárny kus len prvý raz', () => {
    const pilot = veteran();
    const legends = () => {
      const run = newRun(pilot, 5);
      for (let i = 0; i < PAINT_LEGS.moss; i++) land(run, pilot, won(nextLeg(run, pilot)));
      return run.loot.filter((one) => one.rarity === 4).length;
    };
    expect(LEGEND).toBeLessThan(PAINT_LEGS.moss);
    expect(legends()).toBe(1);
    expect(pilot.paint).toBe('moss');
    pilot.paint = 'plain';
    expect(legends()).toBe(0);
    expect(pilot.paint).toBe('plain');
  });
  it('mýtický kus padá až od štvrtého úseku, hlbšie častejšie, a za dvanásty prvý raz určite', () => {
    const found = Array.from({ length: 14 }, () => 0);
    for (let seed = 0; seed < 150; seed++) {
      const pilot = veteran();
      pilot.endless = seed ? 99 : 0;
      const run = newRun(pilot, seed * 77);
      for (let leg = 1; leg <= 13; leg++) {
        run.legs = leg - 1;
        const f = nextLeg(run, pilot);
        land(run, pilot, won(f));
        if (run.mythic) found[leg]!++;
        if (!seed && leg === SURE) expect(run.mythic?.rarity).toBe(5);
      }
    }
    expect(found.slice(0, MYTHIC_FROM)).toEqual([0, 0, 0, 0]);
    expect(found[MYTHIC_FROM]).toBeGreaterThan(3);
    expect(found[12]! + found[13]!).toBeGreaterThan((found[5]! + found[6]!) * 1.8);
  });
  it('každá úprava let naozaj zmení a pilotovi neostane', () => {
    const pilot = veteran();
    const shape = (mods: ModId[]) => {
      const run = { ...newRun(pilot, 5), mods, legs: 1, bombs: 1 };
      const f = nextLeg(run, pilot);
      land(run, veteran(), won(f));
      return JSON.stringify([
        f.rules,
        { ...f.ship, perks: [...f.ship.perks] },
        run.bombs,
        run.hull,
      ]);
    };
    const plain = shape([]);
    for (const id of Object.keys(MOD) as ModId[]) expect(shape([id]), id).not.toBe(plain);
    expect(shape([])).toBe(plain);
  });
  it('ponúkne tri rôzne úpravy a jednorazovú druhýkrát nie', () => {
    const pilot = veteran();
    const run = newRun(pilot, 5);
    run.mods = ['ricochet', 'medic', 'twin'];
    for (let i = 0; i < 50; i++) {
      const three = offers(run, pilot);
      expect(new Set(three).size).toBe(3);
      expect(three.some((id) => run.mods.includes(id))).toBe(false);
    }
  });
  it('odrazená strela sa vráti do poľa, bez úpravy zmizne', () => {
    const back = (mods: ModId[]) => {
      const pilot = veteran();
      const f = nextLeg({ ...newRun(pilot, 5), mods }, pilot);
      f.spawns = [];
      f.ground = [];
      let seen = false;
      for (let t = 0; t < 3; t += STEP) {
        step(f, IDLE);
        seen ||= f.shots.some((s) => s.vy < 0 && Math.abs(s.y) < FIELD.y);
      }
      return seen;
    };
    expect(back(['ricochet'])).toBe(true);
    expect(back([])).toBe(false);
  });
});
