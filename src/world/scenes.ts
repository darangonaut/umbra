import * as THREE from 'three';
import { Kit, M } from './kit';

/** Tvar krajiny pod loďou. */
export type Shape = 'hills' | 'canyon' | 'plates' | 'islands' | 'terraces' | 'hive' | 'streets';

export interface Look {
  shape: Shape;
  fog: string;
  sky: string;
  ground: string;
  moon: string;
  low: string;
  high: string;
  /** Svietiaca hladina v údoliach. */
  liquid: string;
  liquidPower: number;
  /** O koľko je hladina vyššie alebo nižšie než zvyčajne. */
  level: number;
  lamp: string;
  /** Čo lieta vzduchom: farba, veľkosť, rýchlosť a sklon do strany. */
  dust: { color: string; size: number; speed: number; drift: number };
  /** 1 = bežná noc, menej = tma, v ktorej svieti hlavne reflektor. */
  light: number;
  /** Koľko vecí stojí na jednom páse krajiny. */
  crowd: number;
  prop: (k: Kit, at: Place) => void;
}
export interface Place {
  x: number;
  y: number;
  z: number;
  size: number;
  /** Tri nezávislé náhodné čísla 0 až 1. */
  roll: number;
  a: number;
  b: number;
}

// Rekvizity majú vlastné tlmené farby: krajina má ostať tmavšia než lode nad ňou.
const paint = (color: string) =>
  new THREE.MeshLambertMaterial({ color, flatShading: true, side: THREE.DoubleSide });
const lamp = (color: string) => new THREE.MeshBasicMaterial({ color });
const P = {
  snow: paint('#7f8ea8'),
  frost: paint('#2b5c96'),
  violet: paint('#51418a'),
  steel: paint('#4a566e'),
  navy: paint('#1f3055'),
  dark: paint('#232a3a'),
  basalt: paint('#38343f'),
  ash: paint('#57494a'),
  rust: paint('#4a342d'),
  sulfur: paint('#565038'),
  moss: paint('#2f4a3c'),
  flesh: paint('#4a2245'),
  bone: paint('#6b5a68'),
  window: lamp('#c98f45'),
  neon: lamp('#3a6fd0'),
  pink: lamp('#a83a8c'),
  bulb: lamp('#5b3a96'),
  toxic: lamp('#2f9a5c'),
  signal: lamp('#6b2733'),
};

