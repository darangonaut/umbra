import { SETS, SET_IDS, type Stat } from '@/game/stats';
import { migrate } from '@/ui/save';
import { describe, expect, it } from 'vitest';
import { ALL, MISSIONS, SECRETS, hostOf, threat } from '@/game/campaign';
import {
  reforgePrice,
  BASE_IDS,
  LEGENDARY,
  MYTHIC,
  SLOTS,
  advice,
  kindOf,
  mainValue,
  outgrow,
  makeItem,
  maxPower,
  price,
  rating,
  rollRarity,
  sellPrice,
  spec,
  upgradePrice,
  type Item,
} from '@/game/items';
import { MASTERIES, masteryProblem, pointsAt } from '@/game/masteries';
import {
  HELP,
  help,
  reforge,
  reset,
  BAG,
  MAX_LEVEL,
  buy,
  difficultyOpen,
  equip,
  frontier,
  gainXp,
  learn,
  lock,
  loadout,
  mark,
  missionDone,
  missionOpen,
  newPilot,
  sell,
  settle,
  upgrade,
  xpNeeded,
} from '@/game/pilot';
import { BASE, MISSION, masteryText } from '@/ui/texts';

describe('úrovne', () => {
  it('končia na sto a ďalšie skúsenosti nič nepokazia', () => {
    const pilot = newPilot(1);
    gainXp(pilot, 1e12);
    expect(pilot.level).toBe(MAX_LEVEL);
    expect(gainXp(pilot, 1e12)).toBe(0);
    expect(pilot.xp).toBe(0);
  });
  it('zvyšok skúseností sa prenesie do ďalšej úrovne', () => {
    const pilot = newPilot(1);
    expect(gainXp(pilot, xpNeeded(1) + 5)).toBe(1);
    expect(pilot).toMatchObject({ level: 2, xp: 5 });
  });
  it('každá úroveň loď posilní', () => {
    const pilot = newPilot(1);
    const before = loadout(pilot);
    pilot.level = 2;
    const after = loadout(pilot);
    expect(after.hull).toBeGreaterThan(before.hull);
    expect(after.stats.damage).toBeGreaterThan(before.stats.damage);
  });
});

describe('masteries', () => {
  const id = (branch: string, row: number, i = 0) => `${branch}-${row}-${i}`;
  it('bod je na úrovni 3 a potom na každej piatej, spolu 21', () => {
    expect([1, 2, 3, 4, 5, 10, 100].map(pointsAt)).toEqual([0, 0, 1, 1, 2, 3, 21]);
  });
  it('tretia vetva sa neotvorí', () => {
    expect(masteryProblem([id('weapons', 0), id('defense', 0)], 100, id('tech', 0))).toBe(
      'branches',
    );
  });
  it('rad potrebuje schopnosť nad sebou aj úroveň', () => {
    expect(masteryProblem([], 100, id('weapons', 1))).toBe('previous');
    expect(masteryProblem([id('weapons', 0)], 9, id('weapons', 1))).toBe('level');
    expect(masteryProblem([id('weapons', 0)], 10, id('weapons', 1))).toBeNull();
  });
  it('z posledného radu ide len jedna, aj naprieč vetvami', () => {
    const path = (b: string) => [0, 1, 2, 3, 4].map((r) => id(b, r));
    const taken = [...path('weapons'), ...path('tech'), id('weapons', 5)];
    expect(masteryProblem(taken, 100, id('weapons', 5, 1))).toBe('top');
    expect(masteryProblem(taken, 100, id('tech', 5))).toBe('top');
  });
  it('bez voľného bodu sa nič nenaučí', () => {
    const pilot = newPilot(1);
    expect(learn(pilot, id('weapons', 0))).toBe(false);
    pilot.level = 3;
    expect(learn(pilot, id('weapons', 0))).toBe(true);
    expect(learn(pilot, id('weapons', 0, 1))).toBe(false);
  });
  it('každá má názov a text', () => {
    for (const one of MASTERIES)
      for (const part of masteryText(one)) expect(part, one.id).toBeTruthy();
  });
});

