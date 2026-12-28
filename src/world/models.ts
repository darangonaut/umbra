import * as THREE from 'three';
import type { EnemyKind } from '@/game/enemies';
import type { BaseId, Item, Slot } from '@/game/items';
import { Kit, M } from './kit';

/** Predok lode hráča mieri na −z, nepriateľov na +z. Čo má meno, tým svet hýbe. */
function named<T extends THREE.Object3D>(object: T, name: string): T {
  object.name = name;
  return object;
}

export function playerShip(gear: Partial<Record<Slot, Item>>): THREE.Group {
  const k = new Kit();
  const base = gear.hull?.base ?? 'falcon';
  if (base === 'swift') {
    k.slab(
      M.hull,
      [
        [0, -1.9],
        [0.34, -0.7],
        [0.42, 0.9],
        [0, 1.1],
        [-0.42, 0.9],
        [-0.34, -0.7],
      ],
      0.3,
    );
    k.slab(
      M.blue,
      [
        [0.35, -0.5],
        [1.7, 0.9],
        [1.5, 1.2],
        [0.4, 0.8],
      ],
      0.1,
      0,
      true,
      0.05,
    );
    k.slab(
      M.red,
      [
        [1.4, 0.55],
        [1.75, 0.2],
        [1.8, 1.3],
        [1.55, 1.25],
      ],
      0.12,
      0.02,
      true,
      0.04,
    );
  } else if (base === 'anvil') {
    k.slab(
      M.navy,
      [
        [0, -1.5],
        [0.7, -0.9],
        [0.9, 0.9],
        [0.5, 1.3],
        [-0.5, 1.3],
        [-0.9, 0.9],
        [-0.7, -0.9],
      ],
      0.5,
    );
    k.slab(
      M.hull,
      [
        [0.8, -0.8],
        [1.6, -0.3],
        [1.7, 0.9],
        [0.9, 1],
      ],
      0.34,
      -0.05,
      true,
    );
    k.slab(
      M.red,
      [
        [0.95, -0.95],
        [1.5, -0.6],
        [1.5, -0.2],
        [0.95, -0.4],
      ],
      0.4,
      0,
      true,
      0.04,
    );
  } else {
    k.slab(
      M.hull,
      [
        [0, -1.8],
        [0.42, -0.8],
        [0.52, 0.8],
        [0.3, 1.2],
        [-0.3, 1.2],
        [-0.52, 0.8],
        [-0.42, -0.8],
      ],
      0.34,
    );
    k.slab(
      M.blue,
      [
        [0.45, -0.4],
        [1.75, 0.5],
        [1.75, 0.95],
        [0.5, 0.9],
      ],
      0.14,
      -0.03,
      true,
      0.06,
    );
    k.slab(
      M.red,
      [
        [1.45, 0.3],
        [1.75, 0.35],
        [1.75, 0.98],
        [1.45, 0.95],
      ],
      0.18,
      -0.02,
      true,
      0.05,
    );
  }
  k.slab(
    M.glass,
    [
      [0, -1.05],
      [0.22, -0.55],
      [0.2, 0.05],
      [-0.2, 0.05],
      [-0.22, -0.55],
    ],
    0.16,
    0.3,
    false,
    0.06,
  );
  k.slab(
    M.navy,
    [
      [-0.2, 0.2],
      [0.2, 0.2],
      [0.16, 1],
      [-0.16, 1],
    ],
    0.14,
    0.3,
    false,
    0.05,
  );
  for (const x of [-0.34, 0.34]) {
    k.barrel(M.dark, 0.2, 0.6, x, 0, 1.15, 6);
    k.barrel(M.cyan, 0.14, 0.1, x, 0, 1.46, 6);
  }
  if (gear.front) {
    const wide = gear.front.base === 'plasma' ? 0.16 : 0.08;
    for (const x of [-0.62, 0.62]) k.barrel(M.dark, wide, 0.9, x, 0.02, -0.5, 6);
    if (gear.front.base === 'lance' || gear.front.base === 'arc')
      k.barrel(M.steel, 0.07, 0.9, 0, 0.05, -2, 5);
  }
  if (gear.rear) for (const x of [-1, 1]) k.box(M.steel, 0.2, 0.2, 0.6, x, 0.16, 0.75);
  const flames = [-0.34, 0.34].map((x, i) => {
    const flame = k.add(new THREE.ConeGeometry(0.15, 1.1, 6).rotateX(Math.PI / 2), M.cyan, x, 0, 2);
    return named(flame, `flame${i}`);
  });
  return k.done(...flames);
}