const spikes = (
  k: Kit,
  { x, y, z, size, roll }: Place,
  main: THREE.Material,
  side: THREE.Material,
) => {
  for (let c = 0; c < 3; c++)
    k.add(
      new THREE.ConeGeometry(0.5 * size, (2.4 + c) * size, 5),
      c === 1 ? main : side,
      x + (c - 1) * 0.8 * size,
      y + size,
      z + (c % 2) * 0.7,
    ).rotation.set((roll - 0.35) * 0.9, c, (c - 1) * -0.4);
};
const mast = (k: Kit, { x, y, z }: Place, fallen = false) => {
  const top = fallen ? ([x + 4.6, y + 1, z + 1] as const) : ([x, y + 5, z] as const);
  for (const [a, b] of [
    [-0.5, -0.4],
    [0.5, -0.4],
    [0, 0.6],
  ] as const)
    k.beam(P.steel, 0.08, [x + a, y - 0.5, z + b], [...top]);
  if (!fallen) k.gem(P.signal, 0.17, ...top);
};
const dome = (k: Kit, { x, y, z, size, a }: Place, lit = a < 0.5) => {
  const r = 1.6 * size;
  k.add(new THREE.SphereGeometry(r, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), P.navy, x, y - 0.1, z);
  k.tube(P.steel, r * 1.12, 0.3, x, y, z, 8);
  if (lit) k.box(P.window, 0.5, 0.35, 0.1, x, y + 0.5, z + r * 0.98);
};
const house = (
  k: Kit,
  { x, y, z, size, a, b }: Place,
  tall: number,
  light: THREE.Material,
  chance: number,
) => {
  const wide = 1.7 * size;
  k.box(a < 0.5 ? P.navy : P.dark, wide, tall, wide, x, y + tall / 2 - 0.6, z);
  k.box(P.steel, wide * 0.5, 0.4, wide * 0.5, x, y + tall - 0.5, z);
  const floors = Math.max(1, Math.floor(tall / 1.1));
  for (let f = 0; f < floors; f++)
    if ((a * 13 + b * 7 + f * 0.37) % 1 < chance)
      k.box(
        light,
        0.35,
        0.22,
        0.08,
        x + ((f % 3) - 1) * wide * 0.28,
        y + 0.3 + f * 1.05,
        z + wide / 2 + 0.03,
      );
};
const pipe = (k: Kit, { x, y, z, a, b }: Place) => {
  const length = 7 + a * 7;
  const turn = b < 0.5 ? 0.35 : -0.9;
  const [dx, dz] = [Math.cos(turn), Math.sin(turn)];
  const at = (t: number) =>
    [x + dx * t * length, y + 1, z + dz * t * length] as [number, number, number];
  k.beam(P.rust, 0.42, at(-0.5), at(0.5));
  for (const t of [-0.35, 0, 0.35]) {
    const [px, , pz] = at(t);
    k.box(P.dark, 0.35, 2, 0.9, px, y + 0.2, pz).rotation.y = -turn;
  }
};
const tank = (k: Kit, { x, y, z, size }: Place, body: THREE.Material) => {
  k.tube(body, 1.5 * size, 2.2 * size, x, y + 0.8, z, 9);
  k.tube(P.dark, 1.55 * size, 0.25, x, y + 0.6, z, 9);
  k.tube(P.steel, 0.3, 0.6, x, y + 2.1 * size, z, 6);
};
const chimney = (k: Kit, { x, y, z, size }: Place) => {
  k.tube(P.dark, 1.2 * size, 4, x, y + 1.4, z, 8, 0.75 * size);
  k.tube(M.coal, 0.55 * size, 0.1, x, y + 3.42, z, 8);
};
const column = (k: Kit, { x, y, z, size, roll }: Place) => {
  for (let c = 0; c < 4; c++)
    k.tube(
      P.basalt,
      0.7 * size,
      2 + ((roll * 17 + c * 1.7) % 3),
      x + (c % 2) * 1.15 * size,
      y + 0.3,
      z + Math.floor(c / 2) * 1.1 * size,
      6,
    );
};
const arch = (k: Kit, { x, y, z, size, a }: Place, material: THREE.Material) => {
  const ring = new THREE.TorusGeometry(2 * size, 0.35 * size, 5, 7, Math.PI).rotateY(a * 3);
  k.add(ring, material, x, y - 0.4, z);
};
const pod = (k: Kit, { x, y, z, size, a }: Place) => {
  k.gem(P.flesh, 1.2 * size, x, y + 0.5, z, 1);
  k.gem(a < 0.6 ? P.bulb : P.bone, 0.4 * size, x, y + 1.7 * size, z);
};

