import type { EnemyKind, PathId } from './enemies';

export const WORLDS = ['ice', 'lava', 'colony'] as const;
export type WorldId = (typeof WORLDS)[number];

export interface Wave {
  at: number;
  kind: EnemyKind;
  count: number;
  /** Odstup medzi kusmi v sekundách. */
  gap: number;
  /** Rozostup do strán; pri nule letia za sebou. */
  spread: number;
  x: number;
  path: PathId;
  /** Vždy silnejší kus s korisťou. */
  elite?: boolean;
}
export interface Mission {
  id: string;
  world: WorldId;
  waves: Wave[];
  /** Čo k vlnám pridá Ťažká, Peklo a Priepasť. */
  harder: [Wave[], Wave[], Wave[]];
  boss?: EnemyKind;
  /** Čo má Zberač na ramenách: zbrane bossov, ktorých hráč už stretol. */
  spoils?: EnemyKind[];
  hazard?: Hazard;
  ground: Site[];
  /** Tajná misia: kde je poklop, ktorý ju otvorí, čím je iná a koľkonásobok kreditov dáva. */
  secret?: { host: string; rule: Rule; prize: number };
}
/**
 * Pravidlo tajnej misie: `silent` vypne zbrane, `bare` vypne štít a zdvojnásobí zbrane,
 * `plunder` strojnásobí kredity zo zeme.
 */
export type Rule = 'silent' | 'bare' | 'plunder';
/**
 * Nádrž vybuchne, sklad má kredity, anténa po zničení umlčí nepriateľov, poklop vedie do tajnej misie,
 * elektráreň napája laserový plot kúsok za sebou a delo páli, kým stojí.
 */
export const TARGETS = ['tank', 'depot', 'mast', 'hatch', 'plant', 'gun'] as const;
export type TargetKind = (typeof TARGETS)[number];
/** Cieľ na zemi: kedy ho loď míňa (časť misie 0 až 1, ako `sights` v krajine) a kde naprieč poľom. */
export type Site = [at: number, kind: TargetKind, x: number];
/** Prekážka krajiny: vietor znáša loď aj strely, výbuchy spod zeme a brány s medzerou sa opakujú. */
export type Hazard = { kind: 'wind' } | { kind: 'vents' | 'gates'; every: number };

type Extra = Partial<Omit<Wave, 'at' | 'kind' | 'count'>>;
const w = (at: number, kind: EnemyKind, count = 1, extra: Extra = {}): Wave => ({
  at,
  kind,
  count,
  gap: 0.35,
  spread: 0,
  x: 0,
  path: 'down',
  ...extra,
});
/** Rovnaká vlna zľava aj sprava. */
const both = (at: number, kind: EnemyKind, count: number, x: number, extra: Extra = {}): Wave[] => [
  w(at, kind, count, { x: -x, ...extra }),
  w(at, kind, count, { x, ...extra }),
];
const row = (at: number, kind: EnemyKind, count: number, spread: number, extra: Extra = {}) =>
  w(at, kind, count, { gap: 0, spread, ...extra });

/** Mínové pole: rady sa striedajú, takže sa cez ne dá prekľučkovať. */
export const field = (at: number, rows: number): Wave[] =>
  Array.from({ length: rows }, (_, i) => row(at + i * 1.5, 'mine', 4 + (i % 2), 8));

