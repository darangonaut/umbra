import * as THREE from 'three';
import type { Paint } from '@/game/pilot';
import { ENEMIES, type EnemyKind } from '@/game/enemies';
import type { BaseId, Item, Slot } from '@/game/items';
import { BOSS_MODEL } from './bosses';
import { Kit, M, RARITY_GLOW } from './kit';

/** Predok lode hráča mieri na −z, nepriateľov na +z. Čo má meno, tým svet hýbe. */
function named<T extends THREE.Object3D>(object: T, name: string): T {
  object.name = name;
  return object;
}

/** Nátery: čím sa nahradí biely trup, modré krídla, červené pruhy a svetlo motorov. */
const dye = (hull: THREE.Material, wing: THREE.Material, glow: THREE.Material) =>
  new Map<THREE.Material, THREE.Material>([
    [M.hull, hull],
    [M.blue, wing],
    [M.navy, wing],
    [M.red, glow],
    [M.cyan, glow],
  ]);
const PAINT: Record<Paint, Map<THREE.Material, THREE.Material>> = {
  plain: new Map(),
  violet: dye(M.shade, M.dusk, M.violet),
  frost: dye(M.snow, M.frost, M.cyan),
  moss: dye(M.lichen, M.moss, M.green),
  gold: dye(M.shade, M.brass, M.yellow),
};
export function playerShip(gear: Partial<Record<Slot, Item>>, paint: Paint = 'plain'): THREE.Group {
  const ship = buildShip(gear);
  ship.traverse((one) => {
    if (one instanceof THREE.Mesh)
      one.material = PAINT[paint].get(one.material as THREE.Material) ?? one.material;
  });
  return ship;
}
function buildShip(gear: Partial<Record<Slot, Item>>): THREE.Group {
  const k = new Kit();
  const base = gear.hull?.base ?? 'falcon';
  let engines = [-0.36, 0.36];
  let tail = 1.5;
  if (base === 'swift') {
    // Úzky stíhač s krídlami dopredu.
    k.loft(M.hull, [
      [-2.7, 0.03, 0.03, 0.03],
      [-1.5, 0.2, 0.16, 0.12],
      [-0.3, 0.34, 0.3, 0.2],
      [0.9, 0.36, 0.24, 0.2],
      [1.5, 0.24, 0.16, 0.14],
    ]);
    k.wing(M.blue, [0.3, 0, 0.1, 1.2, 0.09], [1.95, -0.05, -0.5, -0.1, 0.03]);
    k.wing(M.hull, [0.3, 0.05, 0.08, 0.32, 0.07], [1.95, -0.02, -0.52, -0.36, 0.04]);
    k.wing(M.dark, [0.28, 0.02, -1.1, -0.6, 0.05], [0.85, 0.05, -0.75, -0.55, 0.02]);
    k.wing(M.navy, [0.25, 0.1, 0.8, 1.5, 0.05], [0.62, 0.7, 1.35, 1.7, 0.03]);
    engines = [-0.2, 0.2];
  } else if (base === 'anvil') {
    // Ťažký bojový trup s bočnými gondolami.
    k.loft(M.hull, [
      [-2, 0.12, 0.08, 0.08],
      [-1.2, 0.5, 0.26, 0.22],
      [0.2, 0.62, 0.42, 0.3],
      [1.2, 0.56, 0.34, 0.28],
      [1.6, 0.4, 0.22, 0.2],
    ]);
    for (const x of [-1.15, 1.15]) {
      k.loft(
        M.navy,
        [
          [-1.3, 0.1, 0.08, 0.08],
          [-0.7, 0.32, 0.24, 0.22],
          [0.9, 0.36, 0.28, 0.24],
          [1.4, 0.24, 0.18, 0.16],
        ],
        x,
        -0.05,
      );
      k.box(M.red, 0.1, 0.05, 0.7, x, 0.25, 0.2);
    }
    k.wing(M.blue, [0.5, 0, -0.3, 1.1, 0.14], [1.9, -0.1, 0.5, 1.15, 0.05]);
    k.wing(M.dark, [0.35, 0.25, 0.6, 1.4, 0.06], [0.7, 0.75, 1.2, 1.6, 0.03]);
    engines = [-1.15, 0, 1.15];
    tail = 1.4;
  } else {
    // Šípové krídlo, dvojité kýly.
    k.loft(M.hull, [
      [-2.5, 0.04, 0.03, 0.03],
      [-1.6, 0.24, 0.16, 0.12],
      [-0.6, 0.42, 0.34, 0.2],
      [0.6, 0.52, 0.3, 0.24],
      [1.45, 0.42, 0.18, 0.16],
    ]);
    k.wing(M.blue, [0.42, 0, -0.7, 1.15, 0.12], [2.05, -0.12, 0.85, 1.25, 0.03]);
    k.wing(M.hull, [0.42, 0.05, -0.72, -0.4, 0.09], [2.05, -0.09, 0.83, 0.98, 0.04]);
    k.wing(M.hull, [0.2, 0.04, -1.7, -0.6, 0.06], [0.62, 0.02, -0.75, -0.5, 0.03]);
    k.wing(M.navy, [0.42, 0.15, 0.6, 1.4, 0.05], [0.72, 0.72, 1.25, 1.65, 0.03]);
    k.wing(M.red, [1.62, -0.06, 0.55, 1.22, 0.05], [1.78, -0.08, 0.68, 1.23, 0.05]);
  }
  k.loft(
    M.glass,
    [
      [-1.45, 0.03, 0.02, 0],
      [-1, 0.15, 0.17, 0],
      [-0.45, 0.17, 0.2, 0],
      [0, 0.08, 0.06, 0],
    ],
    0,
    0.16,
  );
  // Chrbát, mriežky a paneláž: bez nich pôsobí trup ako hračka.
  k.box(M.dark, 0.16, 0.12, 1.1, 0, 0.3, 0.62);
  for (const z of [0.3, 0.55, 0.8]) k.box(M.steel, 0.42, 0.03, 0.06, 0, 0.32, z);
  for (const x of engines) {
    k.barrel(M.dark, 0.21, 0.55, x, 0, tail - 0.05, 8, 0.17);
    k.barrel(M.cyan, 0.13, 0.06, x, 0, tail + 0.22, 8);
  }
  // Vzácnejší trup má svetelné pásy na krídlach a od epického aj prídavné pláty.
  const rare = gear.hull?.rarity ?? 0;
  if (rare >= 2)
    for (const x of [-1, 1]) k.box(RARITY_GLOW[rare]!, 0.07, 0.05, 0.6, x * 0.86, 0.16, 0.62);
  if (rare >= 3)
    for (const x of [-1, 1]) {
      k.box(M.steel, 0.34, 0.1, 0.5, x * 0.62, 0.14, 0.05).rotation.z = x * -0.12;
      k.box(M.hull, 0.24, 0.09, 0.36, x * 0.32, 0.3, -0.12).rotation.z = x * -0.3;
    }
  if (gear.front) {
    const { base: gun, rarity } = gear.front;
    const heavy = gun === 'plasma' ? 0.12 : 0.055;
    for (const x of [-0.58, 0.58]) {
      k.box(M.dark, 0.16, 0.14, 0.6, x, -0.04, -0.1);
      // Vejár má hlavne rozbiehavé, tak ako strieľa.
      for (const turn of gun === 'fan' ? [-0.3, 0, 0.3] : [0])
        k.barrel(M.steel, heavy, 1, x - turn * 0.5, -0.04, -0.75, 6).rotation.y = turn;
      if (rarity >= 2) k.box(RARITY_GLOW[rarity]!, 0.17, 0.05, 0.12, x, 0.05, -0.28);
    }
    if (gear.front.base === 'lance' || gear.front.base === 'arc')
      k.barrel(M.steel, 0.05, 1, 0, -0.08, -2.5, 5);
  }
  if (gear.rear?.base === 'tail' || gear.rear?.base === 'flank')
    for (const x of [-0.95, 0.95]) {
      const side = gear.rear.base === 'flank';
      k.box(M.dark, 0.26, 0.18, 0.4, x, 0.1, 0.7);
      const gun = k.barrel(M.steel, 0.06, 0.9, x * (side ? 1.4 : 1), 0.12, side ? 0.7 : 1.25, 6);
      if (side) gun.rotation.y = Math.PI / 2;
    }
  else if (gear.rear)
    for (const x of [-0.95, 0.95])
      k.loft(
        M.steel,
        [
          [0.2, 0.05, 0.05, 0.05],
          [0.5, 0.12, 0.1, 0.1],
          [1.1, 0.1, 0.08, 0.08],
        ],
        x,
        0.08,
      );
  const flames = engines.slice(0, 3).map((x, i) => {
    const flame = k.add(
      new THREE.ConeGeometry(0.11, 1.3, 6).rotateX(Math.PI / 2),
      M.cyan,
      x,
      0,
      tail + 0.85,
    );
    return named(flame, `flame${i}`);
  });
  return k.done(...flames);
}

