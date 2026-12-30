import * as THREE from 'three';
import { MEND, type Ray } from '@/game/bosses';
import type { EnemyKind } from '@/game/enemies';
import type { Enemy } from '@/game/flight';
import { Kit, M } from './kit';

/** Bossovia nekonečného letu a ich časti. Predok mieri na +z ako u ostatných nepriateľov; čo má meno, tým hýbe `pose`. */
const TAU = Math.PI * 2;
function piece(k: Kit, part: Kit, name: string): THREE.Group {
  const group = part.done();
  group.name = name;
  k.group.add(group);
  return group;
}
const hoop = (k: Kit, m: THREE.Material, r: number, w: number, arc = TAU, sides = 20) =>
  k.add(new THREE.TorusGeometry(r, w, 5, sides, arc).rotateX(Math.PI / 2), m, 0, 0, 0);

export const BOSS_MODEL = {
  collector(k: Kit) {
    k.loft(M.rust, [
      [3, 0.9, 0.5, 0.5],
      [1.4, 1.9, 1.1, 0.8],
      [-1.4, 2.2, 1.3, 1],
      [-3.6, 1.4, 0.8, 0.7],
    ]);
    // Každý plát je z iného stroja.
    k.box(M.olive, 2.1, 0.35, 2.4, 0.2, 1.3, -0.9);
    k.box(M.steel, 1.2, 0.5, 1, -0.7, 1.5, 0.6);
    k.box(M.dark, 5.8, 0.6, 0.9, 0, 0.1, -0.2);
    for (const s of [-1, 1]) {
      k.beam(M.steel, 0.24, [s * 1.6, 0.4, -0.4], [s * 4.4, 0.9, -1]);
      k.beam(M.bone, 0.2, [s * 4.4, 0.9, -1], [s * 5.2, 0.2, 0.6]);
      k.gem(M.dark, 0.45, s * 4.4, 0.9, -1);
      k.barrel(M.exhaust, 0.5, 0.3, s * 0.9, 0, -3.7, 7);
      k.box(M.steel, 0.2, 0.3, 1.7, s * 0.5, 0.2, 3.4).rotation.y = s * 0.25;
    }
    k.box(M.eye, 0.9, 0.12, 0.2, 0.3, 1, 2);
    k.tube(M.eye, 0.22, 0.2, -0.7, 1.85, 0.6, 6);
  },
  /** Slabý diel steny: hrdzavý a presvitá z neho žiara. */
  rampart(k: Kit) {
    k.box(M.rust, 4.7, 1.4, 2.8);
    k.box(M.dark, 3.4, 0.5, 2, 0, 0.8, 0);
    for (const x of [-1, 0, 1]) k.box(M.ember, 0.35, 0.12, 1.6, x, 1.1, 0);
    k.beam(M.steel, 0.14, [-2.2, 0.8, -1.3], [2.2, 0.9, 1.3]);
  },
  brick(k: Kit) {
    k.box(M.dark, 4.7, 1.8, 3.2);
    k.box(M.steel, 4.3, 0.4, 2.6, 0, 1.05, -0.2);
    k.box(M.maroon, 4.7, 0.5, 0.5, 0, 0.7, 1.6);
    k.box(M.rust, 0.5, 2.1, 3.5, -2.1, 0, 0);
    k.tube(M.dark, 0.95, 0.6, 0, 1.4, -0.1, 8, 0.75);
    for (const x of [-0.3, 0.3]) k.barrel(M.steel, 0.17, 2.2, x, 1.45, 1.4, 6);
    k.box(M.eye, 0.8, 0.1, 0.16, 0, 1.76, 0.1);
  },
  /** Loď hráča, len väčšia, čierna a otočená proti nemu. */
  echo(k: Kit) {
    k.loft(M.dark, [
      [4.6, 0.05, 0.05, 0.05],
      [2.6, 0.45, 0.4, 0.3],
      [0.2, 0.85, 0.75, 0.5],
      [-2, 0.95, 0.6, 0.5],
      [-3, 0.6, 0.35, 0.3],
    ]);
    k.wing(M.plum, [0.7, 0, 0.8, -2.2, 0.24], [4.4, -0.1, -1.6, -2.8, 0.06]);
    k.wing(M.maroon, [0.7, 0.14, 0.85, 0.3, 0.16], [4.4, 0, -1.55, -1.85, 0.06]);
    k.wing(M.steel, [0.6, 0.2, -1.6, -3, 0.12], [1.7, 1.5, -2.8, -3.5, 0.05]);
    k.loft(
      M.glass,
      [
        [2, 0.1, 0.1, 0.1],
        [1.2, 0.3, 0.42, 0.1],
        [0, 0.3, 0.4, 0.1],
        [-0.6, 0.1, 0.1, 0.1],
      ],
      0,
      0.5,
    );
    for (const s of [-1, 1]) {
      k.barrel(M.steel, 0.14, 2, s * 2, -0.1, 0.4, 6);
      k.barrel(M.exhaust, 0.34, 0.3, s * 0.45, 0.05, -3.05, 7);
      k.box(M.eye, 0.9, 0.08, 0.1, s * 2.6, 0.12, -0.6).rotation.y = s * 0.55;
    }
    k.box(M.eye, 0.5, 0.1, 0.16, 0, 0.55, 2.4);
    const shield = new Kit();
    hoop(shield, M.violet, 5.2, 0.09, TAU, 9);
    hoop(shield, M.violet, 4.8, 0.04, TAU, 9);
    return [piece(k, shield, 'shield')];
  },
  /** Stojaci vrták: zhora vidno čeľuste a jadro uprostred. */
  borer(k: Kit) {
    k.tube(M.rust, 3, 5, 0, -2.6, 0, 10, 2.6);
    for (let i = 0; i < 3; i++) k.tube(M.steel, 3.25 - i * 0.12, 0.5, 0, -0.7 - i * 1.5, 0, 10);
    k.tube(M.coal, 1.7, 0.2, 0, 0.02, 0, 10);
    k.gem(M.ember, 1.05, 0, 0.3, 0, 1);
    return Array.from({ length: 6 }, (_, i) => {
      const jaw = new Kit();
      jaw.loft(M.bone, [
        [1.4, 0.75, 0.5, 0.5],
        [2.8, 0.85, 0.7, 0.4],
        [4.2, 0.45, 0.5, 0.2],
        [5.2, 0.05, 0.1, 0.05],
      ]);
      jaw.box(M.dark, 0.5, 0.3, 1.6, 0, 0.62, 2.6);
      const group = piece(k, jaw, `jaw${i}`);
      group.rotation.y = (i / 6) * TAU;
      return group;
    });
  },
  conductor(k: Kit) {
    k.loft(M.dark, [
      [2.8, 0.1, 0.1, 0.1],
      [1.4, 0.9, 1, 0.5],
      [-0.6, 1.2, 1.5, 0.7],
      [-2.6, 0.5, 0.6, 0.4],
      [-4.2, 0.1, 0.1, 0.1],
    ]);
    k.wing(M.navy, [0.8, 0.3, 0.6, -2.4, 0.3], [2.6, 0, -2.6, -4.8, 0.06]);
    k.wing(M.brass, [0.8, 0.45, 0.66, 0.3, 0.14], [2.6, 0.08, -2.5, -2.9, 0.05]);
    k.tube(M.brass, 0.7, 0.2, 0, 1.55, -0.6, 8);
    k.tube(M.eye, 0.4, 0.2, 0, 1.68, -0.6, 8);
    k.box(M.eye, 0.8, 0.1, 0.16, 0, 0.95, 1.5);
    return [-1, 1].map((s) => {
      const arm = new Kit();
      arm.beam(M.steel, 0.2, [0, 0, 0], [s * 2, 0.4, 0.4]);
      arm.beam(M.steel, 0.15, [s * 2, 0.4, 0.4], [s * 3.4, 0.2, 2]);
      arm.beam(M.window, 0.08, [s * 3.4, 0.2, 2], [s * 4.2, 0.3, 4.6]);
      arm.gem(M.brass, 0.32, s * 2, 0.4, 0.4);
      arm.gem(M.eye, 0.2, s * 4.2, 0.3, 4.6);
      const group = piece(k, arm, s < 0 ? 'left' : 'right');
      group.position.set(s * 0.9, 0.5, 0);
      return group;
    });
  },
  drone(k: Kit) {
    k.slab(
      M.dark,
      [
        [0, 1.3],
        [0.8, 0.1],
        [1.5, -0.9],
        [0.3, -0.6],
        [-0.3, -0.6],
        [-1.5, -0.9],
        [-0.8, 0.1],
      ],
      0.35,
      0,
      false,
      0.08,
    );
    k.box(M.brass, 0.3, 0.3, 1, 0, 0.25, 0);
    k.box(M.eye, 0.34, 0.1, 0.16, 0, 0.42, 0.55);
  },
  /** Polmesiac vypuklý na +x; svet ho otáča chrbtom od druhého Blíženca. */
  gemini(k: Kit) {
    crescent(k);
  },
  sibling(k: Kit) {
    crescent(k);
  },
  weaver(k: Kit) {
    k.loft(M.dark, [
      [-4.4, 0.3, 0.2, 0.2],
      [-3.2, 1.7, 1.5, 0.8],
      [-1.4, 2, 1.8, 1],
      [-0.2, 0.8, 0.7, 0.6],
    ]);
    k.loft(M.plum, [
      [-0.4, 0.8, 0.7, 0.5],
      [0.8, 1.3, 0.8, 0.6],
      [2, 0.9, 0.5, 0.4],
      [2.6, 0.3, 0.2, 0.2],
    ]);
    for (let i = 0; i < 4; i++) {
      const off = Math.abs(i - 1.4);
      k.box(M.maroon, 1.7 - off * 0.4, 0.2, 0.26, 0, 1.75 - off * 0.2, -1.2 - i * 0.7);
    }
    for (const s of [-1, 1]) {
      k.box(M.eye, 0.34, 0.1, 0.16, s * 0.42, 0.75, 1.75);
      k.box(M.eye, 0.22, 0.1, 0.16, s * 0.3, 0.62, 2.1);
    }
    k.gem(M.eye, 0.4, 0, 0.5, -4.2);
    return [-1, 1].flatMap((s, side) =>
      [0, 1, 2, 3].map((i) => {
        const leg = new Kit();
        const a = -0.75 + i * 0.5;
        const knee: [number, number, number] = [s * 3, 2, a * 2.6];
        leg.beam(M.steel, 0.2, [s * 0.8, 0.3, a], knee);
        leg.beam(M.bone, 0.13, knee, [s * 5.6, -0.8, a * 6]);
        leg.gem(M.rust, 0.32, ...knee);
        return piece(k, leg, `leg${side * 4 + i}`);
      }),
    );
  },
  knot(k: Kit) {
    k.tube(M.dark, 0.95, 0.6, 0, 0, 0, 6, 0.65);
    k.gem(M.eye, 0.45, 0, 0.5, 0, 1);
  },
  magnet(k: Kit) {
    k.loft(M.dark, [
      [-4.2, 0.6, 0.4, 0.4],
      [-3, 2.2, 1.1, 0.9],
      [-0.8, 2.6, 1.4, 1],
      [0.6, 1.7, 0.9, 0.7],
      [1.4, 0.7, 0.4, 0.4],
    ]);
    k.wing(M.maroon, [1.8, 0.2, -0.6, -3.2, 0.7], [4.9, 0.1, -0.2, -2, 0.5]);
    for (const s of [-1, 1]) {
      k.box(M.steel, 1.9, 1.5, 4.6, s * 4.7, 0, 0.9);
      k.box(M.bone, 2.1, 1.7, 1.1, s * 4.7, 0, 3.6);
      for (let i = 0; i < 5; i++) k.box(M.rust, 2.2, 1.8, 0.34, s * 4.7, 0, -0.9 + i * 0.8);
      k.box(M.eye, 1.3, 0.12, 0.3, s * 4.7, 0.9, 3.6);
    }
    for (let i = 0; i < 4; i++)
      k.box(M.steel, 1.5 - i * 0.2, 0.25, 0.3, 0, 1.45 - i * 0.15, -0.6 - i * 0.8);
    k.tube(M.eye, 0.55, 0.16, 0, 1.2, 0.3, 6);
  },
  scrap(k: Kit) {
    k.box(M.steel, 1.5, 0.4, 1.1);
    k.box(M.rust, 0.7, 0.6, 1.5, 0.3, 0.1, 0).rotation.y = 0.7;
    k.beam(M.dark, 0.14, [-1.1, 0, -0.6], [1.1, 0.3, 0.7]);
  },
  swarm(k: Kit) {
    k.gem(M.plum, 1.2, 0, 0, 0, 0);
    k.gem(M.violet, 0.7, 0, 0.7, 0, 1);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      k.beam(M.steel, 0.1, [0, 0, 0], [Math.cos(a) * 1.9, 0.1, Math.sin(a) * 1.9]);
    }
  },
  cell(k: Kit) {
    k.slab(
      M.dark,
      [
        [0, 1.15],
        [0.85, -0.2],
        [0.4, -0.9],
        [-0.4, -0.9],
        [-0.85, -0.2],
      ],
      0.35,
      0,
      false,
      0.08,
    );
    k.box(M.maroon, 0.26, 0.3, 1, 0, 0.25, -0.1);
    k.box(M.eye, 0.3, 0.1, 0.16, 0, 0.42, 0.5);
  },
  /** Presýpacie hodiny naležato, držia ich dva kruhy. */
  timeless(k: Kit) {
    for (const s of [-1, 1]) {
      k.add(
        new THREE.CylinderGeometry(0.35, 2.1, 3, 7).rotateX((s * -Math.PI) / 2),
        M.dark,
        0,
        0,
        s * 1.7,
      );
      k.add(
        new THREE.CylinderGeometry(2.4, 2.4, 0.5, 7).rotateX(Math.PI / 2),
        M.bone,
        0,
        0,
        s * 3.4,
      );
      for (let i = 0; i < 3; i++)
        k.box(M.snow, 0.12, 0.12, 2, (i - 1) * 0.6, 1.25, s * 2).rotation.x = s * -0.5;
      k.beam(M.steel, 0.14, [s * 2, 0.6, -3.3], [s * 2, 0.6, 3.3]);
    }
    k.gem(M.violet, 0.7, 0, 0.3, 0, 1);
    k.box(M.eye, 1.4, 0.1, 0.16, 0, 1.6, 3.5);
    return [4.2, 5.2].map((r, i) => {
      const ring = new Kit();
      hoop(ring, i ? M.steel : M.plum, r, i ? 0.13 : 0.22, TAU * 0.86, 26);
      for (let n = 0; n < 6; n++) {
        const a = (n / 7) * TAU;
        const at = [Math.cos(a) * r, 0.05, Math.sin(a) * r] as const;
        ring.box(i ? M.violet : M.bone, 0.7, 0.3, 0.3, ...at).rotation.y = -a;
      }
      return piece(k, ring, `ring${i}`);
    });
  },
} satisfies Partial<Record<EnemyKind, (k: Kit) => THREE.Object3D[] | void>>;