const night = {
  sky: '#8fa6c8',
  ground: '#10141e',
  moon: '#c4d6f5',
  lamp: '#9fd0ff',
  level: 0,
  light: 1,
};
/** Každá misia má vlastnú krajinu, farbu, počasie aj hustotu zástavby. */
export const LOOKS: Record<string, Look> = {
  'ice-1': {
    ...night,
    shape: 'hills',
    fog: '#03060c',
    low: '#101722',
    high: '#4a566a',
    liquid: '#0f5f80',
    liquidPower: 0.7,
    crowd: 16,
    dust: { color: '#cfe6ff', size: 0.13, speed: 8, drift: 0 },
    prop: (k, p) =>
      p.roll < 0.65 ? spikes(k, p, P.frost, P.snow) : p.roll < 0.8 ? mast(k, p) : dome(k, p),
  },
  'ice-2': {
    ...night,
    shape: 'canyon',
    fog: '#070b12',
    sky: '#9aa7ba',
    moon: '#dbe4f2',
    low: '#171d28',
    high: '#5d6879',
    liquid: '#1a7d92',
    liquidPower: 0.65,
    crowd: 20,
    dust: { color: '#eef5ff', size: 0.24, speed: 26, drift: 1 },
    prop: (k, p) =>
      p.roll < 0.45
        ? spikes(k, p, P.snow, P.snow)
        : p.roll < 0.65
          ? arch(k, p, P.snow)
          : mast(k, p, p.a < 0.6),
  },
  'ice-3': {
    ...night,
    shape: 'plates',
    fog: '#07050f',
    sky: '#8f86c4',
    ground: '#15102a',
    moon: '#b9b4f0',
    low: '#181625',
    high: '#4a475f',
    liquid: '#5a35b8',
    liquidPower: 0.62,
    crowd: 20,
    lamp: '#c0b4ff',
    dust: { color: '#b9a8ff', size: 0.15, speed: 6, drift: 0.3 },
    prop: (k, p) =>
      p.roll < 0.4
        ? spikes(k, p, P.violet, P.frost)
        : p.roll < 0.7
          ? dome(k, p, false)
          : mast(k, p, true),
  },
  'lava-1': {
    ...night,
    shape: 'canyon',
    fog: '#0a0405',
    sky: '#8a6a86',
    ground: '#2a0e0a',
    moon: '#ffb795',
    lamp: '#ffb27a',
    low: '#151214',
    high: '#3c3435',
    liquid: '#c43009',
    liquidPower: 0.45,
    crowd: 18,
    dust: { color: '#ff9a5a', size: 0.14, speed: 5, drift: -0.2 },
    prop: (k, p) => (p.roll < 0.7 ? column(k, p) : arch(k, p, P.basalt)),
  },
  'lava-2': {
    ...night,
    shape: 'terraces',
    fog: '#0a0803',
    sky: '#a08d62',
    ground: '#241a08',
    moon: '#ffd9a0',
    lamp: '#ffd894',
    low: '#191714',
    high: '#48423a',
    liquid: '#a8790c',
    liquidPower: 0.42,
    crowd: 26,
    dust: { color: '#d9b45a', size: 0.12, speed: 10, drift: 0.5 },
    prop: (k, p) =>
      p.roll < 0.3
        ? pipe(k, p)
        : p.roll < 0.62
          ? tank(k, p, p.a < 0.4 ? P.sulfur : P.rust)
          : p.roll < 0.88
            ? chimney(k, p)
            : house(k, p, 2.4, P.window, 0.5),
  },
  'lava-3': {
    ...night,
    shape: 'islands',
    fog: '#0d0303',
    sky: '#8a5a62',
    ground: '#4a1208',
    moon: '#ff9f7a',
    lamp: '#ffa070',
    low: '#120b0d',
    high: '#33211f',
    liquid: '#b02a0c',
    liquidPower: 0.33,
    level: 0.9,
    crowd: 16,
    dust: { color: '#ff6a2a', size: 0.2, speed: 14, drift: 0.2 },
    prop: (k, p) => (p.roll < 0.45 ? chimney(k, p) : p.roll < 0.75 ? column(k, p) : pipe(k, p)),
  },
  'colony-1': {
    ...night,
    shape: 'terraces',
    fog: '#020505',
    sky: '#6fa39c',
    ground: '#081411',
    moon: '#b5e6d4',
    lamp: '#d8fff0',
    low: '#16211e',
    high: '#43524e',
    liquid: '#1b7a50',
    liquidPower: 0.45,
    light: 0.62,
    crowd: 40,
    dust: { color: '#a5e8c8', size: 0.1, speed: 4, drift: 0 },
    prop: (k, p) =>
      p.roll < 0.6
        ? house(k, p, 1.6 + p.a * 1.8, P.window, 0.85)
        : p.roll < 0.78
          ? dome(k, p)
          : p.roll < 0.9
            ? tank(k, p, P.moss)
            : mast(k, p),
  },
  'colony-2': {
    ...night,
    shape: 'streets',
    fog: '#03050e',
    sky: '#7f8fc8',
    ground: '#0a0f22',
    moon: '#aebcf0',
    lamp: '#b4c4ff',
    low: '#10131f',
    high: '#333a52',
    liquid: '#2340a0',
    liquidPower: 0.55,
    crowd: 70,
    dust: { color: '#8fa4e8', size: 0.11, speed: 34, drift: 0.25 },
    prop: (k, p) =>
      p.roll < 0.85 ? house(k, p, 3 + p.b * 4.2, p.a < 0.75 ? P.neon : P.pink, 0.4) : mast(k, p),
  },
  'colony-3': {
    ...night,
    shape: 'hive',
    fog: '#080309',
    sky: '#9a6fa8',
    ground: '#1e0a20',
    moon: '#e0a8e8',
    lamp: '#f0b8ff',
    low: '#18131a',
    high: '#433745',
    liquid: '#8a1f74',
    liquidPower: 0.55,
    crowd: 24,
    dust: { color: '#e07ac8', size: 0.2, speed: 3, drift: -0.4 },
    prop: (k, p) =>
      p.roll < 0.4
        ? pod(k, p)
        : p.roll < 0.65
          ? spikes(k, p, P.bone, P.flesh)
          : p.roll < 0.82
            ? arch(k, p, P.bone)
            : house(k, p, 2 + p.b * 2.5, P.pink, 0.3),
  },
};
