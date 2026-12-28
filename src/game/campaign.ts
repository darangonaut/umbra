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
  boss?: EnemyKind;
  hazard?: Hazard;
}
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

export const MISSIONS: Mission[] = [
  {
    id: 'ice-1',
    world: 'ice',
    waves: [
      w(3, 'dart', 5, { x: -7, path: 'sine' }),
      w(8, 'dart', 5, { x: 7, path: 'sine' }),
      row(14, 'dart', 5, 4),
      row(20, 'fighter', 2, 12, { path: 'hover' }),
      w(26, 'dart', 8, { path: 'loopLeft', gap: 0.25 }),
      w(32, 'dart', 8, { path: 'loopRight', gap: 0.25 }),
      row(39, 'tower', 2, 16),
      row(43, 'fighter', 3, 7, { path: 'hover' }),
      ...both(52, 'dart', 6, 10, { path: 'sine' }),
      row(59, 'mine', 4, 7),
      row(66, 'fighter', 4, 6, { path: 'hover' }),
      w(76, 'dart', 14, { path: 'sine', gap: 0.2 }),
      w(84, 'gunship', 1, { path: 'hover', elite: true }),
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
      w(21, 'wasp', 4, { spread: 6, gap: 0.6 }),
      row(28, 'rock', 4, 7),
      w(32, 'dart', 10, { path: 'loopLeft', gap: 0.22 }),
      row(39, 'gunship', 1, 0, { path: 'hover' }),
      ...both(42, 'wasp', 3, 11, { gap: 0.8 }),
      row(51, 'mine', 5, 6),
      row(55, 'tower', 2, 20),
      w(57, 'dart', 12, { path: 'loopRight', gap: 0.2 }),
      row(64, 'fighter', 5, 5.5, { path: 'hover' }),
      row(74, 'rock', 5, 6),
      row(78, 'gunship', 2, 12, { path: 'hover' }),
      w(90, 'wasp', 8, { spread: 3.5, gap: 0.4 }),
      w(97, 'gunship', 1, { path: 'hover', elite: true }),
      ...both(99, 'dart', 8, 11, { path: 'sine', gap: 0.3 }),
    ],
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
      row(21, 'fighter', 4, 7, { path: 'hover' }),
      row(29, 'tower', 4, 7),
      w(33, 'wasp', 7, { spread: 4, gap: 0.4 }),
      row(41, 'sniper', 2, 12, { path: 'hover' }),
      row(45, 'rock', 6, 5),
      row(52, 'spinner', 1, 0, { path: 'hover' }),
      ...both(55, 'dart', 8, 11, { path: 'sine', gap: 0.25 }),
      row(66, 'bomber', 3, 8, { path: 'cross' }),
      row(73, 'gunship', 2, 12, { path: 'hover' }),
      w(84, 'dart', 16, { path: 'loopLeft', gap: 0.17 }),
      w(91, 'spinner', 1, { path: 'hover', elite: true }),
      row(94, 'fighter', 2, 20, { path: 'hover' }),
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
      row(63, 'spinner', 2, 14, { path: 'hover' }),
      ...both(74, 'dart', 9, 9, { path: 'sine', gap: 0.2 }),
      w(82, 'carrier', 1, { path: 'hover' }),
      row(85, 'fighter', 4, 7, { path: 'hover' }),
      w(90, 'hauler', 5, { path: 'cross', gap: 1.2 }),
      w(97, 'gunship', 1, { path: 'hover', elite: true }),
      w(98, 'wasp', 8, { spread: 3.5, gap: 0.5 }),
    ],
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
      row(61, 'gunship', 2, 12, { path: 'hover' }),
      w(72, 'bomber', 1, { path: 'cross', elite: true }),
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
      row(31, 'fighter', 4, 7, { path: 'hover' }),
      row(42, 'tower', 5, 6),
      row(45, 'bomber', 3, 8, { path: 'cross' }),
      row(53, 'spinner', 2, 14, { path: 'hover' }),
      w(56, 'dart', 16, { path: 'loopLeft', gap: 0.16 }),
      row(67, 'warden', 2, 13, { path: 'hover' }),
      row(70, 'mine', 6, 5),
      row(80, 'gunship', 3, 9, { path: 'hover' }),
      w(94, 'warden', 1, { path: 'hover', elite: true }),
      ...both(95, 'wasp', 5, 9, { gap: 0.6 }),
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
      row(30, 'spinner', 2, 12, { path: 'hover' }),
      ...both(42, 'wasp', 6, 8, { gap: 0.4 }),
      row(49, 'warden', 2, 12, { path: 'hover' }),
      row(52, 'bomber', 3, 8, { path: 'cross' }),
      row(63, 'mine', 7, 4.5),
      row(67, 'gunship', 3, 9, { path: 'hover' }),
      ...both(79, 'dart', 12, 10, { path: 'sine', gap: 0.17 }),
      w(86, 'carrier', 1, { path: 'hover' }),
      row(89, 'sniper', 2, 16, { path: 'hover' }),
      row(99, 'spinner', 1, 0, { path: 'hover', elite: true }),
      row(101, 'fighter', 4, 7, { path: 'hover' }),
    ],
  },
  {
    id: 'colony-3',
    world: 'colony',
    hazard: { kind: 'gates', every: 17 },
    waves: [
      ...both(3, 'dart', 12, 9, { path: 'sine', gap: 0.17 }),
      row(9, 'warden', 2, 13, { path: 'hover' }),
      row(13, 'sniper', 2, 8, { path: 'hover' }),
      w(24, 'wasp', 10, { spread: 2.8, gap: 0.3 }),
      row(31, 'gunship', 3, 9, { path: 'hover' }),
      row(43, 'spinner', 2, 14, { path: 'hover' }),
      row(46, 'bomber', 3, 8, { path: 'cross' }),
      w(57, 'carrier', 2, { spread: 14, gap: 0, path: 'hover' }),
      row(68, 'tower', 5, 6),
      w(72, 'warden', 1, { path: 'hover', elite: true }),
    ],
    boss: 'mother',
  },
];

export const DIFFICULTIES = 4;
/** Úroveň nepriateľov: prvá misia 1, posledná na najvyššej obťažnosti 99. */
export const threat = (difficulty: number, mission: number) =>
  1 + Math.round((difficulty * MISSIONS.length + mission) * 2.8);