export const MISSIONS: Mission[] = [
  {
    id: 'ice-1',
    world: 'ice',
    waves: [
      w(1.5, 'dart', 5, { x: -7, path: 'sine' }),
      w(5, 'dart', 5, { x: 7, path: 'sine' }),
      row(9, 'fighter', 2, 12, { path: 'hover' }),
      row(15, 'dart', 5, 4),
      ...both(20, 'fighter', 1, 14, { path: 'flank' }),
      w(26, 'dart', 8, { path: 'loopLeft', gap: 0.25 }),
      w(32, 'dart', 8, { path: 'loopRight', gap: 0.25 }),
      row(39, 'tower', 2, 16),
      row(43, 'fighter', 3, 7, { path: 'hover' }),
      ...both(52, 'dart', 6, 10, { path: 'sine' }),
      row(59, 'mine', 4, 7),
      row(66, 'fighter', 4, 6, { path: 'hover' }),
      w(74, 'dart', 14, { path: 'sine', gap: 0.2 }),
      w(80, 'gunship', 1, { path: 'hover', elite: true }),
      ...both(82, 'fighter', 2, 14, { path: 'flank', gap: 1.5 }),
    ],
    ground: [
      [0.24, 'tank', 9],
      [0.25, 'depot', 6],
      [0.33, 'gun', -8],
      [0.52, 'mast', 9],
      [0.6, 'depot', -9],
      [0.61, 'tank', -6],
      [0.69, 'gun', 7],
      [0.9, 'depot', -10],
    ],
    harder: [
      [row(30, 'sniper', 2, 16, { path: 'hover' }), w(48, 'wasp', 5, { spread: 5, gap: 0.5 })],
      [row(24, 'warden', 1, 0, { path: 'dash' }), row(70, 'rock', 6, 5)],
      [w(36, 'carrier', 1, { path: 'hover' }), row(78, 'spinner', 2, 16, { path: 'dash' })],
    ],
  },
  {
    id: 'ice-2',
    world: 'ice',
    hazard: { kind: 'wind' },
    waves: [
      ...both(3, 'dart', 6, 9, { path: 'sine' }),
      row(9, 'tower', 3, 9),
      row(13, 'fighter', 3, 8, { path: 'hover' }),
      // Prvé míny v hre sú riedke; začiatočníka tu plné pole stálo pol trupu.
      row(17, 'mine', 3, 14),
      w(21, 'wasp', 4, { spread: 6, gap: 0.6 }),
      row(28, 'rock', 4, 7),
      w(32, 'dart', 10, { path: 'loopLeft', gap: 0.22 }),
      row(39, 'gunship', 1, 0, { path: 'hover' }),
      ...both(42, 'wasp', 3, 11, { gap: 0.8 }),
      ...field(48, 3),
      row(55, 'tower', 2, 20),
      w(57, 'dart', 12, { path: 'loopRight', gap: 0.2 }),
      ...both(64, 'fighter', 3, 14, { path: 'flank', gap: 0.8 }),
      row(74, 'rock', 5, 6),
      row(78, 'gunship', 2, 12, { path: 'dash' }),
      w(90, 'wasp', 8, { spread: 3.5, gap: 0.4 }),
      w(97, 'gunship', 1, { path: 'hover', elite: true }),
      ...both(99, 'dart', 8, 11, { path: 'sine', gap: 0.3 }),
    ],
    ground: [
      [0.12, 'depot', -8],
      [0.32, 'tank', -9],
      [0.33, 'depot', -6],
      [0.44, 'mast', 10],
      [0.62, 'hatch', 14],
      [0.66, 'tank', 3],
      [0.67, 'depot', 6],
      [0.9, 'depot', 6],
    ],
    harder: [
      [
        ...field(17, 3),
        row(24, 'sniper', 2, 18, { path: 'hover' }),
        row(70, 'bomber', 2, 10, { path: 'cross' }),
      ],
      [
        row(46, 'spinner', 1, 0, { path: 'dash' }),
        ...both(86, 'fighter', 4, 14, { path: 'flank', gap: 0.6 }),
      ],
      [row(18, 'mine', 7, 5), row(60, 'warden', 2, 14, { path: 'hover' })],
    ],
    boss: 'talon',
  },
  {
    id: 'ice-3',
    world: 'ice',
    hazard: { kind: 'vents', every: 6 },
    waves: [
      w(3, 'wasp', 5, { spread: 5, gap: 0.5 }),
      row(9, 'fighter', 4, 6, { path: 'hover' }),
      row(18, 'tower', 3, 10),
      w(21, 'dart', 12, { path: 'sine', gap: 0.2 }),
      row(28, 'sniper', 2, 14, { path: 'hover' }),
      row(36, 'mine', 5, 6),
      ...both(41, 'dart', 8, 8, { path: 'sine', gap: 0.25 }),
      row(48, 'gunship', 2, 13, { path: 'hover' }),
      w(58, 'wasp', 6, { spread: 4, gap: 0.4 }),
      w(66, 'fighter', 1, { path: 'hover', elite: true }),
    ],
    ground: [
      [0.12, 'tank', 8],
      [0.13, 'tank', 11],
      [0.42, 'depot', -5],
      [0.5, 'mast', 9],
      [0.56, 'tank', -9],
      [0.57, 'depot', -12],
      [0.85, 'depot', 4],
    ],
    harder: [
      [
        ...both(14, 'fighter', 2, 14, { path: 'flank', gap: 0.8 }),
        row(54, 'spinner', 1, 0, { path: 'dash' }),
      ],
      [row(33, 'bomber', 3, 8, { path: 'cross' }), w(62, 'carrier', 1, { path: 'hover' })],
      [row(24, 'warden', 2, 16, { path: 'dash' }), w(45, 'wasp', 8, { spread: 3.5, gap: 0.35 })],
    ],
    boss: 'icebreaker',
  },
  {
    id: 'lava-1',
    world: 'lava',
    hazard: { kind: 'vents', every: 4 },
    waves: [
      row(3, 'rock', 5, 6),
      ...both(7, 'dart', 7, 10, { path: 'sine', gap: 0.25 }),
      row(14, 'bomber', 2, 12, { path: 'cross' }),
      ...both(21, 'fighter', 3, 14, { path: 'flank', gap: 0.7 }),
      row(29, 'tower', 4, 7),
      w(33, 'wasp', 7, { spread: 4, gap: 0.4 }),
      row(41, 'sniper', 2, 12, { path: 'hover' }),
      row(45, 'rock', 6, 5),
      row(52, 'spinner', 1, 0, { path: 'hover' }),
      ...both(55, 'dart', 8, 11, { path: 'sine', gap: 0.25 }),
      row(66, 'bomber', 3, 8, { path: 'cross' }),
      row(73, 'gunship', 2, 12, { path: 'dash' }),
      w(84, 'dart', 16, { path: 'loopLeft', gap: 0.17 }),
      w(91, 'spinner', 1, { path: 'hover', elite: true }),
      row(94, 'fighter', 2, 20, { path: 'hover' }),
    ],
    ground: [
      [0.1, 'depot', -9],
      [0.3, 'tank', 2],
      [0.31, 'tank', -1],
      [0.4, 'mast', 10],
      [0.62, 'depot', 8],
      [0.63, 'tank', 5],
      [0.66, 'mast', -8],
      [0.9, 'depot', -7],
    ],
    harder: [
      [w(26, 'hauler', 3, { path: 'cross', gap: 1.4 }), row(61, 'warden', 1, 0, { path: 'dash' })],
      [row(37, 'mine', 7, 5), row(80, 'sniper', 3, 10, { path: 'hover' })],
      [
        w(48, 'carrier', 2, { spread: 14, gap: 0, path: 'hover' }),
        ...both(88, 'fighter', 4, 14, { path: 'flank', gap: 0.6 }),
      ],
    ],
  },
  {
    id: 'lava-2',
    world: 'lava',
    waves: [
      w(3, 'carrier', 1, { path: 'hover' }),
      ...both(12, 'wasp', 4, 10, { gap: 0.6 }),
      w(16, 'hauler', 3, { path: 'cross', gap: 1.6 }),
      row(20, 'mine', 6, 5),
      row(25, 'sniper', 3, 9, { path: 'hover' }),
      row(35, 'tower', 4, 7),
      w(38, 'dart', 14, { path: 'loopRight', gap: 0.18 }),
      row(45, 'gunship', 2, 14, { path: 'hover' }),
      row(48, 'bomber', 2, 10, { path: 'cross' }),
      w(54, 'hauler', 4, { path: 'cross', gap: 1.4 }),
      row(58, 'rock', 7, 4.5),
      row(63, 'spinner', 2, 14, { path: 'dash' }),
      ...both(74, 'dart', 9, 9, { path: 'sine', gap: 0.2 }),
      w(82, 'carrier', 1, { path: 'hover' }),
      ...both(85, 'fighter', 3, 14, { path: 'flank', gap: 0.7 }),
      w(90, 'hauler', 5, { path: 'cross', gap: 1.2 }),
      w(97, 'gunship', 1, { path: 'hover', elite: true }),
      w(98, 'wasp', 8, { spread: 3.5, gap: 0.5 }),
    ],
    ground: [
      [0.1, 'tank', -6],
      [0.11, 'depot', -9],
      [0.16, 'depot', 5],
      [0.21, 'gun', -7],
      [0.35, 'gun', 7],
      [0.42, 'mast', 4],
      [0.5, 'tank', -10],
      [0.505, 'gun', -3.5],
      [0.51, 'tank', -7],
      [0.52, 'depot', -4],
      [0.61, 'hatch', -16],
      [0.68, 'depot', 7],
      [0.69, 'gun', 3],
      [0.9, 'tank', 5],
      [0.91, 'depot', 2],
    ],
    harder: [
      [
        ...both(30, 'fighter', 3, 14, { path: 'flank', gap: 0.7 }),
        row(70, 'warden', 1, 0, { path: 'dash' }),
      ],
      [row(42, 'spinner', 2, 18, { path: 'dash' }), row(79, 'mine', 8, 4.5)],
      [
        w(22, 'gunship', 1, { path: 'dash', elite: true }),
        row(94, 'sniper', 4, 8, { path: 'hover' }),
      ],
    ],
    boss: 'convoy',
  },
  {
    id: 'lava-3',
    world: 'lava',
    hazard: { kind: 'vents', every: 2.6 },
    waves: [
      row(3, 'fighter', 5, 5.5, { path: 'hover' }),
      ...both(11, 'dart', 9, 8, { path: 'sine', gap: 0.2 }),
      row(18, 'spinner', 1, 0, { path: 'hover' }),
      row(21, 'sniper', 2, 18, { path: 'hover' }),
      row(32, 'mine', 6, 5),
      row(36, 'bomber', 3, 8, { path: 'cross' }),
      w(43, 'carrier', 1, { path: 'hover' }),
      w(46, 'wasp', 8, { spread: 3.5, gap: 0.4 }),
      row(57, 'tower', 4, 7),
      row(61, 'gunship', 2, 12, { path: 'dash' }),
      w(72, 'bomber', 1, { path: 'cross', elite: true }),
    ],
    ground: [
      [0.12, 'tank', -8],
      [0.13, 'depot', -5],
      [0.22, 'mast', 7],
      [0.32, 'plant', -9],
      [0.48, 'tank', -9],
      [0.49, 'tank', -6],
      [0.6, 'depot', 9],
      [0.61, 'tank', 6],
      [0.72, 'plant', 8],
    ],
    harder: [
      [
        ...both(26, 'fighter', 3, 14, { path: 'flank', gap: 0.7 }),
        row(52, 'spinner', 2, 16, { path: 'dash' }),
      ],
      [row(40, 'warden', 1, 0, { path: 'dash' }), w(66, 'wasp', 10, { spread: 2.8, gap: 0.3 })],
      [
        w(14, 'gunship', 1, { path: 'dash', elite: true }),
        row(68, 'sniper', 3, 10, { path: 'hover' }),
      ],
    ],
    boss: 'smelter',
  },
  {
    id: 'colony-1',
    world: 'colony',
    waves: [
      row(3, 'tower', 4, 7),
      ...both(6, 'dart', 10, 11, { path: 'sine', gap: 0.2 }),
      row(13, 'sniper', 3, 9, { path: 'hover' }),
      w(22, 'wasp', 8, { spread: 3.5, gap: 0.35 }),
      row(29, 'warden', 1, 0, { path: 'hover' }),
      ...both(32, 'fighter', 3, 14, { path: 'flank', gap: 0.7 }),
      row(42, 'tower', 5, 6),
      row(45, 'bomber', 3, 8, { path: 'cross' }),
      row(53, 'spinner', 2, 14, { path: 'hover' }),
      w(56, 'dart', 16, { path: 'loopLeft', gap: 0.16 }),
      row(67, 'warden', 2, 13, { path: 'hover' }),
      row(70, 'mine', 6, 5),
      row(80, 'gunship', 3, 9, { path: 'dash' }),
      w(94, 'warden', 1, { path: 'hover', elite: true }),
      ...both(95, 'wasp', 5, 9, { gap: 0.6 }),
    ],
    ground: [
      [0.1, 'depot', 7],
      [0.11, 'tank', 4],
      [0.16, 'plant', -6],
      [0.2, 'mast', -9],
      [0.3, 'hatch', -15],
      [0.34, 'plant', -9],
      [0.48, 'plant', 8],
      [0.54, 'tank', 7],
      [0.55, 'depot', 10],
      [0.62, 'depot', -6],
      [0.68, 'mast', 12],
      [0.74, 'plant', 5],
      [0.86, 'plant', -8],
      [0.9, 'depot', 4],
    ],
    harder: [
      [
        ...both(18, 'fighter', 3, 14, { path: 'flank', gap: 0.7 }),
        w(62, 'carrier', 1, { path: 'hover' }),
      ],
      [row(38, 'spinner', 2, 18, { path: 'dash' }), row(76, 'rock', 8, 4.5)],
      [row(48, 'gunship', 2, 16, { path: 'dash' }), row(88, 'sniper', 4, 8, { path: 'hover' })],
    ],
  },
  {
    id: 'colony-2',
    world: 'colony',
    hazard: { kind: 'gates', every: 13 },
    waves: [
      row(3, 'carrier', 2, 14, { path: 'hover' }),
      row(14, 'sniper', 3, 10, { path: 'hover' }),
      w(17, 'dart', 16, { path: 'loopRight', gap: 0.16 }),
      row(27, 'tower', 5, 6),
      row(30, 'spinner', 2, 12, { path: 'dash' }),
      ...both(42, 'wasp', 6, 8, { gap: 0.4 }),
      row(49, 'warden', 2, 12, { path: 'hover' }),
      row(52, 'bomber', 3, 8, { path: 'cross' }),
      ...field(61, 4),
      row(67, 'gunship', 3, 9, { path: 'hover' }),
      ...both(79, 'dart', 12, 10, { path: 'sine', gap: 0.17 }),
      w(86, 'carrier', 1, { path: 'hover' }),
      row(89, 'sniper', 2, 16, { path: 'hover' }),
      row(99, 'spinner', 1, 0, { path: 'hover', elite: true }),
      ...both(101, 'fighter', 4, 14, { path: 'flank', gap: 0.7 }),
    ],
    ground: [
      [0.12, 'tank', -6],
      [0.13, 'depot', -9],
      [0.24, 'mast', 8],
      [0.3, 'depot', 3],
      [0.6, 'tank', 8],
      [0.61, 'depot', 11],
      [0.68, 'mast', -7],
      [0.74, 'depot', -2],
      [0.95, 'depot', -8],
    ],
    harder: [
      [
        ...both(22, 'fighter', 4, 14, { path: 'flank', gap: 0.6 }),
        row(74, 'spinner', 1, 0, { path: 'dash' }),
      ],
      [row(38, 'gunship', 2, 16, { path: 'dash' }), w(94, 'wasp', 10, { spread: 2.8, gap: 0.3 })],
      [
        w(58, 'warden', 1, { path: 'dash', elite: true }),
        row(83, 'bomber', 4, 7, { path: 'cross' }),
      ],
    ],
    boss: 'orloj',
  },
  {
    id: 'colony-3',
    world: 'colony',
    waves: [
      ...both(3, 'dart', 12, 9, { path: 'sine', gap: 0.17 }),
      row(9, 'warden', 2, 13, { path: 'hover' }),
      row(13, 'sniper', 2, 8, { path: 'hover' }),
      w(24, 'wasp', 10, { spread: 2.8, gap: 0.3 }),
      row(31, 'gunship', 3, 9, { path: 'hover' }),
      row(43, 'spinner', 2, 14, { path: 'dash' }),
      row(46, 'bomber', 3, 8, { path: 'cross' }),
      w(57, 'carrier', 2, { spread: 14, gap: 0, path: 'hover' }),
      row(68, 'tower', 5, 6),
      w(72, 'warden', 1, { path: 'hover', elite: true }),
    ],
    ground: [
      [0.12, 'depot', -8],
      [0.13, 'tank', -5],
      [0.18, 'plant', 7],
      [0.26, 'mast', 6],
      [0.33, 'depot', -10],
      [0.4, 'plant', -8],
      [0.45, 'gun', 3],
      [0.57, 'plant', -6],
      [0.64, 'tank', -4],
      [0.65, 'tank', -7],
      [0.72, 'depot', 8],
      [0.78, 'plant', -5],
      [0.83, 'gun', 9],
    ],
    harder: [
      [
        ...both(20, 'fighter', 4, 14, { path: 'flank', gap: 0.6 }),
        row(62, 'gunship', 2, 16, { path: 'dash' }),
      ],
      [row(38, 'warden', 1, 0, { path: 'dash' }), row(53, 'mine', 8, 4.5)],
      [w(28, 'spinner', 1, { path: 'dash' }), row(66, 'sniper', 2, 16, { path: 'hover' })],
    ],
    boss: 'mother',
  },
];

