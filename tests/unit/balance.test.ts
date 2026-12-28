import { expect, it } from 'vitest';
import { SKILLS, campaign, endless } from '../bot';

// Celý výpis kampaní: npm run balance
it.runIf(process.env.BALANCE)('vypíše priebeh kampaní', { timeout: 600_000 }, () => {
  for (const [name, skill] of Object.entries(SKILLS)) {
    if (process.env.BOT && process.env.BOT !== name) continue;
    for (const seed of [1, 2]) {
      const { pilot, log, flights, secrets } = campaign(seed, skill);
      console.log(
        `\n${name} #${seed}: ${flights} letov, úroveň ${pilot.level}, dohrané ${pilot.done.join('/')}`,
      );
      console.log(secrets.join(' | '));
      for (let d = 0; d < 4; d++)
        console.log(
          log
            .filter((l) => l.difficulty === d)
            .map(
              (l) =>
                `${l.mission + 1}:×${l.tries} L${l.level} ${l.hull}% ${l.time}s${l.boss ? ` b${l.boss}` : ''} k${l.kills}`,
            )
            .join(' | '),
        );
    }
  }
  expect(true).toBe(true);
});

// Nekonečný let po Matke na Normálnej a po celej kampani: npm run balance:endless
it.runIf(process.env.ENDLESS)('vypíše nekonečné lety', { timeout: 600_000 }, () => {
  for (const [name, skill] of Object.entries(SKILLS)) {
    if (process.env.BOT && process.env.BOT !== name) continue;
    for (const difficulty of process.env.FROM ? [+process.env.FROM] : [1, 4])
      for (const seed of [1, 2]) {
        const { pilot } = campaign(seed, skill, undefined, 160, { difficulty, mission: 0 });
        const runs = [1, 2, 3, 4].map((n) => {
          const { level, credits } = pilot;
          const { run, time, longest, stuck } = endless(pilot, seed * 10 + n, skill);
          return `${run.legs}${stuck ? ' ČAS' : ''} ${Math.round(time / 60)}min/${Math.round(longest)}s L${level}→${pilot.level} +${Math.round((100 * (pilot.credits - credits)) / (credits + 1000))}%`;
        });
        console.log(
          `${name} po ${difficulty === 1 ? 'Normálnej' : 'Priepasti'} #${seed}: ${runs.join(' | ')}`,
        );
      }
  }
  expect(true).toBe(true);
});
