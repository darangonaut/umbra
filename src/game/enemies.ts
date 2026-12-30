export type PathId =
  | 'down'
  | 'sine'
  | 'loopLeft'
  | 'loopRight'
  | 'hover'
  /** Drží sa hore, ale každé dve sekundy uskočí inam. */
  | 'dash'
  /** Priletí z boku, chvíľu strieľa od kraja a prefrčí na druhú stranu. */
  | 'flank'
  | 'cross'
  | 'boss'
  | 'part';

/** Vzory streľby. */
export type Fire =
  | 'aimed'
  | 'fan'
  | 'ring'
  | 'spiral'
  | 'beam'
  | 'brood'
  | 'rain'
  | 'cross'
  | 'burst'
  /** Granáty tam, kde je hráč. */
  | 'lob'
  /** Bomba kolmo pod stroj. */
  | 'drop'
  /** Rakety, ktoré sa stáčajú za hráčom a dajú sa zostreliť. */
  | 'homing'
  /** Veľká strela, ktorá sa po chvíli rozpadne do kruhu. */
  | 'split';
export interface Attack {
  fire: Fire;
  every: number;
  /** Počet striel, kde to vzor používa. */
  count?: number;
  speed?: number;
}

export interface EnemySpec {
  hp: number;
  radius: number;
  xp: number;
  credits: number;
  /** Rýchlosť letu dole. */
  speed: number;
  /** Násobok poškodenia pri náraze. */
  ram: number;
  attacks?: Attack[];
  /** Boss strieda útoky; s každou fázou pribudne ďalší. */
  phases?: Attack[][];
  /** Čo pribudne na vyšších obťažnostiach: na Ťažkej v prvej fáze, v Pekle aj v druhej, v Priepasti aj v tretej. */
  harder?: Attack[];
  parts?: { kind: EnemyKind; x: number; y: number }[];
  /**
   * Čím sa boss hýbe inak: `dive` sa vrhá na hráča, `snake` ťahá časti za sebou, okolo `orbit` krúžia
   * (`x` časti je potom uhol a `y` vzdialenosť). `script` si riadi všetko sám v `bosses.ts`.
   */
  move?: 'dive' | 'snake' | 'orbit' | 'script';
  /** Časti bossa nechránia, len zavadzajú strelám. */
  open?: boolean;
  /** Menší boss uprostred sveta: jeden nález a nie hneď epický. */
  minor?: boolean;
}