export function moduleModel(base: BaseId): THREE.Group {
  const k = new Kit();
  if (base === 'drone') {
    k.loft(M.hull, [
      [-0.7, 0.02, 0.02, 0.02],
      [-0.1, 0.16, 0.12, 0.08],
      [0.4, 0.12, 0.08, 0.08],
    ]);
    k.wing(M.dark, [0.12, 0, -0.1, 0.4, 0.04], [0.5, 0, 0.3, 0.5, 0.02]);
  } else if (base === 'turret') {
    k.tube(M.dark, 0.32, 0.16, 0, 0, 0, 6);
    k.box(M.steel, 0.3, 0.18, 0.36, 0, 0.14, 0);
    for (const x of [-0.08, 0.08]) k.barrel(M.steel, 0.04, 0.6, x, 0.16, -0.42, 5);
  } else if (base === 'pod') {
    k.box(M.navy, 0.46, 0.26, 0.85);
    k.box(M.dark, 0.5, 0.06, 0.5, 0, 0.15, 0.05);
    for (const x of [-0.12, 0.12]) k.barrel(M.ember, 0.06, 0.06, x, 0, -0.43, 6);
  } else {
    k.gem(M.dark, 0.26);
    k.add(new THREE.TorusGeometry(0.58, 0.045, 4, 12).rotateX(Math.PI / 2), M.cyan);
  }
  return k.done();
}