describe('výbava a obchod', () => {
  it('kúpa a predaj nikdy nezarobia', () => {
    const pilot = newPilot(1);
    pilot.credits = 1000;
    const item = pilot.stock[0]!;
    expect(sellPrice(item)).toBeLessThan(price(item));
    expect(buy(pilot, item.id)).toBe(true);
    expect(buy(pilot, item.id)).toBe(false);
    expect(sell(pilot, item.id)).toBe(true);
    expect(pilot.credits).toBeLessThan(1000);
  });
  it('bez peňazí sa nekúpi ani nevylepší', () => {
    const pilot = newPilot(1);
    pilot.credits = 0;
    expect(buy(pilot, pilot.stock[0]!.id)).toBe(false);
    expect(upgrade(pilot, pilot.gear.front!.id)).toBe(false);
  });
  it('kus sa namontuje len tam, kam patrí, a starý sa vráti do skladu', () => {
    const pilot = newPilot(1);
    const old = pilot.gear.front!;
    pilot.bag = [{ ...makeItem({ seed: 5 }, 3, 2, 'fan'), id: 900 }];
    expect(equip(pilot, 900, 'shield')).toBe(false);
    expect(equip(pilot, 900, 'front')).toBe(true);
    expect(pilot.gear.front!.id).toBe(900);
    expect(pilot.bag).toEqual([old]);
  });
  it('vzácnosť určuje počet vlastností a tie sa neopakujú', () => {
    const rng = { seed: 9 };
    for (let i = 0; i < 300; i++) {
      const rarity = (i % 6) as 0;
      const item = makeItem(rng, 1 + (i % 100), rarity);
      expect(new Set(item.affixes.map((a) => a.stat)).size).toBe(rarity);
      expect(Boolean(item.special)).toBe(item.rarity >= LEGENDARY);
      if (item.rarity === MYTHIC) expect(item.set).toBeDefined();
      if (item.rarity < LEGENDARY) expect(item.set).toBeUndefined();
    }
  });
  it('mýtický kus nepadne v kampani ani v obchode a vylepší sa ďalej než ostatné', () => {
    const rng = { seed: 4 };
    for (let i = 0; i < 5000; i++) expect(rollRarity(rng, 20)).toBeLessThan(MYTHIC);
    const pilot = newPilot(1);
    pilot.credits = 1e12;
    pilot.bag = [
      { ...makeItem(rng, 10, 5), id: 900 },
      { ...makeItem(rng, 10, 4), id: 901 },
    ];
    for (let i = 0; i < 30; i++) for (const id of [900, 901]) upgrade(pilot, id);
    expect(pilot.bag.map((one) => one.power)).toEqual([30, 10]);
  });
  it('mýtický kus sa od +15 vylepšuje bez konca, ale stále drahšie a len o málo', () => {
    const at = (power: number) => ({ ...makeItem({ seed: 3 }, 100, 5, 'pulse'), power });
    expect(maxPower(at(15))).toBe(Infinity);
    const gain = (power: number) => mainValue(at(power + 1)) - mainValue(at(power));
    const cost = (power: number) => upgradePrice(at(power));
    for (let power = 15; power < 60; power++) {
      expect(gain(power)).toBeGreaterThan(0);
      expect(gain(power)).toBeLessThan(gain(14) / 3);
      expect(cost(power)).toBeGreaterThan(cost(power - 1) * 1.3);
      expect(sellPrice(at(power + 1)) - sellPrice(at(power))).toBeLessThan(cost(power) / 10);
    }
    // Desať stupňov navyše má byť cieľ na veľa letov, nie skok v sile.
    expect(mainValue(at(25)) / mainValue(at(15))).toBeLessThan(1.12);
  });
  it('prekovanie zmení len vybranú vlastnosť a stojí kredity', () => {
    const pilot = newPilot(1);
    const item = { ...makeItem(pilot.rng, 30, 3, 'pulse'), id: 900 };
    pilot.bag = [item];
    const before = structuredClone(item.affixes);
    pilot.credits = reforgePrice(item) - 1;
    expect(reforge(pilot, 900, 1)).toBe(false);
    expect(item.affixes).toEqual(before);
    pilot.credits++;
    expect(reforge(pilot, 900, 1)).toBe(true);
    expect(pilot.credits).toBe(0);
    expect([item.affixes[0], item.affixes[2]]).toEqual([before[0], before[2]]);
    expect(before.map((one) => one.stat)).not.toContain(item.affixes[1]!.stat);
    pilot.credits = 1e9;
    expect(reforge(pilot, 900, 3)).toBe(false);
  });
  it('kus so všetkými vlastnosťami si prekovaním druhy nechá', () => {
    const pilot = newPilot(1);
    const item = { ...makeItem(pilot.rng, 100, 5, 'veil'), id: 900 };
    pilot.bag = [item];
    pilot.credits = 1e9;
    for (let i = 0; i < 20; i++) reforge(pilot, 900, i % 5);
    expect(new Set(item.affixes.map((one) => one.stat)).size).toBe(5);
  });
  it('legendárny kus vždy patrí do sady, epický sa do nej dá zaradiť', () => {
    const pilot = newPilot(1);
    const item = { ...makeItem(pilot.rng, 30, 4), id: 900 };
    const epic = { ...makeItem(pilot.rng, 30, 3), id: 901 };
    const rare = { ...makeItem(pilot.rng, 30, 2), id: 902 };
    pilot.bag = [item, epic, rare];
    pilot.credits = 1e9;
    expect(item.set).toBeDefined();
    const other = SET_IDS.find((id) => id !== item.set)!;
    expect(reset(pilot, 900, other)).toBe(true);
    expect(item.set).toBe(other);
    expect(reset(pilot, 900, other)).toBe(false);
    expect(epic.set).toBeUndefined();
    expect(reset(pilot, 901, other)).toBe(true);
    expect(reset(pilot, 902, other)).toBe(false);
  });
  it('sada dá bonus pri dvoch a správanie pri štyroch kusoch', () => {
    for (const set of SET_IDS) {
      const [stat, value] = Object.entries(SETS[set].two)[0] as [Stat, number];
      const at = (count: number) => {
        const pilot = newPilot(1);
        SLOTS.slice(0, count).forEach((slot) => {
          const base = BASE_IDS.find((one) => spec(one).kind === kindOf(slot))!;
          pilot.gear[slot] = { ...makeItem({ seed: 1 }, 5, 0, base), set };
        });
        const { stats, perks } = loadout(pilot);
        return [Math.round(stats[stat] * 1000), perks.has(SETS[set].four)];
      };
      const none = at(1)[0] as number;
      expect(at(1)[1]).toBe(false);
      expect(at(2)).toEqual([none + value * 1000, false]);
      expect(at(4)).toEqual([none + value * 1000, true]);
    }
  });
  it('každý typ výbavy má miesto na lodi a text', () => {
    for (const base of BASE_IDS) {
      expect(SLOTS.some((slot) => kindOf(slot) === spec(base).kind)).toBe(true);
      expect(BASE[base]).toBeDefined();
    }
  });
  it('plný sklad predá najslabší kus, nie nový legendárny', () => {
    const pilot = newPilot(1);
    pilot.bag = Array.from({ length: BAG }, (_, i) => ({
      ...makeItem({ seed: i }, 1, 0),
      id: 1000 + i,
    }));
    const { credits } = pilot;
    const { sold } = settle(pilot, {
      won: false,
      difficulty: 0,
      mission: 0,
      xp: 0,
      credits: 0,
      kills: 0,
      total: 0,
      found: null,
      loot: [makeItem({ seed: 1 }, 5, 4)],
    });
    expect(sold.map((one) => one.rarity)).toEqual([0]);
    expect(pilot.bag.some((one) => one.rarity === 4)).toBe(true);
    expect(pilot.bag).toHaveLength(BAG);
    expect(pilot.credits).toBeGreaterThan(credits);
  });
  it('silnejší generátor podľa rozhrania dáva naozaj viac prúdu', () => {
    const rng = { seed: 3 };
    const pilot = newPilot(1);
    const reactors = Array.from({ length: 40 }, (_, i) => ({
      ...makeItem(rng, 1 + i * 2, (i % 4) as 0, 'reactor'),
      power: i % 6,
      affixes: [],
    }));
    const flow = (generator: (typeof reactors)[0]) =>
      loadout({ ...pilot, gear: { generator } }).energyRegen;
    const byRating = [...reactors].sort((a, b) => rating(a) - rating(b)).map(flow);
    byRating.slice(1).forEach((value, i) => expect(value).toBeGreaterThan(byRating[i]! * 0.99));
  });
  it('plný sklad nepredá kus lepší bez vylepšení ani legendárny, radšej pretečie', () => {
    const pilot = newPilot(1);
    const gun = (
      id: number,
      level: number,
      rarity: 0 | 1 | 4 = 0,
      base: 'pulse' | 'fan' = 'pulse',
    ) => ({
      ...makeItem({ seed: 4 }, level, rarity, base),
      id,
    });
    const many = (count: number, make: (i: number) => Item) =>
      Array.from({ length: count }, (_, i) => make(i));
    const end = (loot: Item[]) =>
      settle(pilot, {
        won: false,
        difficulty: 0,
        mission: 0,
        xp: 0,
        credits: 0,
        kills: 0,
        total: 0,
        found: null,
        loot,
      }).sold;
    pilot.gear.front = { ...gun(900, 50), power: 10 };
    const good = [gun(1, 55), gun(2, 55)];
    // Lepšie bez vylepšení sú najmenej vzácne, a predsa odíde vzácnejší slabší kus.
    pilot.bag = [
      ...good,
      gun(3, 20, 4),
      ...many(BAG - 3, (i) => gun(100 + i, 30 + (i ? 1 : 0), 1)),
    ];
    expect(end([gun(0, 60, 0, 'fan')]).map((one) => one.id)).toEqual([100]);
    // Tretí rovnaký kus už značku nemá.
    expect(mark(pilot, pilot.bag[0]!)).toBe('base');
    expect(end([gun(0, 55)]).map((one) => [one.rarity, one.level])).toEqual([[0, 55]]);
    expect(pilot.bag.slice(0, 3).map((one) => one.id)).toEqual([1, 2, 3]);
    // Nie je čo predať: sklad pretečie.
    pilot.bag = [...good, ...many(BAG - 2, (i) => ({ ...gun(100 + i, 30), locked: true }))];
    expect(end([gun(0, 60, 0, 'fan')])).toEqual([]);
    expect(pilot.bag).toHaveLength(BAG + 1);
    // Samotné legendárne nad miesto skladu sa predávajú ďalej, od najslabšieho.
    pilot.bag = many(BAG + 1, (i) => gun(2000 + i, i ? 40 : 35, 4));
    expect(end([]).map((one) => one.id)).toEqual([2000]);
  });
  it('zamknutý kus sa nepredá ručne ani pri plnom sklade, po odomknutí áno', () => {
    const pilot = newPilot(1);
    const rng = { seed: 3 };
    // Loď má na každom mieste silnejší kus, inak by sklad nemal čo predať.
    for (const [i, base] of (
      ['pulse', 'tail', 'drone', 'drone', 'veil', 'reactor', 'falcon'] as const
    ).entries())
      pilot.gear[SLOTS[i]!] = { ...makeItem(rng, 60, 3, base), id: 700 + i };
    pilot.bag = Array.from({ length: BAG }, (_, i) => ({ ...makeItem(rng, 9, 1), id: 500 + i }));
    // Najslabší zo všetkých, inak by išiel preč ako prvý.
    pilot.bag[0] = { ...makeItem(rng, 1, 0), id: 500 };
    lock(pilot, 500);
    expect(sell(pilot, 500)).toBe(false);
    const loot = [makeItem(rng, 9, 2)];
    const { sold } = settle(pilot, {
      won: false,
      difficulty: 0,
      mission: 0,
      xp: 0,
      credits: 0,
      loot,
      kills: 0,
      total: 0,
      found: null,
    });
    expect(sold).toHaveLength(1);
    expect(pilot.bag).toHaveLength(BAG);
    expect(pilot.bag.some((one) => one.id === 500)).toBe(true);
    lock(pilot, 500);
    expect(sell(pilot, 500)).toBe(true);
  });
  it('prázdny odlet tovar nevymení, výhra áno', () => {
    const pilot = newPilot(1);
    const { stock } = pilot;
    const report = {
      difficulty: 0,
      mission: 0,
      xp: 0,
      credits: 0,
      loot: [],
      kills: 0,
      total: 0,
      found: null,
    };
    settle(pilot, { ...report, won: false });
    expect(pilot.stock).toBe(stock);
    settle(pilot, { ...report, won: true });
    expect(pilot.stock).not.toBe(stock);
  });
});