const SPEC = {
  dart: { hp: 11, radius: 0.8, xp: 3, credits: 4, speed: 8, ram: 1 },
  fighter: {
    hp: 42,
    radius: 1.1,
    xp: 9,
    credits: 12,
    speed: 7,
    ram: 1.4,
    attacks: [{ fire: 'aimed', every: 1.7, speed: 9 }],
  },
  wasp: { hp: 24, radius: 0.9, xp: 7, credits: 9, speed: 11, ram: 1.6 },
  gunship: {
    hp: 170,
    radius: 1.8,
    xp: 28,
    credits: 40,
    speed: 5,
    ram: 2,
    attacks: [
      { fire: 'fan', every: 2.6, count: 5, speed: 8 },
      { fire: 'homing', every: 4, count: 2, speed: 8.5 },
    ],
  },
  tower: {
    hp: 75,
    radius: 1.2,
    xp: 13,
    credits: 20,
    speed: 4.5,
    ram: 1.6,
    attacks: [{ fire: 'lob', every: 2.6, speed: 9 }],
  },
  mine: { hp: 34, radius: 1, xp: 5, credits: 8, speed: 3.6, ram: 2 },
  rock: { hp: 80, radius: 1.5, xp: 5, credits: 6, speed: 5.5, ram: 2 },
  sniper: {
    hp: 80,
    radius: 1.2,
    xp: 17,
    credits: 24,
    speed: 6,
    ram: 1.4,
    attacks: [{ fire: 'beam', every: 3.6 }],
  },
  bomber: {
    hp: 120,
    radius: 1.6,
    xp: 20,
    credits: 28,
    speed: 5,
    ram: 2,
    attacks: [{ fire: 'drop', every: 1.5, speed: 9 }],
  },
  /** Nákladná loď: nestrieľa, vezie kredity a po chvíli ujde. */
  hauler: { hp: 210, radius: 1.9, xp: 16, credits: 110, speed: 6.5, ram: 2 },
  spinner: {
    hp: 200,
    radius: 1.6,
    xp: 32,
    credits: 44,
    speed: 5,
    ram: 2,
    attacks: [{ fire: 'spiral', every: 0.22, count: 2, speed: 6.5 }],
  },
  carrier: {
    hp: 280,
    radius: 2.3,
    xp: 40,
    credits: 60,
    speed: 4,
    ram: 2.4,
    attacks: [{ fire: 'brood', every: 2.6 }],
  },
  warden: {
    hp: 260,
    radius: 1.8,
    xp: 38,
    credits: 52,
    speed: 5,
    ram: 2,
    attacks: [{ fire: 'split', every: 2.4, count: 12, speed: 7 }],
  },
  cannon: {
    hp: 180,
    radius: 1.4,
    xp: 30,
    credits: 60,
    speed: 0,
    ram: 2,
    attacks: [{ fire: 'aimed', every: 1.5, speed: 9 }],
  },
  furnace: {
    hp: 205,
    radius: 1.5,
    xp: 36,
    credits: 70,
    speed: 0,
    ram: 2,
    attacks: [{ fire: 'lob', every: 2.4, speed: 9 }],
  },
  pylon: {
    hp: 205,
    radius: 1.4,
    xp: 40,
    credits: 80,
    speed: 0,
    ram: 2,
    attacks: [{ fire: 'fan', every: 2.6, count: 3, speed: 7 }],
  },
  /** Nákladný vagón s vežou. */
  wagon: {
    hp: 125,
    radius: 1.5,
    xp: 18,
    credits: 40,
    speed: 0,
    ram: 2,
    attacks: [{ fire: 'aimed', every: 2.2, speed: 9 }],
  },
  tanker: {
    hp: 125,
    radius: 1.5,
    xp: 18,
    credits: 40,
    speed: 0,
    ram: 2,
    attacks: [{ fire: 'drop', every: 2.8, speed: 9 }],
  },
  plate: { hp: 170, radius: 1.4, xp: 16, credits: 30, speed: 0, ram: 2 },
  talon: {
    hp: 1000,
    radius: 2.6,
    xp: 80,
    credits: 200,
    speed: 4,
    ram: 2.4,
    move: 'dive',
    minor: true,
    harder: [
      { fire: 'homing', every: 3.4, count: 2, speed: 8 },
      { fire: 'burst', every: 2.2, count: 4, speed: 10 },
      { fire: 'cross', every: 0.24, count: 3, speed: 6.5 },
    ],
    phases: [
      [{ fire: 'fan', every: 1.5, count: 5, speed: 7.5 }],
      [{ fire: 'burst', every: 1.2, count: 4, speed: 10 }],
      [
        { fire: 'fan', every: 1.1, count: 7, speed: 8 },
        { fire: 'homing', every: 2.6, count: 2, speed: 8 },
      ],
    ],
  },
  convoy: {
    hp: 720,
    radius: 2.3,
    xp: 100,
    credits: 280,
    speed: 4,
    ram: 2.4,
    move: 'snake',
    minor: true,
    parts: [
      { kind: 'wagon', x: 0, y: 3.8 },
      { kind: 'tanker', x: 0, y: 7.2 },
      { kind: 'wagon', x: 0, y: 10.6 },
      { kind: 'tanker', x: 0, y: 14 },
      { kind: 'wagon', x: 0, y: 17.4 },
    ],
    harder: [
      { fire: 'ring', every: 3.4, count: 12, speed: 5.5 },
      { fire: 'homing', every: 3.4, count: 2, speed: 8 },
      { fire: 'split', every: 3, count: 10, speed: 7 },
    ],
    phases: [
      [{ fire: 'fan', every: 2.4, count: 3, speed: 7.5 }],
      [
        { fire: 'drop', every: 0.9, speed: 9 },
        { fire: 'fan', every: 1.8, count: 5, speed: 7.5 },
      ],
      [
        { fire: 'drop', every: 0.7, speed: 9 },
        { fire: 'ring', every: 1.8, count: 14, speed: 6.5 },
      ],
    ],
  },
  orloj: {
    hp: 1350,
    radius: 2.8,
    xp: 130,
    credits: 360,
    speed: 4,
    ram: 2.6,
    move: 'orbit',
    open: true,
    minor: true,
    parts: [0, 1, 2, 3, 4].map((i) => ({ kind: 'plate', x: (i / 5) * Math.PI * 2, y: 5.2 })),
    harder: [
      { fire: 'burst', every: 2.4, count: 4, speed: 10 },
      { fire: 'lob', every: 3, count: 3, speed: 9 },
      { fire: 'ring', every: 2.6, count: 14, speed: 5.5 },
    ],
    phases: [
      [{ fire: 'spiral', every: 0.2, count: 2, speed: 6.5 }],
      [
        { fire: 'ring', every: 1.9, count: 12, speed: 6 },
        { fire: 'beam', every: 2.8 },
      ],
      [
        { fire: 'cross', every: 0.2, count: 3, speed: 6.5 },
        { fire: 'split', every: 2.8, count: 10, speed: 7 },
      ],
    ],
  },
  icebreaker: {
    hp: 1500,
    radius: 3.6,
    xp: 160,
    credits: 420,
    speed: 4,
    ram: 3,
    parts: [
      { kind: 'cannon', x: -5.4, y: -0.6 },
      { kind: 'cannon', x: 5.4, y: -0.6 },
    ],
    harder: [
      { fire: 'burst', every: 2.6, count: 4, speed: 10 },
      { fire: 'rain', every: 0.5, speed: 6 },
      { fire: 'beam', every: 3 },
    ],
    phases: [
      [
        { fire: 'fan', every: 1.8, count: 7, speed: 7.5 },
        { fire: 'lob', every: 3.4, count: 2, speed: 9 },
      ],
      [
        { fire: 'ring', every: 1.7, count: 18, speed: 6.5 },
        { fire: 'beam', every: 3.2 },
      ],
      [
        { fire: 'spiral', every: 0.14, count: 3, speed: 7 },
        { fire: 'burst', every: 1.6, count: 5, speed: 11 },
      ],
    ],
  },
  smelter: {
    hp: 2000,
    radius: 3.8,
    xp: 200,
    credits: 520,
    speed: 4,
    ram: 3,
    parts: [
      { kind: 'furnace', x: -6.2, y: 0 },
      { kind: 'furnace', x: 6.2, y: 0 },
    ],
    harder: [
      { fire: 'ring', every: 3, count: 14, speed: 5.5 },
      { fire: 'beam', every: 3 },
      { fire: 'burst', every: 2.2, count: 5, speed: 10 },
    ],
    phases: [
      [{ fire: 'rain', every: 0.28, speed: 6 }],
      [
        { fire: 'cross', every: 0.2, count: 4, speed: 6.5 },
        { fire: 'lob', every: 2.6, count: 3, speed: 9 },
      ],
      [
        { fire: 'rain', every: 0.2, speed: 7.5 },
        { fire: 'beam', every: 2.4 },
        { fire: 'split', every: 2.8, count: 12, speed: 7 },
      ],
    ],
  },
  mother: {
    hp: 2150,
    radius: 4.2,
    xp: 260,
    credits: 700,
    speed: 4,
    ram: 3,
    parts: [
      { kind: 'pylon', x: -7, y: 1 },
      { kind: 'pylon', x: 7, y: 1 },
      { kind: 'cannon', x: -3.6, y: -3.4 },
      { kind: 'cannon', x: 3.6, y: -3.4 },
    ],
    harder: [
      { fire: 'burst', every: 2.6, count: 5, speed: 10 },
      { fire: 'ring', every: 3.6, count: 12, speed: 5.5 },
      { fire: 'beam', every: 4.5 },
    ],
    phases: [
      [
        { fire: 'ring', every: 1.6, count: 20, speed: 6 },
        { fire: 'brood', every: 4 },
      ],
      [
        { fire: 'spiral', every: 0.16, count: 4, speed: 6.5 },
        { fire: 'homing', every: 5, count: 2, speed: 8 },
      ],
      [
        { fire: 'cross', every: 0.2, count: 5, speed: 6.5 },
        { fire: 'burst', every: 2.1, count: 6, speed: 10.5 },
        { fire: 'brood', every: 5 },
      ],
    ],
  },
  // Bossovia nekonečného letu, správanie majú v `bosses.ts`.
  collector: {
    hp: 1150,
    radius: 2.7,
    xp: 130,
    credits: 360,
    speed: 4,
    ram: 2.4,
    move: 'script',
    minor: true,
    phases: [
      [{ fire: 'fan', every: 1.8, count: 5, speed: 7.5 }],
      [{ fire: 'burst', every: 1.5, count: 4, speed: 10 }],
      [
        { fire: 'fan', every: 1.5, count: 7, speed: 7.5 },
        { fire: 'homing', every: 3, count: 2, speed: 8 },
      ],
    ],
  },
  rampart: {
    hp: 900,
    radius: 2.2,
    xp: 180,
    credits: 480,
    speed: 0,
    ram: 2,
    move: 'script',
    phases: [[], [], [{ fire: 'aimed', every: 1.6, speed: 9 }]],
  },
  brick: { hp: 999, radius: 2.3, xp: 0, credits: 0, speed: 0, ram: 2 },
  echo: {
    hp: 900,
    radius: 2.3,
    xp: 130,
    credits: 360,
    speed: 4,
    ram: 2.4,
    move: 'script',
    minor: true,
    phases: [
      [{ fire: 'fan', every: 2, count: 3, speed: 7 }],
      [{ fire: 'fan', every: 1.8, count: 5, speed: 7 }],
      [{ fire: 'ring', every: 2, count: 14, speed: 6 }],
    ],
  },
  borer: {
    hp: 1000,
    radius: 2.8,
    xp: 140,
    credits: 380,
    speed: 4,
    ram: 2.6,
    move: 'script',
    minor: true,
    phases: [
      [{ fire: 'ring', every: 1.7, count: 10, speed: 6.5 }],
      [{ fire: 'ring', every: 1.5, count: 13, speed: 6.5 }],
      [
        { fire: 'ring', every: 1.5, count: 14, speed: 6.5 },
        { fire: 'lob', every: 2, count: 2, speed: 9 },
      ],
    ],
  },
  conductor: {
    hp: 1000,
    radius: 2.2,
    xp: 190,
    credits: 500,
    speed: 4,
    ram: 2.4,
    move: 'script',
    phases: [
      [{ fire: 'fan', every: 2.08, count: 5, speed: 7 }],
      [{ fire: 'fan', every: 1.96, count: 7, speed: 7 }],
      [{ fire: 'ring', every: 1.84, count: 16, speed: 6.5 }],
    ],
  },
  drone: { hp: 20, radius: 0.9, xp: 3, credits: 0, speed: 0, ram: 1 },
  /** Obaja majú rovnaké zdravie, jeden bez druhého nepadne. */
  gemini: {
    hp: 860,
    radius: 2.4,
    xp: 150,
    credits: 400,
    speed: 4,
    ram: 2.4,
    move: 'script',
    minor: true,
    phases: [
      [{ fire: 'aimed', every: 1.6, speed: 8 }],
      [{ fire: 'fan', every: 1.8, count: 3, speed: 8 }],
      [{ fire: 'fan', every: 1.5, count: 4, speed: 8.5 }],
    ],
  },
  sibling: {
    hp: 860,
    radius: 2.4,
    xp: 0,
    credits: 0,
    speed: 4,
    ram: 2.4,
    attacks: [{ fire: 'cross', every: 0.9, count: 3, speed: 6 }],
  },
  weaver: {
    hp: 1450,
    radius: 2.4,
    xp: 200,
    credits: 520,
    speed: 4,
    ram: 2.4,
    move: 'script',
    phases: [
      [{ fire: 'fan', every: 2.4, count: 3, speed: 7 }],
      [{ fire: 'fan', every: 2.2, count: 5, speed: 7 }],
      [
        { fire: 'fan', every: 2.2, count: 5, speed: 7.5 },
        { fire: 'lob', every: 3.4, count: 1, speed: 9 },
      ],
    ],
  },
  knot: { hp: 42, radius: 1.1, xp: 3, credits: 0, speed: 0, ram: 1 },
  magnet: {
    hp: 1300,
    radius: 2.8,
    xp: 140,
    credits: 380,
    speed: 4,
    ram: 2.6,
    move: 'script',
    minor: true,
    phases: [
      [{ fire: 'fan', every: 1.6, count: 3, speed: 8 }],
      [{ fire: 'fan', every: 1.4, count: 5, speed: 8 }],
      [
        { fire: 'burst', every: 1.3, count: 4, speed: 10 },
        { fire: 'ring', every: 2.2, count: 12, speed: 6 },
      ],
    ],
  },
  scrap: { hp: 30, radius: 1.1, xp: 3, credits: 0, speed: 0, ram: 1.4 },
  swarm: {
    hp: 1750,
    radius: 1.6,
    xp: 200,
    credits: 520,
    speed: 4,
    ram: 2,
    move: 'script',
    phases: [
      [{ fire: 'aimed', every: 1.6, speed: 9 }],
      [{ fire: 'burst', every: 1.8, count: 3, speed: 10 }],
      [{ fire: 'spiral', every: 0.22, count: 2, speed: 6.5 }],
    ],
  },
  cell: { hp: 16, radius: 0.85, xp: 2, credits: 0, speed: 0, ram: 1 },
  timeless: {
    hp: 2300,
    radius: 2.7,
    xp: 150,
    credits: 400,
    speed: 4,
    ram: 2.4,
    move: 'script',
    minor: true,
    phases: [
      [],
      [{ fire: 'aimed', every: 1.1, speed: 9 }],
      [{ fire: 'fan', every: 1.3, count: 5, speed: 7.5 }],
    ],
  },
} as const;
export type EnemyKind = keyof typeof SPEC;
export const ENEMIES: Record<EnemyKind, EnemySpec> = SPEC as unknown as Record<
  EnemyKind,
  EnemySpec
>;

/** Silnejšie kusy majú jednu z týchto vlastností, na vyšších obťažnostiach dve. */
export const TRAITS = ['fast', 'tough', 'furious', 'volatile'] as const;
export type Trait = (typeof TRAITS)[number];