/** Svetelná štrbina namiesto oka. */
const slit = (k: Kit, w: number, y: number, z: number, x = 0, material: THREE.Material = M.eye) =>
  k.box(material, w, 0.06, 0.09, x, y, z);
const nozzle = (k: Kit, x: number, z: number, r = 0.14) => {
  k.barrel(M.dark, r * 1.4, 0.3, x, 0, z, 7);
  k.barrel(M.ember, r, 0.06, x, 0, z - 0.17, 7);
  k.add(
    new THREE.ConeGeometry(r * 0.8, r * 5, 5).rotateX(-Math.PI / 2),
    M.exhaust,
    x,
    0,
    z - r * 3.6,
  );
};
/** Rebrá a rozvody na chrbte väčších strojov. */
const ribs = (k: Kit, w: number, y: number, from: number, to: number, count: number) => {
  for (let i = 0; i < count; i++)
    k.box(M.dark, w, 0.08, 0.1, 0, y, from + ((to - from) * i) / (count - 1));
};

type Build = (k: Kit) => THREE.Object3D[] | void;
const ENEMY: Record<EnemyKind, Build> = {
  ...BOSS_MODEL,
  dart(k) {
    k.loft(M.steel, [
      [1.15, 0.02, 0.02, 0.02],
      [0.3, 0.16, 0.14, 0.08],
      [-0.6, 0.12, 0.1, 0.08],
    ]);
    k.wing(M.maroon, [0.12, 0, 0.35, -0.55, 0.06], [0.95, 0.05, -0.75, -0.95, 0.02]);
    slit(k, 0.14, 0.16, 0.35);
    nozzle(k, 0, -0.65, 0.08);
  },
  fighter(k) {
    k.loft(M.steel, [
      [1.4, 0.05, 0.04, 0.04],
      [0.6, 0.26, 0.24, 0.14],
      [-0.5, 0.36, 0.28, 0.2],
      [-1.1, 0.22, 0.14, 0.12],
    ]);
    k.wing(M.rust, [0.3, 0, 0.1, -0.85, 0.1], [1.3, -0.12, 0.35, -0.2, 0.04]);
    k.wing(M.dark, [1.24, -0.1, 1.15, -0.45, 0.06], [1.36, -0.1, 0.9, -0.35, 0.06]);
    k.wing(M.dark, [0.2, 0.2, -0.5, -1.1, 0.04], [0.4, 0.65, -0.95, -1.3, 0.02]);
    slit(k, 0.26, 0.25, 0.5);
    nozzle(k, 0, -1.15);
  },
  wasp(k) {
    k.loft(M.dark, [
      [1.5, 0.02, 0.02, 0.02],
      [0.7, 0.15, 0.14, 0.1],
      [0.1, 0.22, 0.22, 0.14],
      [-0.3, 0.1, 0.1, 0.08],
      [-0.9, 0.2, 0.18, 0.14],
      [-1.3, 0.04, 0.04, 0.04],
    ]);
    k.wing(M.olive, [0.15, 0.08, 0.35, -0.15, 0.05], [1.2, 0.2, -0.85, -1, 0.02]);
    k.wing(M.steel, [0.1, 0, 0.8, 0.5, 0.04], [0.42, -0.05, 1.35, 1.25, 0.02]);
    slit(k, 0.2, 0.2, 0.42, 0, M.ember);
  },
  gunship(k) {
    k.loft(M.steel, [
      [1.7, 0.16, 0.1, 0.1],
      [0.9, 0.55, 0.34, 0.26],
      [-0.6, 0.72, 0.46, 0.34],
      [-1.5, 0.45, 0.24, 0.22],
    ]);
    k.wing(M.plum, [0.6, 0.05, 0.5, -1.1, 0.2], [1.9, -0.05, 0.1, -0.75, 0.1]);
    for (const x of [-1.75, 1.75]) {
      k.loft(
        M.dark,
        [
          [0.9, 0.1, 0.1, 0.1],
          [0.4, 0.26, 0.22, 0.2],
          [-0.8, 0.26, 0.2, 0.2],
          [-1.1, 0.14, 0.1, 0.1],
        ],
        x,
      );
      for (const o of [-0.09, 0.09]) k.barrel(M.steel, 0.05, 0.9, x + o, 0, 1.2, 5);
      nozzle(k, x, -1.15, 0.12);
    }
    k.box(M.dark, 0.5, 0.2, 1, 0, 0.48, -0.5);
    ribs(k, 0.8, 0.44, 0.1, -1.1, 4);
    slit(k, 0.6, 0.33, 1);
  },
  tower(k) {
    k.tube(M.dark, 0.7, 10, 0, -5.4, 0, 6, 0.36);
    for (const y of [-1.4, -3, -4.6]) k.tube(M.steel, 0.62, 0.16, 0, y, 0, 6);
    k.tube(M.steel, 1.05, 0.22, 0, -0.35, 0, 8);
    // Vrch veže sa otáča za cieľom, preto je samostatný.
    const top = new Kit();
    top.loft(M.rust, [
      [0.8, 0.5, 0.2, 0.2],
      [0.3, 0.78, 0.36, 0.2],
      [-0.6, 0.78, 0.36, 0.2],
      [-0.95, 0.5, 0.2, 0.2],
    ]);
    top.box(M.dark, 0.5, 0.14, 0.9, 0, 0.4, -0.25);
    for (const x of [-0.3, 0.3]) {
      top.barrel(M.steel, 0.1, 1.5, x, 0.1, 1.35, 6);
      top.barrel(M.dark, 0.14, 0.22, x, 0.1, 2.05, 6);
    }
    slit(top, 0.4, 0.34, 0.5);
    const aim = named(top.done(), 'aim');
    k.group.add(aim);
    return [aim];
  },
  mine(k) {
    k.gem(M.dark, 0.55, 0, 0, 0, 1);
    k.add(new THREE.TorusGeometry(0.62, 0.06, 4, 8).rotateX(Math.PI / 2), M.steel);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      k.beam(
        M.steel,
        0.08,
        [Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5],
        [Math.cos(a) * 1.15, 0, Math.sin(a) * 1.15],
      );
    }
    // Mína sa prevracia, preto má svetlo z oboch strán.
    for (const y of [-0.55, 0.55]) k.tube(M.eye, 0.28, 0.08, 0, y, 0, 6);
  },
  rock(k) {
    const g = new THREE.IcosahedronGeometry(1.5, 1);
    const at = g.getAttribute('position');
    // Rovnaké vrcholy musia dostať rovnaký posun, inak sa kameň roztrhne.
    for (let i = 0; i < at.count; i++) {
      const bump = 0.8 + 0.34 * Math.sin(at.getX(i) * 3.1 + at.getY(i) * 5.3 + at.getZ(i) * 4.1);
      at.setXYZ(i, at.getX(i) * bump, at.getY(i) * bump * 0.8, at.getZ(i) * bump);
    }
    g.computeVertexNormals();
    k.add(g, M.rock);
  },
  sniper(k) {
    k.loft(M.dark, [
      [1, 0.12, 0.12, 0.1],
      [0.2, 0.26, 0.24, 0.16],
      [-1, 0.34, 0.2, 0.18],
      [-1.4, 0.16, 0.1, 0.1],
    ]);
    k.wing(M.maroon, [0.28, 0, -0.3, -1.2, 0.08], [1.5, 0.1, -1.25, -1.6, 0.02]);
    for (const x of [-0.13, 0.13]) k.box(M.steel, 0.07, 0.12, 1.9, x, 0, 1.75);
    k.box(M.violet, 0.06, 0.05, 1.5, 0, 0.02, 1.7);
    slit(k, 0.24, 0.24, 0.1, 0, M.violet);
  },
  bomber(k) {
    k.loft(M.bone, [
      [1.1, 0.1, 0.08, 0.1],
      [0.4, 0.5, 0.32, 0.4],
      [-0.5, 0.55, 0.36, 0.42],
      [-1.1, 0.25, 0.14, 0.14],
    ]);
    k.wing(M.steel, [0.45, 0.08, 0.4, -0.9, 0.18], [2.15, 0, -0.55, -1.05, 0.05]);
    k.wing(M.rust, [1.2, 0.06, 0, -0.95, 0.15], [1.45, 0.05, -0.12, -0.98, 0.14]);
    for (const x of [-0.95, 0.95]) nozzle(k, x, -0.95, 0.15);
    for (const x of [-0.7, 0.7])
      k.loft(
        M.dark,
        [
          [0.7, 0.05, 0.05, 0.05],
          [0.3, 0.16, 0.14, 0.14],
          [-0.4, 0.14, 0.12, 0.12],
        ],
        x,
        -0.3,
      );
    ribs(k, 0.6, 0.36, 0.1, -0.8, 3);
    slit(k, 0.4, 0.28, 0.65, 0, M.ember);
  },
  hauler(k) {
    k.loft(M.steel, [
      [1.9, 0.2, 0.14, 0.12],
      [1.2, 0.42, 0.34, 0.24],
      [0.9, 0.24, 0.2, 0.18],
      [-1.7, 0.24, 0.2, 0.18],
      [-2, 0.4, 0.3, 0.24],
    ]);
    for (const z of [0.4, -0.5, -1.4])
      for (const x of [-0.75, 0.75]) {
        k.box(z === -0.5 ? M.steel : M.bone, 0.8, 0.6, 0.78, x, 0, z);
        k.box(M.gold, 0.82, 0.05, 0.12, x, 0.3, z + 0.2);
        k.box(M.dark, 0.84, 0.64, 0.08, x, 0, z);
      }
    for (const x of [-0.25, 0.25]) nozzle(k, x, -2.1);
    slit(k, 0.4, 0.3, 1.45, 0, M.yellow);
  },
  spinner(k) {
    k.tube(M.dark, 0.85, 0.4, 0, 0, 0, 8, 0.6);
    k.tube(M.plum, 0.5, 0.4, 0, 0.35, 0, 8, 0.3);
    k.tube(M.violet, 0.28, 0.08, 0, 0.58, 0, 8);
    const wheel = new Kit();
    wheel.add(new THREE.TorusGeometry(1.45, 0.11, 4, 16).rotateX(Math.PI / 2), M.hull);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      wheel.beam(
        M.steel,
        0.06,
        [Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5],
        [Math.cos(a) * 1.4, 0, Math.sin(a) * 1.4],
      );
      const blade = wheel.box(M.rust, 0.5, 0.16, 0.24, Math.cos(a) * 1.5, 0, Math.sin(a) * 1.5);
      blade.rotation.y = -a + 0.5;
    }
    const spin = named(wheel.done(), 'spin');
    k.group.add(spin);
    return [spin];
  },
  carrier(k) {
    k.loft(M.steel, [
      [2.4, 0.3, 0.16, 0.16],
      [1.4, 0.85, 0.36, 0.3],
      [-1.2, 1, 0.42, 0.36],
      [-2.2, 0.6, 0.24, 0.24],
    ]);
    // Nosníky držia šachty pri trupe.
    for (const z of [0.7, -0.9]) k.box(M.dark, 3.2, 0.24, 0.32, 0, 0, z);
    for (const x of [-1.7, 1.7]) {
      k.loft(
        M.maroon,
        [
          [1.5, 0.3, 0.2, 0.2],
          [0.9, 0.55, 0.32, 0.28],
          [-1.4, 0.55, 0.32, 0.28],
          [-1.9, 0.3, 0.16, 0.16],
        ],
        x,
      );
      k.box(M.dark, 0.6, 0.06, 1.5, x, 0.32, -0.3);
      for (const z of [0.3, -0.2, -0.7]) k.box(M.ember, 0.4, 0.05, 0.06, x, 0.36, z);
      nozzle(k, x, -1.95, 0.2);
    }
    k.loft(
      M.dark,
      [
        [-0.2, 0.2, 0.2, 0],
        [-0.7, 0.32, 0.45, 0],
        [-1.5, 0.28, 0.35, 0],
      ],
      0,
      0.35,
    );
    ribs(k, 0.95, 0.42, 1.1, 0, 4);
    slit(k, 0.36, 0.66, -0.42);
  },
  warden(k) {
    k.tube(M.dark, 1.35, 0.3, 0, -0.05, 0, 6, 1.1);
    k.tube(M.steel, 0.85, 0.35, 0, 0.25, 0, 6, 0.55);
    k.tube(M.dark, 0.44, 0.14, 0, 0.46, 0, 6);
    slit(k, 0.5, 0.56, 0);
    for (let i = 0; i < 6; i++) {
      const a = ((i + 0.5) / 6) * Math.PI * 2;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      k.box(M.rust, 0.6, 0.3, 0.55, c * 1.35, 0, s * 1.35).rotation.y = -a;
      k.beam(M.steel, 0.08, [c * 1.5, 0, s * 1.5], [c * 2, 0, s * 2]);
    }
  },
  cannon(k) {
    k.tube(M.dark, 1.3, 0.4, 0, -0.1, 0, 8, 1.15);
    const top = new Kit();
    top.loft(
      M.steel,
      [
        [0.9, 0.4, 0.2, 0.1],
        [0.1, 0.75, 0.5, 0.1],
        [-0.9, 0.5, 0.32, 0.1],
      ],
      0,
      0.2,
    );
    for (const x of [-0.28, 0.28]) {
      top.barrel(M.dark, 0.13, 2, x, 0.32, 1.5, 7);
      top.barrel(M.hull, 0.18, 0.3, x, 0.32, 2.35, 7);
    }
    slit(top, 0.6, 0.62, 0.5);
    const aim = named(top.done(), 'aim');
    k.group.add(aim);
    return [aim];
  },
  furnace(k) {
    k.tube(M.dark, 1.45, 1.1, 0, 0, 0, 8, 1.15);
    k.tube(M.ember, 0.62, 0.06, 0, 0.58, 0, 8);
    k.add(new THREE.TorusGeometry(0.85, 0.12, 4, 8).rotateX(Math.PI / 2), M.steel, 0, 0.58, 0);
    k.barrel(M.steel, 0.42, 1.2, 0, -0.1, 1.4, 8, 0.5);
    k.barrel(M.ember, 0.26, 0.08, 0, -0.1, 2, 8);
  },
  pylon(k) {
    k.tube(M.dark, 1.45, 0.6, 0, -0.1, 0, 6, 1.05);
    k.add(new THREE.TorusGeometry(1.2, 0.07, 4, 6).rotateX(Math.PI / 2), M.violet, 0, 0.24, 0);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      k.beam(
        M.steel,
        0.13,
        [Math.cos(a) * 1.25, 0, Math.sin(a) * 1.25],
        [Math.cos(a) * 0.4, 1.9, Math.sin(a) * 0.4],
      );
    }
    k.tube(M.violet, 0.42, 1.5, 0, 0.95, 0, 6, 0.26);
  },
  wagon(k) {
    k.box(M.dark, 1.7, 0.5, 2.7, 0, -0.1, 0);
    k.box(M.rust, 1.9, 0.5, 2.1, 0, 0.25, 0);
    for (const z of [-0.8, 0, 0.8]) k.box(M.steel, 2, 0.12, 0.14, 0, 0.5, z);
    k.box(M.steel, 0.24, 0.16, 1.1, 0, -0.1, 1.8);
    const top = new Kit();
    top.tube(M.dark, 0.62, 0.35, 0, 0.68, 0, 7, 0.45);
    for (const x of [-0.16, 0.16]) top.barrel(M.hull, 0.09, 1.3, x, 0.75, 0.85, 6);
    slit(top, 0.36, 0.9, 0.18);
    const aim = named(top.done(), 'aim');
    k.group.add(aim);
    return [aim];
  },
  tanker(k) {
    k.box(M.dark, 1.5, 0.4, 2.7, 0, -0.2, 0);
    k.barrel(M.steel, 0.88, 2.3, 0, 0.3, 0, 9);
    for (const z of [-0.8, 0.8]) k.barrel(M.dark, 0.94, 0.2, 0, 0.3, z, 9);
    k.tube(M.dark, 0.42, 0.2, 0, 1.15, 0, 7);
    k.tube(M.ember, 0.24, 0.06, 0, 1.27, 0, 7);
    k.box(M.steel, 0.24, 0.16, 1.1, 0, -0.1, 1.8);
  },
  /** Vonkajšia strana mieri na +z, svet ju otáča od stredu. */
  plate(k) {
    k.slab(
      M.bone,
      [
        [0, 1.15],
        [1.1, 0.75],
        [1.7, -0.15],
        [1.35, -0.45],
        [0, 0.25],
      ],
      0.8,
      0,
      true,
      0.08,
    );
    k.box(M.dark, 0.5, 0.95, 0.7, 0, 0, 0.55);
    k.box(M.gold, 0.12, 1, 0.75, 0, 0, 0.55);
  },
  talon(k) {
    // Dopredu zahnuté krídla a zobák, aby bolo jasné, ktorým koncom udrie.
    k.loft(M.steel, [
      [4.3, 0.04, 0.05, 0.12],
      [3, 0.34, 0.34, 0.4],
      [1.4, 0.85, 0.7, 0.55],
      [-1, 1, 0.75, 0.55],
      [-2.7, 0.5, 0.35, 0.3],
    ]);
    k.wing(M.navy, [0.8, 0.15, 0.9, -1.7, 0.34], [4.4, -0.1, 1.5, 0.3, 0.12]);
    k.wing(M.hull, [4.2, -0.1, 1.9, 0.3, 0.14], [4.9, -0.2, 3.4, 3.1, 0.03]);
    k.wing(M.bone, [0.8, 0.44, 0.95, 0.6, 0.08], [4.4, 0, 1.55, 1.3, 0.05]);
    k.wing(M.dark, [0.4, 0.3, -1.5, -2.6, 0.14], [1.6, 0.9, -3, -3.5, 0.03]);
    for (const x of [-0.42, 0.42]) slit(k, 0.44, 0.56, 2.1, x);
    ribs(k, 0.9, 0.76, 1, -1.2, 6);
    for (const x of [-0.62, 0.62]) nozzle(k, x, -2.6, 0.3);
  },
  convoy(k) {
    k.loft(M.rust, [
      [3.1, 0.7, 0.3, 0.5],
      [2.2, 1.3, 0.9, 0.7],
      [-1.6, 1.45, 1, 0.7],
      [-2.5, 1.1, 0.7, 0.6],
    ]);
    // Pluh pred lokomotívou.
    k.slab(
      M.steel,
      [
        [0, 4.4],
        [1.9, 2.9],
        [1.9, 2.3],
        [0, 3.4],
      ],
      0.9,
      -0.1,
      true,
    );
    k.barrel(M.dark, 0.72, 3, 0, 0.95, 0.3, 9);
    for (const z of [1.3, 0.3, -0.7]) k.barrel(M.steel, 0.78, 0.16, 0, 0.95, z, 9);
    k.box(M.dark, 1.7, 0.9, 1, 0, 1.2, -1.7);
    slit(k, 1.2, 1.5, -1.18, 0, M.window);
    for (const x of [-0.6, 0.6]) slit(k, 0.5, 0.82, 2.25, x);
    for (const side of [-1, 1])
      for (const z of [0.9, 0, -0.9]) {
        k.tube(M.dark, 0.2, 0.7, side * 1.1, 1.1, z, 6, 0.26);
        k.tube(M.ember, 0.15, 0.05, side * 1.1, 1.46, z, 6);
      }
  },
  orloj(k) {
    k.tube(M.dark, 2.8, 0.8, 0, 0, 0, 12, 2.5);
    k.tube(M.plum, 2.15, 0.3, 0, 0.5, 0, 12, 2.05);
    k.add(new THREE.TorusGeometry(2.4, 0.12, 4, 24).rotateX(Math.PI / 2), M.gold, 0, 0.45, 0);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const mark = k.box(
        i % 3 ? M.bone : M.window,
        i % 3 ? 0.3 : 0.5,
        0.08,
        0.12,
        Math.cos(a) * 1.75,
        0.68,
        Math.sin(a) * 1.75,
      );
      mark.rotation.y = -a;
    }
    // Rameno smerom k hráčovi, nech ciferník nie je len kruh.
    k.loft(M.steel, [
      [3.9, 0.12, 0.12, 0.2],
      [2.9, 0.6, 0.35, 0.4],
      [2.2, 0.75, 0.45, 0.4],
    ]);
    slit(k, 0.6, 0.42, 2.95);
    const hands = new Kit();
    hands.box(M.hull, 0.16, 0.1, 1.9, 0, 0.8, 0.75);
    hands.box(M.hull, 1.25, 0.1, 0.22, 0.45, 0.9, 0);
    hands.tube(M.eye, 0.3, 0.16, 0, 0.98, 0, 8);
    const spin = named(hands.done(), 'spin');
    k.group.add(spin);
    return [spin];
  },
  icebreaker(k) {
    k.loft(M.steel, [
      [4.4, 0.15, 0.2, 0.3],
      [2.8, 1.2, 0.7, 0.7],
      [0.4, 1.9, 1, 0.8],
      [-2.4, 2.1, 1, 0.8],
      [-3.5, 1.3, 0.6, 0.6],
    ]);
    k.wing(M.navy, [1.7, 0.1, 0.4, -2.6, 0.45], [6.3, 0, -0.5, -1.7, 0.2]);
    k.wing(M.dark, [2.6, 0.3, -0.4, -2, 0.3], [3, 0.3, -0.5, -2, 0.3]);
    k.wing(M.bone, [1.7, 0.5, 0.45, 0.1, 0.12], [6.3, 0.16, -0.45, -0.7, 0.08]);
    // Klinová radlica s hrubými zubami, ktorou láme ľad.
    k.slab(
      M.hull,
      [
        [0, 5.5],
        [3.1, 3.3],
        [3.3, 2.3],
        [1.2, 3.5],
        [0, 4.2],
      ],
      1,
      0,
      true,
    );
    for (const side of [-1, 1])
      for (let i = 0; i < 4; i++) {
        const tooth = new THREE.ConeGeometry(0.3, 1.1, 4).rotateX(Math.PI / 2);
        k.add(tooth, M.steel, side * (0.4 + i * 0.82), 0.1, 5.55 - i * 0.6);
      }
    k.loft(
      M.dark,
      [
        [-0.6, 0.5, 0.3, 0],
        [-1.2, 0.8, 0.8, 0],
        [-2.6, 0.7, 0.6, 0],
      ],
      0,
      0.9,
    );
    slit(k, 0.9, 1.52, -0.95, 0, M.window);
    ribs(k, 1.7, 1, 1.4, -0.3, 6);
    for (const x of [-0.7, 0.7]) slit(k, 0.8, 0.78, 2, x);
    for (const x of [-1.2, 0, 1.2]) nozzle(k, x, -3.6, 0.3);
  },
  smelter(k) {
    k.tube(M.dark, 3.3, 1, 0, 0, 0, 12, 2.8);
    k.tube(M.steel, 2.5, 0.4, 0, 0.6, 0, 12, 2.2);
    k.tube(M.ember, 1.5, 0.08, 0, 0.82, 0, 12);
    // Mreža nad tavným kotlom.
    for (const o of [-0.9, -0.3, 0.3, 0.9]) k.box(M.dark, 3, 0.14, 0.14, 0, 0.95, o);
    k.box(M.steel, 1.5, 0.4, 0.7, 0, 1.15, 0);
    slit(k, 1.1, 1.38, 0.1);
    for (const side of [-1, 1]) {
      for (const z of [-0.4, 0.4]) k.beam(M.steel, 0.16, [side * 2.6, 0, z], [side * 6.2, 0, z]);
      k.box(M.rust, 0.7, 0.5, 1.2, side * 4.2, 0, 0);
      k.beam(M.steel, 0.22, [side * 1.9, 0.2, 2.2], [side * 3, 0, 3.6]);
      k.beam(M.steel, 0.16, [side * 3, 0, 3.6], [side * 1.9, -0.1, 4.6]);
      k.tube(M.dark, 0.4, 2, side * 1.5, 1, -2.2, 8, 0.32);
    }
    const wheel = new Kit();
    wheel.add(new THREE.TorusGeometry(3.15, 0.1, 4, 24).rotateX(Math.PI / 2), M.steel);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      wheel.box(M.gold, 0.5, 0.3, 0.3, Math.cos(a) * 3.3, 0, Math.sin(a) * 3.3).rotation.y = -a;
    }
    const spin = named(wheel.done(), 'spin');
    k.group.add(spin);
    return [spin];
  },
  mother(k) {
    k.loft(M.dark, [
      [4.8, 0.1, 0.1, 0.1],
      [2.6, 0.9, 0.8, 0.6],
      [0.6, 2, 1.6, 1],
      [-1.4, 2.2, 1.5, 1],
      [-3, 1.1, 0.7, 0.6],
      [-4.4, 0.2, 0.1, 0.1],
    ]);
    k.wing(M.plum, [1.7, 0.2, 1.2, -1.8, 0.5], [7.4, 0, 0.2, -1.6, 0.12]);
    k.wing(M.bone, [1.8, 0.66, 1.2, 0.8, 0.14], [7.4, 0.12, 0.24, -0.1, 0.06]);
    k.wing(M.maroon, [1.2, 0.3, 2.2, 0.6, 0.3], [4.6, 0.1, 3.9, 3.1, 0.05]);
    k.wing(M.bone, [1.2, 0.56, 2.25, 1.95, 0.1], [4.6, 0.16, 3.95, 3.75, 0.05]);
    k.wing(M.steel, [0.9, 0.2, -1.8, -3, 0.2], [2.8, 0.5, -4.4, -4.9, 0.04]);
    // Chrbtica z článkov.
    for (let i = 0; i < 9; i++)
      k.box(
        M.steel,
        1.1 - Math.abs(i - 4) * 0.14,
        0.2,
        0.26,
        0,
        1.55 - Math.abs(i - 4) * 0.16,
        2.2 - i * 0.6,
      );
    for (let i = 0; i < 5; i++)
      for (const side of [-1, 1])
        slit(k, 0.42, 0.62 - i * 0.07, 0.35 - i * 0.12, side * (2.3 + i * 0.85));
    slit(k, 0.7, 0.95, 2.5);
    k.tube(M.violet, 0.45, 0.1, 0, 1.68, -0.2, 6);
    const wheel = new Kit();
    wheel.add(new THREE.TorusGeometry(3.5, 0.08, 4, 28).rotateX(Math.PI / 2), M.steel);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      wheel.box(M.dark, 0.6, 0.24, 0.4, Math.cos(a) * 3.5, 0, Math.sin(a) * 3.5).rotation.y = -a;
      wheel.box(M.violet, 0.3, 0.05, 0.08, Math.cos(a) * 3.5, 0.15, Math.sin(a) * 3.5).rotation.y =
        -a;
    }
    const spin = named(wheel.done(), 'spin');
    k.group.add(spin);
    return [spin];
  },
};

