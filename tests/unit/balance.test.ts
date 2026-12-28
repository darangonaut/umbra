import { expect, it } from 'vitest';
import { SKILLS, campaign } from '../bot';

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
