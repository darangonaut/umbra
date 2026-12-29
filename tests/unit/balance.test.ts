import { expect, it } from 'vitest';
import { price, setCount, SLOTS, type BaseId } from '@/game/items';
import { SET_IDS } from '@/game/stats';
import { SKILLS, campaign, endless, type Style } from '../bot';

const short = (value: number) => `${Math.round(value / 1000)} tis.`;
// Celý výpis kampaní: npm run balance. SEEDS=1,2,3 vyberie kariéry, STYLE=thrifty|story|collector zmení správanie, HELP=0 vypne pomoc po prehrách,
// FRONT=lance dá pilotovi len jeden druh prednej zbrane, FRONT=tail zadnej, FRONT=pod modulov, FRONT=norear žiadnu zadnú.
it.runIf(process.env.BALANCE)('vypíše priebeh kampaní', { timeout: 600_000 }, () => {
  for (const [name, skill] of Object.entries(SKILLS)) {
    if (process.env.BOT && process.env.BOT !== name) continue;
    for (const seed of (process.env.SEEDS ?? '1,2').split(',').map(Number)) {
      const { pilot, log, flights, secrets, sum } = campaign(
        seed,
        skill,
        undefined,
        160,
        undefined,
        {
          style: (process.env.STYLE ?? 'normal') as Style,
          aided: process.env.HELP !== '0',
          ...(process.env.FRONT && { front: process.env.FRONT as BaseId | 'norear' }),
        },
      );
      console.log(
        `\n${name} #${seed}: ${flights} letov, úroveň ${pilot.level}, dohrané ${pilot.done.join('/')}`,
      );
      const most = Math.max(...log.map((l) => l.tries));
      const sets = Math.max(...SET_IDS.map((id) => setCount(pilot.gear, id)));
      const gear = SLOTS.map((s) => pilot.gear[s]).map((it) =>
        it ? `${it.base}${it.rarity}` : '-',
      );
      console.log(
        `  prehry ${sum.deaths}, najviac pokusov ${most}, ${Math.round(sum.minutes)} min, relikt ${(sum.relic / sum.minutes).toFixed(1)}/min, novy ${sum.bomb}`,
      );
      console.log(
        `  kredity ${short(pilot.credits)}, obchod ${short(sum.shop)}, vylepšenia ${short(sum.upgrades)}, prekovanie ${short(sum.forge)}, sada ${sets} (najviac ${sum.sets}), ${gear.join(' ')}, výbava za ${short(Object.values(pilot.gear).reduce((all, it) => all + price(it), 0))}`,
      );
      const bosses = log.filter((l) => l.boss).map((l) => l.boss);
      const average = (all: number[]) => Math.round(all.reduce((a, b) => a + b, 0) / all.length);
      console.log(
        `  boss priemer ${average(bosses)}s najdlhší ${Math.max(...bosses)}s, najnižší trup priemer ${average(log.map((l) => l.hull))}%, zostrely ${average(log.map((l) => l.kills))}%`,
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

// Nekonečný let po celej kampani: npm run balance:endless. FROM=1 zmeria skorší začiatok zo starších uložení.
it.runIf(process.env.ENDLESS)('vypíše nekonečné lety', { timeout: 600_000 }, () => {
  for (const [name, skill] of Object.entries(SKILLS)) {
    if (process.env.BOT && process.env.BOT !== name) continue;
    for (const difficulty of [Number(process.env.FROM ?? 4)])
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