export function enemyModel(kind: EnemyKind, leader = false): THREE.Group {
  const k = new Kit();
  const live = ENEMY[kind](k) ?? [];
  if (leader) {
    // Veliteľ má chrbtové hroty a zlatý pás, nie len krúžok okolo seba.
    const r = ENEMIES[kind].radius;
    for (const side of [-1, 1])
      k.beam(
        M.gold,
        0.09 * r,
        [side * r * 0.3, r * 0.2, -r * 0.2],
        [side * r * 0.62, r * 0.75, -r * 1.25],
      );
    k.box(M.gold, r * 0.7, 0.1, r * 0.16, 0, r * 0.42, -r * 0.1);
  }
  return k.done(...live);
}

/** Čo ostane na bossovi po zničenej časti. */
export function stumpModel(): THREE.Group {
  const k = new Kit();
  k.tube(M.dark, 1.1, 0.5, 0, 0.1, 0, 7, 0.7);
  k.tube(M.coal, 0.5, 0.08, 0, 0.38, 0, 6);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.26 + 0.4;
    k.beam(
      M.dark,
      0.08,
      [Math.cos(a) * 0.6, 0.2, Math.sin(a) * 0.6],
      [Math.cos(a) * 1.1, 0.5 + (i % 3) * 0.3, Math.sin(a) * 1.1],
    );
  }
  return k.done();
}