describe('rady a odmeny', () => {
  const item = (base: 'pulse' | 'arc' | 'fan', level: number, id = 1) => ({
    ...makeItem({ seed: 4 }, level, 0, base),
    id,
  });
  it('šípka nikdy neodporučí iný druh zbrane ani menšie hlavné číslo', () => {
    expect(advice(undefined, item('arc', 1))).toBe('better');
    expect(advice(item('pulse', 5), item('pulse', 9))).toBe('better');
    expect(advice(item('pulse', 5), item('arc', 9))).toBe('other');
    expect(advice(item('pulse', 5), item('fan', 2))).toBeNull();
  });
  it('nález lepší len bez vylepšení dostane vlastnú radu, rovnaký alebo horší žiadnu', () => {
    const now = { ...item('pulse', 50), power: 10 };
    expect(rating(item('pulse', 55))).toBeLessThan(rating(now));
    expect(advice(now, item('pulse', 55))).toBe('base');
    expect(advice(now, item('arc', 55))).toBe('base');
    expect(advice(now, item('pulse', 50))).toBeNull();
    expect(advice(now, item('pulse', 45))).toBeNull();
  });
  it('čerstvý mýtický kus poradí ako rastúci a povie, kedy a za koľko prekoná namontovaný', () => {
    const at = (rarity: 3 | 5, level: number, power: number) => ({
      ...makeItem({ seed: 3 }, level, rarity, 'pulse'),
      power,
    });
    const now = at(3, 100, 10);
    const fresh = at(5, 100, 0);
    expect(advice(now, fresh)).toBe('grows');
    const { power, cost } = outgrow(now, fresh)!;
    expect(rating({ ...fresh, power })).toBeGreaterThan(rating(now));
    expect(rating({ ...fresh, power: power - 1 })).toBeLessThanOrEqual(rating(now));
    const pilot = { ...newPilot(1), credits: cost, bag: [{ ...fresh, id: 900 }] };
    while (upgrade(pilot, 900));
    expect([pilot.bag[0]!.power, pilot.credits]).toEqual([power, 0]);
    // Obyčajný slabší kus ani mýtický z dávnej úrovne sa neponúkajú.
    expect(advice(now, at(3, 100, 0))).toBeNull();
    expect(advice(now, at(5, 40, 0))).toBeNull();
    expect(advice(at(5, 100, 12), fresh)).toBeNull();
  });
  it('splnená misia dá pri opakovaní menej a zostrely sa oplatia', () => {
    const pilot = newPilot(1);
    const report = { won: true, difficulty: 0, mission: 0, xp: 0, credits: 0, loot: [], total: 50 };
    const gain = (kills: number) => {
      const before = pilot.credits;
      settle(pilot, { ...report, kills, found: null });
      return pilot.credits - before;
    };
    const first = gain(0);
    expect(gain(0)).toBeLessThan(first * 0.4);
    expect(gain(50)).toBeGreaterThan(gain(35));
  });
});

