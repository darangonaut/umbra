import * as THREE from 'three';
import { Kit } from './kit';

/** Tvar krajiny pod loďou. */
export type Shape =
  'hills' | 'canyon' | 'plates' | 'crust' | 'islands' | 'terraces' | 'hive' | 'streets' | 'trench';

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
  /** Čo leží na kopcoch, kde vyššie veci prekážajú lietaniu. */
  rubble: THREE.Material;
  prop: (k: Kit, at: Place) => void;
  sights: Sight[];
  /** Súvislá stavba cez celý pás krajiny, napríklad potrubie. */
  trail?: (k: Kit, stage: (z: number) => number) => void;
}
/** Veľký orientačný bod: `at` je časť misie, `r` polomer roviny pod ním. */
export interface Sight {
  at: number;
  x: number;
  y: number;
  r: number;
  build: (k: Kit, x: number, y: number, z: number) => void;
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
  /** Časť misie, 0 až 1. */
  stage: number;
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
  toxic: lamp('#1f6b40'),
  signal: lamp('#6b2733'),
  /** Ústia komínov: hrdza, nie žeravá farba striel. */
  soot: lamp('#33150b'),
  lava: lamp('#5a1705'),
  spill: lamp('#2a2417'),
  spillCold: lamp('#17223f'),
  ice: paint('#93a3bd'),
  crust: paint('#5a5260'),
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
  // Zhora okná nevidno: svieti strešný svetlík a svetlo na zemi pred domom.
  if ((a * 5 + b * 11) % 1 < chance) {
    k.box(light, 0.45 * size, 0.06, 0.45 * size, x + wide * 0.32, y + tall - 0.56, z + wide * 0.3);
    k.box(
      light === P.window ? P.spill : P.spillCold,
      1.5,
      0.08,
      1,
      x,
      y + 0.25,
      z + wide / 2 + 0.6,
    );
  }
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
  k.tube(P.soot, 0.55 * size, 0.1, x, y + 3.42, z, 8);
};
const column = (k: Kit, { x, y, z, size, roll }: Place) => {
  for (let c = 0; c < 4; c++)
    k.tube(
      P.crust,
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
const cell = (k: Kit, { x, y, z, size, a }: Place) => {
  for (let i = 0; i < 3; i++) {
    const [cx, cz] = [x + (i % 2) * 2.6 * size, z + (i - 1) * 1.5 * size];
    k.tube(P.bone, 1.6 * size, 1.2, cx, y + 0.3, cz, 6);
    k.tube(a * 3 > i + 1 ? P.bulb : P.dark, 1.1 * size, 0.1, cx, y + 0.94, cz, 6);
  }
};
const pod = (k: Kit, { x, y, z, size, a }: Place) => {
  k.gem(P.flesh, 1.2 * size, x, y + 0.5, z, 1);
  k.gem(a < 0.6 ? P.bulb : P.bone, 0.4 * size, x, y + 1.7 * size, z);
};

export const boulders = (k: Kit, { x, y, z, size, a, b }: Place, material: THREE.Material) => {
  for (let i = 0; i < 3; i++) {
    const r = (0.95 - i * 0.24) * size;
    const stone = k.gem(material, r, x + i * (a * 2.6 - 1.3), y + r * 0.2, z + i * (b * 2.4 - 1.2));
    stone.scale.y = 0.6;
    stone.rotation.y = a * 6 + i;
  }
};

// ------------------------------------------------- veľké orientačné body
type Spot = [k: Kit, x: number, y: number, z: number];
const spin = (count: number, visit: (c: number, s: number, i: number) => void, from = 0) => {
  for (let i = 0; i < count; i++) {
    const a = from + (i / count) * Math.PI * 2;
    visit(Math.cos(a), Math.sin(a), i);
  }
};
/** Pristávacia plocha so zhasnutými svetlami. */
const landing = (...[k, x, y, z]: Spot) => {
  k.tube(P.dark, 7.4, 0.5, x, y + 0.1, z, 12);
  k.tube(P.steel, 6, 0.1, x, y + 0.4, z, 12);
  k.tube(P.dark, 5.5, 0.1, x, y + 0.46, z, 12);
  for (const side of [-1, 1]) k.box(P.snow, 0.6, 0.06, 5, x + side * 1.6, y + 0.54, z);
  k.box(P.snow, 3, 0.06, 0.6, x, y + 0.54, z);
  spin(12, (c, s, i) =>
    k.box(i % 6 ? P.steel : P.signal, 0.4, 0.5, 0.4, x + c * 7, y + 0.5, z + s * 7),
  );
};
/** Základňa: kupoly spojené chodbami, jedna prerazená a jedno okno ešte svieti. */
const base = (...[k, x, y, z]: Spot) => {
  const big = (dx: number, dz: number, r: number, lit = false) => {
    const shell = new THREE.SphereGeometry(r, 9, 4, 0, Math.PI * 2, 0, Math.PI / 2);
    k.add(shell, P.frost, x + dx, y, z + dz);
    k.tube(P.steel, r * 1.1, 0.7, x + dx, y + 0.1, z + dz, 9);
    k.tube(lit ? P.window : P.dark, r * 0.24, 0.2, x + dx, y + r * 0.99, z + dz, 6);
  };
  big(0, 0, 4.2);
  spin(5, (c, s, i) => {
    k.beam(P.steel, 0.75, [x + c * 3.4, y + 0.6, z + s * 3.4], [x + c * 8, y + 0.6, z + s * 8]);
    if (i !== 3) big(c * 9.4, s * 9.4, 2.7 - (i % 2) * 0.5, i === 1);
    else
      // Prerazená kupola: ostali len rebrá a trosky.
      spin(7, (dc, ds, n) => {
        const [bx, bz] = [x + c * 9.4, z + s * 9.4];
        k.beam(
          P.steel,
          0.14,
          [bx + dc * 2.6, y, bz + ds * 2.6],
          [bx + dc * (1 + (n % 3) * 0.5), y + 2.3 - (n % 2), bz + ds],
        );
      });
  });
};
/** Vrak lode zakliesnený v ľade alebo v zemi. */
const wreck =
  (turn: number, body: THREE.Material) =>
  (...[k, x, y, z]: Spot) => {
    const w = new Kit();
    w.loft(body, [
      [-9, 0.3, 1.2, 0.5],
      [-6, 2, 2, 1],
      [1, 2.6, 2.2, 1],
      [2, 2.1, 1.5, 1],
    ]);
    // Trup je zlomený, zadná časť leží bokom.
    w.loft(
      body,
      [
        [3.4, 2.2, 1.2, 1],
        [4.4, 2.6, 2.4, 1],
        [8.4, 2.2, 2, 1],
      ],
      1.1,
    );
    w.box(P.dark, 2.2, 1.5, 2.6, 1.1, 2.7, 6.6);
    w.box(P.dark, 1.6, 0.4, 2.4, 0, 2.2, -3);
    w.box(P.dark, 1.8, 0.4, 1.6, 0, 2.3, -0.4);
    for (let i = 0; i < 4; i++)
      w.beam(P.steel, 0.12, [-2.2 + i * 1.4, 0.4, 2.1], [-2 + i * 1.5, 1.4 + (i % 2), 3.2]);
    w.beam(P.steel, 0.14, [0, 2, -5], [3.4, 1.4, -6.6]);
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    for (const part of [...w.group.children]) {
      const { x: px, z: pz } = part.position;
      part.position.set(x + px * c + pz * s, y + part.position.y, z - px * s + pz * c);
      part.quaternion.premultiply(
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn),
      );
      k.group.add(part);
    }
  };
/** Kráter po výbuchu alebo sopečný kužeľ s hladinou na dne. */
const crater =
  (r: number, rim: THREE.Material, inside: THREE.Material) =>
  (...[k, x, y, z]: Spot) => {
    k.tube(inside, r * 0.62, 0.2, x, y + 0.5, z, 10);
    spin(13, (c, s, i) => {
      const far = r * (0.82 + (i % 3) * 0.07);
      const rock = k.gem(rim, r * (0.24 + (i % 4) * 0.035), x + c * far, y + 0.6, z + s * far);
      rock.scale.y = 0.75;
      rock.rotation.set(i, i * 2, 0);
    });
  };
/** Zrútený most cez rieku. */
const bridge = (...[k, x, y, z]: Spot) => {
  for (const side of [-1, 1]) {
    k.box(P.steel, 13, 0.7, 4, x + side * 12, y + 3, z);
    for (const o of [-1.8, 1.8]) k.box(P.dark, 13, 0.7, 0.3, x + side * 12, y + 3.6, z + o);
    for (const o of [7, 15]) k.box(P.dark, 1.4, 6, 3, x + side * o, y, z);
    k.box(P.steel, 5, 0.6, 3.8, x + side * 4, y + 1.4, z + side).rotation.z = side * 0.75;
  }
};
/** Útes z čadičových stĺpov. */
const cliff = (...[k, x, y, z]: Spot) => {
  for (let i = 0; i < 34; i++) {
    const row = Math.floor(i / 9);
    const [dx, dz] = [((i % 9) - 4) * 1.9 + (row % 2) * 0.95, (row - 1.5) * 1.65];
    k.tube(P.crust, 1.05, 7, x + dx, y + 1.4 - ((i * 7) % 5) * 0.75 - row * 0.4, z + dz, 6);
  }
};
/** Veľká továreň: haly, nádrže a komíny na jednej ploche. */
const plant = (...[k, x, y, z]: Spot) => {
  k.box(P.dark, 17, 0.6, 13, x, y, z);
  for (let i = 0; i < 3; i++) {
    k.box(P.rust, 4.4, 3.4, 9, x - 5.4 + i * 4.7, y + 1.8, z - 1);
    k.box(P.steel, 0.9, 0.7, 8, x - 5.4 + i * 4.7, y + 3.8, z - 1);
    k.box(P.window, 0.3, 0.1, 5, x - 4.2 + i * 4.7, y + 3.55, z - 1);
  }
  for (const dx of [-6, -2, 2]) k.tube(P.sulfur, 1.5, 2.6, x + dx, y + 1.4, z + 5.4, 9);
  for (const dz of [-4, 0, 4]) {
    k.tube(P.dark, 1.1, 7, x + 7.4, y + 3, z + dz, 8, 0.7);
    k.tube(P.soot, 0.5, 0.1, x + 7.4, y + 6.52, z + dz, 8);
  }
};
/** Samotná taviareň: obrovská kaďa so žľabmi. */
const crucible = (...[k, x, y, z]: Spot) => {
  k.tube(P.dark, 9, 3.4, x, y + 1.2, z, 14, 7.6);
  k.tube(P.steel, 7.8, 0.5, x, y + 3, z, 14);
  k.tube(P.lava, 6.2, 0.2, x, y + 3.3, z, 14);
  for (const o of [-3, 0, 3]) k.box(P.dark, 14.6, 0.6, 0.6, x, y + 3.9, z + o);
  k.box(P.steel, 3.4, 1.2, 4.6, x + 1.5, y + 4.5, z);
  for (const side of [-1, 1]) {
    k.box(P.dark, 9, 1.2, 2.4, x + side * 12.4, y + 1, z + side * 2);
    k.box(P.lava, 9, 0.1, 1.1, x + side * 12.4, y + 1.66, z + side * 2);
    k.tube(P.dark, 1.3, 7, x + side * 6.4, y + 3, z - 6.6, 8, 0.85);
    k.tube(P.soot, 0.6, 0.1, x + side * 6.4, y + 6.55, z - 6.6, 8);
  }
};
/** Námestie s radnicou, okolo ktorého sú domy v pravidelnom kruhu. */
const square = (...[k, x, y, z]: Spot) => {
  k.tube(P.steel, 9.4, 0.4, x, y, z, 16);
  k.tube(P.dark, 7.4, 0.42, x, y + 0.04, z, 16);
  k.tube(P.steel, 2.6, 1, x, y + 0.6, z, 8);
  k.tube(P.toxic, 1.8, 0.1, x, y + 1.12, z, 8);
  spin(10, (c, s, i) => {
    const wall = k.box(P.navy, 2.6, 2.6 + (i % 3), 3.6, x + c * 11, y + 1.2, z + s * 11);
    wall.rotation.y = Math.atan2(-s, c);
    if (i % 3) k.box(P.window, 0.7, 0.08, 0.7, x + c * 11, y + 2.56 + (i % 3) / 2, z + s * 11);
    k.box(P.window, 0.35, 0.3, 0.35, x + c * 8.4, y + 0.6, z + s * 8.4);
  });
};
/** Veľký skleník s rebrami. */
const greenhouse = (...[k, x, y, z]: Spot) => {
  const half = new THREE.CylinderGeometry(4.4, 4.4, 20, 10, 1, false, 0, Math.PI);
  k.add(half.rotateZ(Math.PI / 2), P.moss, x, y, z);
  for (let i = 0; i < 6; i++)
    k.add(
      new THREE.TorusGeometry(4.5, 0.2, 4, 10, Math.PI).rotateY(Math.PI / 2),
      P.steel,
      x - 10 + i * 4,
      y,
      z,
    );
  for (const dx of [-6, -2, 6]) k.box(P.toxic, 2.4, 0.1, 0.7, x + dx, y + 4.42, z);
};
/** Dominanta mesta: kruhová veža s prstencom svetiel. */
const spire = (...[k, x, y, z]: Spot) => {
  k.tube(P.dark, 9.5, 1.6, x, y + 0.5, z, 12, 8.6);
  k.tube(P.navy, 6, 4, x, y + 2.6, z, 12, 5);
  k.tube(P.steel, 3.4, 2.6, x, y + 5.4, z, 8, 2.4);
  k.tube(P.neon, 1.2, 0.1, x, y + 6.76, z, 8);
  spin(12, (c, s, i) => {
    k.box(i % 3 ? P.neon : P.pink, 0.5, 0.12, 0.5, x + c * 7.6, y + 1.36, z + s * 7.6);
    if (i % 3 === 0)
      k.box(P.steel, 7, 0.5, 1.4, x + c * 12, y + 1, z + s * 12).rotation.y = Math.atan2(-s, c);
  });
};
/** Jadro úľa: šesťuholníkové bunky okolo svietiaceho stredu. */
const core = (...[k, x, y, z]: Spot) => {
  k.tube(P.flesh, 4.4, 3.4, x, y + 1.4, z, 6, 3.2);
  k.tube(P.pink, 1.8, 0.14, x, y + 3.14, z, 6);
  for (const [ring, count] of [
    [1, 6],
    [2, 12],
  ] as const)
    spin(
      count,
      (c, s, i) => {
        const [cx, cz] = [x + c * ring * 5.6, z + s * ring * 5.6];
        k.tube(P.bone, 2.5, 1.6 - ring * 0.2, cx, y + 0.5, cz, 6);
        k.tube((i + ring) % 3 ? P.dark : P.bulb, 1.8, 0.2, cx, y + 1.3 - ring * 0.1, cz, 6);
      },
      ring * 0.26,
    );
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
      p.roll < 0.72 ? spikes(k, p, P.frost, P.snow) : p.stage < 0.5 && mast(k, p, p.a > 0.7),
    rubble: P.ice,
    sights: [
      { at: 0.4, x: -12, y: 0.4, r: 9, build: landing },
      { at: 0.78, x: 8, y: 0.4, r: 13, build: base },
    ],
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
    rubble: P.ice,
    sights: [
      { at: 0.2, x: 20, y: 0.6, r: 6, build: crater(6, P.snow, P.dark) },
      { at: 0.5, x: 0, y: 2.7, r: 0.1, build: bridge },
      { at: 0.82, x: -21, y: 0.8, r: 9, build: wreck(0.7, P.steel) },
    ],
  },
  'ice-3': {
    ...night,
    shape: 'plates',
    fog: '#07050f',
    sky: '#8f86c4',
    ground: '#15102a',
    moon: '#b9b4f0',
    low: '#181625',
    high: '#9896bd',
    liquid: '#5a35b8',
    liquidPower: 0.34,
    crowd: 20,
    lamp: '#c0b4ff',
    dust: { color: '#b9a8ff', size: 0.15, speed: 6, drift: 0.3 },
    prop: (k, p) =>
      p.roll < 0.45
        ? spikes(k, p, P.violet, P.frost)
        : p.roll < 0.8
          ? boulders(k, p, P.ice)
          : mast(k, p, true),
    rubble: P.ice,
    sights: [
      { at: 0.3, x: -15, y: 0.2, r: 8, build: wreck(-0.5, P.steel) },
      { at: 0.68, x: 17, y: 0.2, r: 8, build: wreck(2.3, P.rust) },
    ],
  },
  'lava-1': {
    ...night,
    shape: 'crust',
    fog: '#0a0405',
    sky: '#8a6a86',
    ground: '#2a0e0a',
    moon: '#ffb795',
    lamp: '#ffb27a',
    low: '#151214',
    high: '#6b5a57',
    liquid: '#c43009',
    liquidPower: 0.36,
    crowd: 18,
    dust: { color: '#ff9a5a', size: 0.14, speed: 5, drift: -0.2 },
    prop: (k, p) =>
      p.roll < 0.45 ? column(k, p) : p.roll < 0.85 ? boulders(k, p, P.ash) : arch(k, p, P.basalt),
    rubble: P.ash,
    sights: [
      { at: 0.22, x: 15, y: 0.4, r: 8, build: crater(7.5, P.crust, P.lava) },
      { at: 0.5, x: -20, y: 0.6, r: 9, build: cliff },
      { at: 0.8, x: 16, y: 0.4, r: 9, build: crater(8.5, P.crust, P.lava) },
    ],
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
    rubble: P.ash,
    sights: [
      { at: 0.3, x: -17, y: 1.4, r: 11, build: plant },
      { at: 0.75, x: -14, y: 1.4, r: 11, build: plant },
    ],
    // Hlavné potrubie vedie celou trasou.
    trail: (k) => {
      for (const o of [0, 1.7]) k.box(P.rust, 1.1, 1.1, 40, 19 + o, 4.6, 0);
      for (const z of [-15, -5, 5, 15]) {
        k.box(P.dark, 4, 0.5, 0.8, 19.8, 3.9, z);
        for (const o of [-1.4, 3]) k.box(P.dark, 0.5, 6, 0.6, 19 + o, 1, z);
      }
    },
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
    liquid: '#8a2408',
    liquidPower: 0.36,
    level: 0.9,
    crowd: 16,
    dust: { color: '#ff6a2a', size: 0.2, speed: 14, drift: 0.2 },
    prop: (k, p) => (p.roll < 0.45 ? chimney(k, p) : p.roll < 0.75 ? column(k, p) : pipe(k, p)),
    rubble: P.ash,
    sights: [
      { at: 0.35, x: 14, y: 1.6, r: 10, build: plant },
      { at: 0.8, x: -8, y: 1.6, r: 13, build: crucible },
    ],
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
    rubble: P.moss,
    sights: [
      { at: 0.4, x: 9, y: 1.1, r: 13, build: square },
      { at: 0.78, x: -13, y: 1.1, r: 11, build: greenhouse },
    ],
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
    rubble: P.steel,
    sights: [
      { at: 0.45, x: -13, y: 1.2, r: 14, build: spire },
      { at: 0.85, x: 15, y: 1.2, r: 13, build: square },
    ],
  },
  'ice-x': {
    ...night,
    shape: 'trench',
    fog: '#01080a',
    sky: '#5f9aa6',
    ground: '#04181c',
    moon: '#9fdbe6',
    lamp: '#c4fbff',
    low: '#0b171b',
    high: '#3d6670',
    liquid: '#0f8a8a',
    liquidPower: 0.42,
    light: 0.7,
    crowd: 26,
    dust: { color: '#b8fff6', size: 0.09, speed: 2, drift: 0 },
    prop: (k, p) =>
      p.roll < 0.5 ? spikes(k, p, P.ice, P.frost) : p.roll < 0.8 ? pod(k, p) : cell(k, p),
    rubble: P.ice,
    sights: [
      { at: 0.3, x: -4, y: 0.4, r: 9, build: wreck(0.2, P.navy) },
      { at: 0.7, x: 5, y: 0.4, r: 10, build: core },
    ],
  },
  'lava-x': {
    ...night,
    shape: 'plates',
    fog: '#0a0600',
    sky: '#a8926a',
    ground: '#2a1a02',
    moon: '#ffe2a8',
    lamp: '#fff0c4',
    low: '#0d0c0e',
    high: '#2e2a30',
    liquid: '#c98a14',
    liquidPower: 0.27,
    level: 0.4,
    crowd: 18,
    dust: { color: '#ffd23a', size: 0.17, speed: 20, drift: -0.6 },
    prop: (k, p) => (p.roll < 0.6 ? column(k, p) : arch(k, p, P.dark)),
    rubble: P.basalt,
    sights: [
      { at: 0.32, x: -14, y: 0.6, r: 10, build: crater(9, P.basalt, P.spill) },
      { at: 0.75, x: 14, y: 0.6, r: 10, build: cliff },
    ],
  },
  'colony-x': {
    ...night,
    shape: 'streets',
    fog: '#0b0803',
    sky: '#a89878',
    ground: '#1c1408',
    moon: '#e6d6b0',
    lamp: '#ffe6b0',
    low: '#1b1812',
    high: '#544a38',
    liquid: '#5e6a1c',
    liquidPower: 0.4,
    crowd: 34,
    dust: { color: '#d8cfa8', size: 0.13, speed: 12, drift: 0.7 },
    prop: (k, p) =>
      p.roll < 0.45
        ? house(k, p, 1.8, P.window, 0.35)
        : p.roll < 0.8
          ? tank(k, p, P.sulfur)
          : pipe(k, p),
    rubble: P.ash,
    sights: [
      { at: 0.24, x: -17, y: 1.2, r: 9, build: greenhouse },
      { at: 0.72, x: 17, y: 1.2, r: 9, build: greenhouse },
    ],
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
    high: '#66526a',
    liquid: '#8a1f74',
    liquidPower: 0.55,
    crowd: 24,
    dust: { color: '#e07ac8', size: 0.2, speed: 3, drift: -0.4 },
    prop: (k, p) =>
      // Posledné domy mesta sa strácajú pod úľom.
      p.roll > 0.7 && p.stage < 0.35
        ? house(k, p, 2 + p.b * 2.5, P.pink, 0.3)
        : p.roll < 0.3
          ? pod(k, p)
          : p.roll < 0.6
            ? cell(k, p)
            : spikes(k, p, P.bone, P.flesh),
    rubble: P.flesh,
    sights: [
      { at: 0.5, x: 14, y: 0.6, r: 12, build: core },
      { at: 0.92, x: -6, y: 0.6, r: 13, build: core },
    ],
    // Rebrá cez celú šírku, ku koncu hustejšie.
    trail: (k, stage) => {
      for (const z of [-15, -5, 5, 15]) {
        const grown = stage(z);
        if (grown < 0.2 || (grown < 0.6 && Math.abs(z) > 10)) continue;
        const rib = new THREE.TorusGeometry(27, 0.6, 5, 16, Math.PI).scale(1, 0.3, 1);
        k.add(rib, P.bone, 0, -0.6, z);
      }
    },
  },
};