export function moduleModel(base: BaseId): THREE.Group {
  const k = new Kit();
  if (base === 'drone') {
    k.slab(
      M.hull,
      [
        [0, -0.6],
        [0.3, 0.3],
        [-0.3, 0.3],
      ],
      0.16,
    );
    k.box(M.red, 0.7, 0.08, 0.2, 0, 0, 0.2);
  } else if (base === 'turret') {
    k.tube(M.navy, 0.36, 0.2, 0, 0, 0, 6);
    k.barrel(M.steel, 0.09, 0.7, 0, 0.16, -0.35, 6);
    k.gem(M.red, 0.2, 0, 0.18, 0);
  } else if (base === 'pod') {
    k.box(M.navy, 0.5, 0.3, 0.8);
    for (const x of [-0.14, 0.14]) k.barrel(M.ember, 0.09, 0.1, x, 0.02, -0.42, 6);
  } else {
    k.gem(M.steel, 0.32);
    k.add(new THREE.TorusGeometry(0.6, 0.06, 4, 10).rotateX(Math.PI / 2), M.cyan);
  }
  return k.done();
}

type Build = (k: Kit) => THREE.Object3D[] | void;
const ENEMY: Record<EnemyKind, Build> = {
  dart(k) {
    k.slab(
      M.maroon,
      [
        [0, 0.95],
        [0.3, 0],
        [0.85, -0.6],
        [0, -0.35],
        [-0.85, -0.6],
        [-0.3, 0],
      ],
      0.16,
    );
    k.gem(M.eye, 0.17, 0, 0.18, 0.2);
  },
  fighter(k) {
    k.slab(
      M.rust,
      [
        [0, 1.2],
        [0.4, 0.3],
        [0.35, -0.9],
        [-0.35, -0.9],
        [-0.4, 0.3],
      ],
      0.36,
    );
    k.slab(
      M.dark,
      [
        [0.35, -0.6],
        [1.35, -0.2],
        [1.2, 0.7],
        [1, 0.1],
        [0.4, 0.1],
      ],
      0.12,
      0,
      true,
      0.05,
    );
    k.gem(M.eye, 0.22, 0, 0.3, 0.35);
    k.barrel(M.ember, 0.18, 0.12, 0, 0, -1.05, 6);
  },
  wasp(k) {
    k.slab(
      M.gold,
      [
        [0, 1.3],
        [0.28, 0.2],
        [0.2, -0.9],
        [-0.2, -0.9],
        [-0.28, 0.2],
      ],
      0.26,
    );
    k.slab(
      M.dark,
      [
        [0.2, 0.1],
        [1.2, -0.9],
        [0.9, -1],
        [0.2, -0.4],
      ],
      0.08,
      0.04,
      true,
      0.04,
    );
    k.box(M.dark, 0.5, 0.4, 0.14, 0, 0, -0.3);
    k.gem(M.eye, 0.15, 0, 0.22, 0.5);
  },
  gunship(k) {
    k.slab(
      M.plum,
      [
        [0, 1.5],
        [0.8, 0.8],
        [1, -0.9],
        [0.5, -1.4],
        [-0.5, -1.4],
        [-1, -0.9],
        [-0.8, 0.8],
      ],
      0.6,
    );
    k.slab(
      M.rust,
      [
        [0.9, -0.8],
        [2.1, -0.5],
        [2.1, 0.7],
        [1.5, 1],
        [0.9, 0.4],
      ],
      0.3,
      -0.05,
      true,
    );
    for (const x of [-1.6, 1.6]) k.barrel(M.dark, 0.18, 1.2, x, 0.1, 0.9, 6);
    k.box(M.steel, 0.7, 0.3, 1.2, 0, 0.5, -0.4);
    k.gem(M.eye, 0.34, 0, 0.5, 0.6);
  },
  tower(k) {
    k.tube(M.dark, 0.9, 10, 0, -5.4, 0, 6, 0.45);
    k.tube(M.steel, 1.1, 0.4, 0, -0.3, 0, 8);
    k.tube(M.rust, 0.8, 0.5, 0, 0.1, 0, 6, 0.6);
    for (const x of [-0.25, 0.25]) k.barrel(M.dark, 0.12, 1.3, x, 0.2, 0.8, 6);
    k.gem(M.eye, 0.24, 0, 0.45, 0);
  },
  mine(k) {
    k.gem(M.steel, 0.7);
    for (const [x, y, z] of [
      [1, 0, 0],
      [-1, 0, 0],
      [0, 0, 1],
      [0, 0, -1],
      [0, 1, 0],
    ] as const)
      k.beam(M.dark, 0.09, [x * 0.5, y * 0.5, z * 0.5], [x * 1.05, y * 1.05, z * 1.05]);
    k.gem(M.ember, 0.3, 0, 0.62, 0);
  },
  rock(k) {
    const g = new THREE.IcosahedronGeometry(1.5, 1);
    const at = g.getAttribute('position');
    // Rovnaké vrcholy musia dostať rovnaký posun, inak sa kameň roztrhne.
    for (let i = 0; i < at.count; i++) {
      const bump = 0.86 + 0.24 * Math.sin(at.getX(i) * 3.1 + at.getY(i) * 5.3 + at.getZ(i) * 4.1);
      at.setXYZ(i, at.getX(i) * bump, at.getY(i) * bump * 0.85, at.getZ(i) * bump);
    }
    g.computeVertexNormals();
    k.add(g, M.rock);
  },
  sniper(k) {
    k.slab(
      M.dark,
      [
        [0, 1.6],
        [0.25, 0.4],
        [0.5, -1],
        [-0.5, -1],
        [-0.25, 0.4],
      ],
      0.3,
    );
    k.slab(
      M.maroon,
      [
        [0.3, -0.9],
        [1.4, -1.1],
        [1.1, -0.3],
        [0.3, 0],
      ],
      0.12,
      0,
      true,
      0.05,
    );
    k.barrel(M.steel, 0.1, 1.5, 0, 0.05, 1.7, 6);
    k.gem(M.violet, 0.24, 0, 0.3, 0);
  },
  bomber(k) {
    k.slab(
      M.bone,
      [
        [0, 1],
        [0.7, 0.4],
        [2, -0.4],
        [1.8, -0.9],
        [0, -0.6],
        [-1.8, -0.9],
        [-2, -0.4],
        [-0.7, 0.4],
      ],
      0.4,
    );
    k.slab(
      M.rust,
      [
        [0.9, -0.2],
        [1.5, -0.45],
        [1.4, -0.75],
        [0.9, -0.6],
      ],
      0.5,
      0,
      true,
      0.04,
    );
    k.gem(M.ember, 0.45, 0, -0.1, 0.4);
    k.gem(M.glass, 0.3, 0, 0.35, 0.3);
  },
  spinner(k) {
    k.gem(M.plum, 0.9, 0, 0, 0, 1);
    k.gem(M.violet, 0.4, 0, 0.75, 0);
    const wheel = new Kit();
    wheel.add(new THREE.TorusGeometry(1.5, 0.14, 4, 12).rotateX(Math.PI / 2), M.dark);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      wheel.box(M.rust, 0.5, 0.35, 0.5, Math.cos(a) * 1.5, 0, Math.sin(a) * 1.5).rotation.y = -a;
      wheel.beam(M.steel, 0.08, [0, 0, 0], [Math.cos(a) * 1.4, 0, Math.sin(a) * 1.4]);
    }
    const spin = named(wheel.done(), 'spin');
    k.group.add(spin);
    return [spin];
  },
  carrier(k) {
    k.slab(
      M.navy,
      [
        [0, 2],
        [1.2, 1.2],
        [1.5, -1.6],
        [0.7, -2.2],
        [-0.7, -2.2],
        [-1.5, -1.6],
        [-1.2, 1.2],
      ],
      0.7,
    );
    k.slab(
      M.maroon,
      [
        [1.4, 0.8],
        [2.6, 0.2],
        [2.6, -1.5],
        [1.5, -1.5],
      ],
      0.45,
      -0.05,
      true,
    );
    for (const x of [-0.7, 0.7]) k.box(M.ember, 0.7, 0.1, 0.5, x, 0.42, 1);
    k.box(M.dark, 1, 0.5, 1.4, 0, 0.6, -0.8);
    k.gem(M.eye, 0.32, 0, 0.85, -0.2);
  },
  warden(k) {
    k.tube(M.navy, 1.5, 0.5, 0, 0, 0, 6);
    k.tube(M.steel, 1, 0.5, 0, 0.4, 0, 6, 0.6);
    k.gem(M.eye, 0.42, 0, 0.75, 0);
    for (let i = 0; i < 6; i++) {
      const a = ((i + 0.5) / 6) * Math.PI * 2;
      k.box(M.rust, 0.5, 0.6, 0.7, Math.cos(a) * 1.5, 0, Math.sin(a) * 1.5).rotation.y = -a;
    }
  },
  cannon(k) {
    k.tube(M.steel, 1.4, 0.6, 0, 0, 0, 8, 1.1);
    k.tube(M.red, 0.8, 0.6, 0, 0.5, 0, 6);
    for (const x of [-0.35, 0.35]) k.barrel(M.dark, 0.2, 2, x, 0.5, 1.2, 6);
    k.gem(M.eye, 0.3, 0, 0.9, 0);
  },
  furnace(k) {
    k.tube(M.dark, 1.5, 1.4, 0, 0, 0, 8, 1.1);
    k.tube(M.ember, 0.95, 0.1, 0, 0.75, 0, 8);
    k.barrel(M.rust, 0.6, 1.2, 0, -0.1, 1.2, 8);
  },
  pylon(k) {
    k.tube(M.plum, 1.2, 1, 0, 0, 0, 5, 0.7);
    k.gem(M.violet, 0.7, 0, 1, 0);
    for (const x of [-1, 1]) k.beam(M.steel, 0.12, [x, -0.2, 0], [0, 1.4, 0]);
  },
  icebreaker(k) {
    k.slab(
      M.navy,
      [
        [0, 4],
        [1.6, 2.4],
        [2.6, -2.4],
        [1.4, -3.4],
        [-1.4, -3.4],
        [-2.6, -2.4],
        [-1.6, 2.4],
      ],
      1.4,
    );
    k.slab(
      M.blue,
      [
        [1, 2],
        [1.8, 0],
        [2.2, -2],
        [1.2, -2],
      ],
      0.4,
      0.8,
      true,
    );
    k.slab(
      M.steel,
      [
        [2.2, 0],
        [6.4, -0.2],
        [6.6, -1.4],
        [2.4, -2.2],
      ],
      0.6,
      0,
      true,
    );
    for (let i = 0; i < 5; i++)
      for (const side of [-1, 1])
        k.add(
          new THREE.ConeGeometry(0.28, 1.1, 5).rotateX(Math.PI / 2),
          M.hull,
          side * (0.4 + i * 0.36),
          0,
          4.1 - i * 0.55,
        );
    k.box(M.red, 1.6, 0.9, 1.8, 0, 1.3, -1.6);
    for (const x of [-0.5, 0, 0.5]) k.box(M.window, 0.3, 0.2, 0.05, x, 1.4, -0.68);
    k.gem(M.eye, 0.8, 0, 1.1, 1);
    for (const x of [-1.4, 1.4]) k.barrel(M.ember, 0.5, 0.2, x, 0, -3.3, 8);
  },
  smelter(k) {
    k.tube(M.dark, 3.4, 1.5, 0, 0, 0, 10, 2.8);
    k.tube(M.ember, 2.1, 0.2, 0, 0.8, 0, 10);
    k.tube(M.rust, 1.3, 1, 0, 1.1, 0, 8, 0.8);
    k.gem(M.eye, 0.7, 0, 1.8, 0);
    for (const side of [-1, 1]) {
      k.beam(M.steel, 0.35, [side * 2.6, 0, 0], [side * 6.2, 0, 0]);
      k.slab(
        M.maroon,
        [
          [1.2, 2.4],
          [2.6, 3.8],
          [3.3, 3],
          [2.4, 1.6],
        ].map(([x, z]) => [x! * side, z!] as const),
        0.7,
      );
      k.tube(M.steel, 0.45, 2.4, side * 1.6, 1.2, -2.4, 6, 0.35);
    }
    const wheel = new Kit();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      wheel.box(M.gold, 0.9, 0.5, 0.6, Math.cos(a) * 3.2, 0, Math.sin(a) * 3.2).rotation.y = -a;
    }
    const spin = named(wheel.done(), 'spin');
    k.group.add(spin);
    return [spin];
  },
  mother(k) {
    k.gem(M.plum, 2.6, 0, 0, 0, 1);
    k.slab(
      M.dark,
      [
        [1.4, 1.6],
        [4.6, 3.4],
        [3.6, 0.8],
        [7.4, -0.4],
        [6.6, -2.2],
        [1.6, -1.8],
      ],
      0.6,
      -0.2,
      true,
    );
    k.slab(
      M.maroon,
      [
        [0, 4.6],
        [0.9, 2],
        [-0.9, 2],
      ],
      0.8,
    );
    k.slab(
      M.steel,
      [
        [0.8, -2],
        [2.6, -4.4],
        [1.6, -4.2],
        [0.2, -2.6],
      ],
      0.4,
      0,
      true,
    );
    k.gem(M.violet, 1.1, 0, 2.1, 0);
    for (let i = 0; i < 5; i++)
      for (const side of [-1, 1]) k.gem(M.eye, 0.24, side * (1.7 + i * 0.95), 0.35, 0.5 - i * 0.18);
    const wheel = new Kit();
    wheel.add(new THREE.TorusGeometry(3.4, 0.2, 4, 14).rotateX(Math.PI / 2), M.gold);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      wheel.gem(M.violet, 0.34, Math.cos(a) * 3.4, 0, Math.sin(a) * 3.4);
    }
    const spin = named(wheel.done(), 'spin');
    k.group.add(spin);
    return [spin];
  },
};

export function enemyModel(kind: EnemyKind): THREE.Group {
  const k = new Kit();
  const live = ENEMY[kind](k) ?? [];
  return k.done(...live);
}