describe('kampaň', () => {
  it('každá obťažnosť pridá vlny v čase misie', () => {
    for (const m of ALL)
      for (const waves of m.harder) {
        expect(waves.length, m.id).toBeGreaterThan(1);
        const last = Math.max(...m.waves.map((w) => w.at));
        for (const w of waves) expect(w.at, m.id).toBeLessThanOrEqual(last);
      }
  });
  const win = (pilot: ReturnType<typeof newPilot>, difficulty: number, mission: number) =>
    settle(pilot, {
      won: true,
      difficulty,
      mission,
      xp: 0,
      credits: 0,
      loot: [],
      kills: 0,
      total: 0,
      found: null,
    });
  it('misie sa otvárajú po poradí, obťažnosť po celej kampani', () => {
    const pilot = newPilot(1);
    expect(missionOpen(pilot, 0, 0)).toBe(true);
    expect(missionOpen(pilot, 0, 1)).toBe(false);
    MISSIONS.forEach((_, i) => {
      expect(difficultyOpen(pilot, 1)).toBe(false);
      win(pilot, 0, i);
    });
    expect(difficultyOpen(pilot, 1)).toBe(true);
    expect(frontier(pilot)).toEqual({ difficulty: 1, mission: 0 });
  });
  it('tajná misia sa otvorí po nájdení poklopu a splnení misie, v ktorej je, a kampaň neposunie', () => {
    const pilot = newPilot(1);
    const secret = MISSIONS.length;
    const host = hostOf(secret);
    for (let i = 0; i < host; i++) win(pilot, 0, i);
    settle(pilot, {
      won: false,
      difficulty: 0,
      mission: host,
      xp: 0,
      credits: 0,
      loot: [],
      kills: 0,
      total: 0,
      found: SECRETS[0]!.id,
    });
    expect(missionOpen(pilot, 0, secret)).toBe(false);
    win(pilot, 0, host);
    expect(missionOpen(pilot, 0, secret)).toBe(true);
    expect(missionOpen(pilot, 0, secret + 1)).toBe(false);
    win(pilot, 0, secret);
    expect(missionDone(pilot, 0, secret)).toBe(true);
    expect(missionDone(pilot, 1, secret)).toBe(false);
    expect(pilot.done).toEqual([host + 1, 0, 0, 0]);
  });
  it('pomoc príde po tretej prehre v tej istej misii a výhra ju zruší', () => {
    const pilot = newPilot(1);
    const end = (won: boolean, mission: number, lost = !won) =>
      settle(pilot, {
        won,
        lost,
        difficulty: 0,
        mission,
        xp: 0,
        credits: 0,
        loot: [],
        kills: 0,
        total: 0,
        found: null,
      });
    end(false, 0);
    end(false, 0);
    // Predčasný návrat nie je prehra.
    end(false, 0, false);
    expect(help(pilot, 0, 0)).toBe(0);
    end(false, 0);
    expect(help(pilot, 0, 0)).toBe(HELP.first);
    expect(help(pilot, 1, 0)).toBe(0);
    for (let i = 0; i < 40; i++) end(false, 0);
    expect(help(pilot, 0, 0)).toBe(HELP.most);
    end(true, 0);
    expect(help(pilot, 0, 0)).toBe(0);
  });
  it('starší uložený postup sa prevedie a nič nestratí', () => {
    const old = { ...newPilot(1), version: 1, level: 42, done: [9, 3, 0, 0], secrets: undefined };
    const saved = JSON.parse(JSON.stringify(old));
    const now = {
      ...saved,
      version: 6,
      career: 0,
      endless: 0,
      relic: 'talon',
      trophies: [],
      losses: {},
    };
    expect(migrate(saved)).toEqual({ ...now, secrets: {}, paint: 'plain' });
    const secrets = Object.fromEntries(SECRETS.map((one) => [one.id, [0]]));
    expect(migrate({ ...saved, version: 2, secrets })).toEqual({
      ...now,
      secrets,
      paint: 'violet',
    });
    expect(migrate(null)).toBeNull();
    expect(migrate({ version: 99 })).toBeNull();
  });
  it('zopakovanie staršej misie postup nevráti', () => {
    const pilot = newPilot(1);
    win(pilot, 0, 0);
    win(pilot, 0, 1);
    win(pilot, 0, 0);
    expect(pilot.done[0]).toBe(2);
  });
  it('prehra nechá skúsenosti a kredity, misiu nesplní', () => {
    const pilot = newPilot(1);
    settle(pilot, {
      won: false,
      difficulty: 0,
      mission: 0,
      xp: 10,
      credits: 50,
      loot: [],
      kills: 0,
      total: 0,
      found: null,
    });
    expect(pilot).toMatchObject({ xp: 10, credits: 200, done: [0, 0, 0, 0] });
  });
  it('nepriatelia siahajú od úrovne 1 po 99 a každá misia má text', () => {
    expect(threat(0, 0)).toBe(1);
    expect(threat(3, 8)).toBe(99);
    for (const m of ALL) expect(MISSION[m.id]).toBeDefined();
  });
});