function crescent(k: Kit) {
  k.slab(
    M.dark,
    [
      [-0.6, -3.6],
      [1.4, -3],
      [2.7, -1.3],
      [2.9, 0.6],
      [2, 2.4],
      [0.2, 3.6],
      [1.1, 1.6],
      [1.1, -0.6],
      [0.4, -2.2],
    ],
    0.9,
    0,
    false,
    0.2,
  );
  k.slab(
    M.maroon,
    [
      [1.4, -2.2],
      [2.3, -0.9],
      [2.4, 0.5],
      [1.7, 1.8],
      [1.6, 0.3],
      [1.6, -0.9],
    ],
    0.4,
    0.65,
    false,
    0.06,
  );
  k.gem(M.dark, 0.9, -0.2, 0, 0, 1);
  k.beam(M.steel, 0.2, [-0.2, 0, 0], [1.6, 0, 0.2]);
  k.gem(M.eye, 0.5, -0.5, 0.3, 0, 1);
  for (const z of [-1.6, 1.3]) k.box(M.eye, 0.12, 0.1, 0.8, 2, 0.95, z);
}

/** Postaví a rozhýbe model podľa toho, čo stroj práve robí. Stroje mimo tohto súboru nechá tak. */
export function pose(model: THREE.Group, e: Enemy, clock: number) {
  const part = (name: string) => model.getObjectByName(name);
  model.position.y += e.up;
  if (e.path === 'boss') model.visible = !e.hidden;
  switch (e.kind) {
    case 'drone':
    case 'cell':
      model.rotation.y = Math.PI - e.spin;
      break;
    case 'scrap':
      model.rotation.set(e.age * 1.3, e.ox * 40, 0);
      break;
    case 'gemini':
    case 'sibling':
      model.rotation.set(0, e.spin, e.mode ? Math.sin(clock * 40) * 0.08 : 0);
      break;
    case 'echo': {
      const shield = part('shield')!;
      shield.visible = e.guarded;
      shield.rotation.y = clock * 1.4;
      break;
    }
    case 'borer':
      for (let i = 0; i < 6; i++) part(`jaw${i}`)!.rotation.y = (i / 6) * TAU + e.age * 2.4;
      break;
    case 'conductor': {
      const swing = Math.sin((e.memo[0] ?? 0) * Math.PI * 0.5 + e.clock * 3) * 0.5;
      part('left')!.rotation.y = swing;
      part('right')!.rotation.y = -swing;
      break;
    }
    case 'weaver':
      for (let i = 0; i < 8; i++) {
        const step = Math.sin(e.age * 5 + i * 2.2);
        part(`leg${i}`)!.rotation.set(0, step * 0.13, Math.max(0, step) * (i < 4 ? -0.1 : 0.1));
      }
      break;
    case 'timeless': {
      // Kým stojí čas, stoja aj jeho kruhy.
      const go = e.mode === 2 ? 0 : 1;
      part('ring0')!.rotation.y += 0.012 * go;
      part('ring1')!.rotation.y -= 0.008 * go;
    }
  }
}

/** Farby lasera: páliaci, varovný a neškodné opravné vlákno. */
export function rayLook(ray: Ray, clock: number): [string, number, number][] {
  if (ray.mend)
    return [
      ['#5b8f7a', 0.12, 0.5 + Math.sin(clock * (60 / MEND)) * 0.2],
      ['#d8ffe9', 0.04, 0.5],
    ];
  if (!ray.live)
    return [
      ['#ff2448', 0.16, 0.35 + (Math.sin(clock * 26) > 0 ? 0.35 : 0)],
      ['#ffc4b8', 0.05, 0.6],
    ];
  return [
    ['#ff2e63', 0.75 + Math.sin(clock * 40) * 0.12, 0.85],
    ['#ffffff', 0.24, 1.1],
  ];
}
