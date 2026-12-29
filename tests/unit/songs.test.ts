import { describe, expect, it } from 'vitest';
import { ALL, MISSIONS } from '@/game/campaign';
import { newFlight, step } from '@/game/flight';
import { loadout, newPilot } from '@/game/pilot';
import { MOOD, SONGS, phrase, newMood, settleMood, crowd, type Song } from '@/audio/songs';
import { SKILLS, autopilot, campaign } from '../bot';

const songs = Object.entries(SONGS) as [string, Song][];

describe('skladby', () => {
  it('každá misia má vlastnú a žiadne dve nemajú rovnaké tempo ani melódiu', () => {
    for (const { id } of ALL) expect(Object.keys(SONGS)).toContain(id);
    const flown = songs.filter(([id]) => id !== 'hangar').map(([, song]) => song);
    expect(new Set(flown.map((s) => s.tempo)).size).toBe(flown.length);
    expect(new Set(flown.map((s) => s.lead.join())).size).toBe(flown.length);
  });
  it.each(songs)('%s má zápis v celých taktoch', (_, song) => {
    const bar = song.kick.length;
    expect([12, 16]).toContain(bar);
    for (const line of [song.bass, song.snare, song.hat, ...song.lead])
      expect(line === '................' ? bar : line.length).toBe(bar);
  });
  it('číta aj dvojciferné tóny', () => {
    expect(phrase('7.11..9.')).toEqual([7, null, 11, null, null, null, 9, null]);
  });
});

describe('napätie', () => {
  const flight = () => newFlight(loadout(newPilot(1)), 0, 0, 7);
  it('prázdna obrazovka je pokoj, boss plný boj', () => {
    const f = flight();
    expect(crowd(f)).toBe(0);
    f.enemies = [{ kind: 'talon', y: 5 }] as typeof f.enemies;
    expect(crowd(f)).toBe(Infinity);
  });
  it('hudba ide hore hneď a dolu až po chvíli ticha', () => {
    const mood = newMood();
    settleMood(mood, Infinity, 1);
    const top = mood.heat;
    expect(top).toBeGreaterThan(0.5);
    for (let t = 0; t < MOOD.hold - 0.2; t += 0.1) settleMood(mood, 0, 0.1);
    expect(mood.heat).toBe(top);
    for (let t = 0; t < 4; t += 0.1) settleMood(mood, 0, 0.1);
    expect(mood.heat).toBe(0);
  });
  it.each([0, 3])(
    'na obťažnosti %i sa hudba v misiách utišuje aj rozbieha',
    { timeout: 30_000 },
    (difficulty) => {
      let pilot = newPilot(1);
      for (const [index, { id }] of ALL.entries()) {
        // Na Ľahkej presne taká loď, s akou sa k misii príde; na Priepasti už stačí hotová.
        if (index === 0 || (!difficulty && index < MISSIONS.length))
          pilot = campaign(1, SKILLS.average, undefined, 160, {
            difficulty: difficulty && 4,
            mission: difficulty ? 0 : index,
          }).pilot;
        const heats: number[] = [];
        // Jeden let kolíše o desiatky percent podľa náhody a výbavy.
        for (const seed of [7, 8, 9]) {
          const f = newFlight(loadout(pilot), difficulty, index, seed);
          f.hull = f.ship.hull = 1e9;
          const fly = autopilot(SKILLS.average);
          const mood = newMood();
          while (f.state === 'flying' && !f.boss && f.time < 200) {
            step(f, fly(f));
            f.events.length = 0;
            settleMood(mood, crowd(f), 1 / 60);
            // Úvod je tichý vždy, meria sa až to, čo príde po ňom.
            if (f.time > 8) heats.push(mood.heat);
          }
        }
        const share = (test: (heat: number) => boolean) =>
          Math.round((100 * heats.filter(test).length) / heats.length);
        const [calm, hot] = [share((h) => h < 0.2), share((h) => h > 0.6)];
        if (process.env.HEAT) console.log(id, difficulty, 'pokoj', calm, 'boj', hot, '%');
        expect(Math.max(...heats), id).toBeGreaterThan(0.6);
        expect(Math.min(...heats), id).toBeLessThan(0.3);
        expect(hot, id).toBeLessThan(80);
      }
    },
  );
});