/** Tajné misie; index pokračuje za `MISSIONS`, aby ich let aj hangár brali rovnako. */
export const SECRETS: Mission[] = [
  {
    id: 'ice-x',
    world: 'ice',
    secret: { host: 'ice-2', rule: 'silent', prize: 3.5 },
    waves: [
      row(3, 'rock', 4, 8),
      row(7, 'rock', 5, 7),
      ...both(12, 'wasp', 2, 10, { gap: 1.2 }),
      row(17, 'mine', 5, 7),
      ...both(22, 'dart', 7, 10, { path: 'sine', gap: 0.3 }),
      row(28, 'tower', 2, 18),
      row(32, 'rock', 6, 6),
      w(37, 'wasp', 5, { spread: 5, gap: 0.8 }),
      row(43, 'mine', 6, 6),
      w(47, 'dart', 12, { path: 'loopLeft', gap: 0.25 }),
      row(53, 'rock', 6, 6),
      row(57, 'sniper', 2, 16, { path: 'hover' }),
    ],
    harder: [
      [row(25, 'rock', 5, 7), w(50, 'wasp', 4, { spread: 6, gap: 0.8 })],
      [w(35, 'dart', 12, { path: 'loopRight', gap: 0.25 }), row(40, 'tower', 3, 11)],
      [row(15, 'rock', 6, 6), row(48, 'fighter', 3, 10, { path: 'flank' })],
    ],
    ground: [],
  },
  {
    id: 'lava-x',
    world: 'lava',
    secret: { host: 'lava-2', rule: 'bare', prize: 2.5 },
    hazard: { kind: 'vents', every: 6 },
    waves: [
      ...both(3, 'dart', 8, 10, { path: 'sine', gap: 0.2 }),
      row(9, 'fighter', 4, 7, { path: 'hover' }),
      row(16, 'mine', 6, 6),
      w(20, 'dart', 16, { path: 'loopLeft', gap: 0.16 }),
      row(26, 'gunship', 2, 14, { path: 'hover' }),
      ...both(33, 'wasp', 4, 9, { gap: 0.6 }),
      row(38, 'rock', 7, 5),
      row(42, 'bomber', 2, 10, { path: 'cross' }),
      ...both(48, 'dart', 10, 11, { path: 'sine', gap: 0.18 }),
      row(54, 'warden', 1, 0, { path: 'dash' }),
      w(62, 'gunship', 1, { path: 'hover', elite: true }),
    ],
    harder: [
      [row(30, 'tower', 4, 8), row(58, 'fighter', 3, 9, { path: 'hover' })],
      [w(45, 'spinner', 1, { path: 'dash' }), row(23, 'mine', 6, 6)],
      [w(36, 'carrier', 1, { path: 'hover' }), row(60, 'sniper', 2, 18, { path: 'hover' })],
    ],
    ground: [
      [0.14, 'tank', -9],
      [0.15, 'tank', -5.5],
      [0.27, 'mast', 8],
      [0.42, 'tank', 0],
      [0.43, 'tank', 3.5],
      [0.44, 'depot', -3],
      [0.62, 'tank', 10],
      [0.63, 'tank', 6.5],
      [0.84, 'mast', -4],
      [0.88, 'depot', 5],
    ],
  },
  {
    id: 'colony-x',
    world: 'colony',
    secret: { host: 'colony-1', rule: 'plunder', prize: 2.5 },
    waves: [
      row(4, 'tower', 3, 10),
      ...both(9, 'fighter', 2, 14, { path: 'flank', gap: 0.9 }),
      w(16, 'hauler', 3, { path: 'cross', gap: 1.5 }),
      row(22, 'sniper', 2, 14, { path: 'hover' }),
      ...both(30, 'wasp', 4, 9, { gap: 0.6 }),
      row(36, 'gunship', 2, 12, { path: 'hover' }),
      w(45, 'hauler', 4, { path: 'cross', gap: 1.3 }),
      row(50, 'tower', 4, 9),
      row(55, 'spinner', 1, 0, { path: 'dash' }),
      ...both(61, 'dart', 9, 10, { path: 'sine', gap: 0.2 }),
      w(68, 'warden', 1, { path: 'hover', elite: true }),
    ],
    harder: [
      [row(27, 'bomber', 2, 10, { path: 'cross' }), row(41, 'warden', 1, 0, { path: 'dash' })],
      [w(20, 'wasp', 7, { spread: 4, gap: 0.4 }), row(58, 'sniper', 3, 10, { path: 'hover' })],
      [w(33, 'carrier', 1, { path: 'hover' }), row(64, 'gunship', 2, 16, { path: 'dash' })],
    ],
    ground: [
      [0.1, 'depot', -8],
      [0.11, 'depot', -4],
      [0.12, 'tank', -6],
      [0.18, 'depot', 9],
      [0.19, 'tank', 6],
      [0.2, 'depot', 3],
      [0.27, 'mast', -10],
      [0.3, 'depot', -3],
      [0.31, 'tank', 0],
      [0.32, 'depot', 3],
      [0.36, 'gun', -6],
      [0.41, 'depot', 12],
      [0.42, 'tank', 9],
      [0.43, 'depot', 6],
      [0.52, 'mast', 4],
      [0.55, 'depot', -11],
      [0.56, 'tank', -8],
      [0.57, 'depot', -5],
      [0.61, 'gun', 6],
      [0.66, 'depot', 0],
      [0.67, 'tank', 3],
      [0.68, 'depot', 6],
      [0.78, 'depot', -7],
      [0.79, 'tank', -4],
      [0.8, 'depot', -1],
      [0.84, 'gun', -5],
      [0.88, 'mast', 7],
      [0.91, 'depot', 10],
    ],
  },
];
/** Všetky misie; prvých deväť je kampaň. */
export const ALL = [...MISSIONS, ...SECRETS];

export const DIFFICULTIES = 4;
/** Úroveň nepriateľov: prvá misia 1, posledná na najvyššej obťažnosti 99. */
export const threat = (difficulty: number, mission: number) =>
  1 + Math.round((difficulty * MISSIONS.length + rank(mission)) * 2.8);
/** Tajná misia je o stupeň ťažšia než tá, v ktorej sa našla. */
const rank = (mission: number) => {
  const host = hostOf(mission);
  return host < 0 ? mission : host + 1;
};
/** Misia, v ktorej je poklop do tajnej misie; inak −1. */
export const hostOf = (mission: number) =>
  MISSIONS.findIndex((m) => m.id === ALL[mission]!.secret?.host);
