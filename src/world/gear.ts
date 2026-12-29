import * as THREE from 'three';
import type { BaseId, Rarity } from '@/game/items';
import { Kit, M, RARITY_GLOW } from './kit';
import { playerShip } from './models';

/**
 * Kusy výbavy zblízka, na obrázky v hangári. Hlaveň mieri k −z. Musia sa dať spoznať podľa obrysu aj pri 40 bodoch,
 * preto sú hrubšie a jednoduchšie než to, čo je z nich vidno na lodi.
 */
type Build = (k: Kit, rare: THREE.Material) => void;
const ring = (
  k: Kit,
  material: THREE.Material,
  r: number,
  tube: number,
  x: number,
  y: number,
  z: number,
) => k.add(new THREE.TorusGeometry(r, tube, 5, 10), material, x, y, z);
/** Štít stojí zvislo: obrys v rovine x/y, `z` je vzdialenosť dopredu. */
const crest = (k: Kit, material: THREE.Material, size: number, depth: number, z: number) => {
  const outline = [
    [0, 1.15],
    [0.9, 0.8],
    [0.85, -0.25],
    [0, -1.2],
    [-0.85, -0.25],
    [-0.9, 0.8],
  ].map(([x, y]) => new THREE.Vector2(x! * size, y! * size));
  const geometry = new THREE.ExtrudeGeometry(new THREE.Shape(outline), {
    depth,
    bevelEnabled: true,
    bevelSize: 0.07,
    bevelThickness: 0.07,
    bevelSegments: 1,
  });
  k.add(geometry, material, 0, 0, z);
};

const GEAR: Record<Exclude<BaseId, 'swift' | 'falcon' | 'anvil'>, Build> = {
  pulse(k, rare) {
    k.box(M.navy, 1.1, 0.62, 1.1, 0, 0, 0.75);
    k.box(M.steel, 0.8, 0.2, 1.3, 0, 0.36, 0.55);
    for (const x of [-0.32, 0.32]) {
      k.barrel(M.steel, 0.17, 2, x, 0, -0.7, 8);
      k.barrel(M.dark, 0.25, 0.4, x, 0, -1.55, 8);
      k.barrel(M.cyan, 0.13, 0.06, x, 0, -1.78, 8);
    }
    k.box(rare, 0.16, 0.08, 0.9, 0, 0.5, 0.6);
  },
  fan(k, rare) {
    k.tube(M.navy, 0.75, 0.5, 0, 0, 0.7, 8);
    k.tube(M.steel, 0.5, 0.16, 0, 0.33, 0.7, 8);
    for (const turn of [-0.75, -0.38, 0, 0.38, 0.75]) {
      const [x, z] = [-Math.sin(turn), -Math.cos(turn)];
      k.barrel(M.steel, 0.13, 1.7, x * 1.2, 0, 0.7 + z * 1.2, 7).rotation.y = turn;
      k.barrel(M.yellow, 0.16, 0.12, x * 2.08, 0, 0.7 + z * 2.08, 7).rotation.y = turn;
    }
    k.tube(rare, 0.24, 0.1, 0, 0.45, 0.7, 6);
  },
  lance(k, rare) {
    k.loft(M.navy, [
      [0.2, 0.46, 0.4, 0.32],
      [0.8, 0.56, 0.54, 0.4],
      [1.4, 0.36, 0.32, 0.26],
    ]);
    k.barrel(M.steel, 0.24, 2.2, 0, 0.04, -0.8, 6, 0.12);
    for (const z of [-0.2, -0.7, -1.2]) ring(k, M.brass, 0.36, 0.1, 0, 0.04, z);
    k.barrel(M.cyan, 0.15, 0.6, 0, 0.04, -2.15, 5, 0.01);
    k.box(rare, 0.18, 0.08, 0.6, 0, 0.55, 0.8);
  },
  plasma(k, rare) {
    k.box(M.navy, 0.95, 0.75, 0.75, 0, 0, 1.15);
    k.gem(M.violet, 0.56, 0, 0, 0.1, 1);
    // Pazúry držia nabitú guľu.
    for (const a of [0, 1, 2, 3]) {
      const [x, y] = [Math.cos((a + 0.5) * 1.571), Math.sin((a + 0.5) * 1.571)];
      k.beam(M.steel, 0.12, [x * 0.55, y * 0.55, 1], [x * 0.85, y * 0.85, 0.1]);
      k.beam(M.steel, 0.1, [x * 0.85, y * 0.85, 0.1], [x * 0.48, y * 0.48, -0.75]);
    }
    ring(k, M.dark, 0.52, 0.13, 0, 0, -0.8);
    k.box(rare, 0.5, 0.08, 0.5, 0, 0.42, 1.15);
  },
  arc(k, rare) {
    k.box(M.navy, 1.2, 0.5, 0.8, 0, 0, 0.95);
    for (const x of [-1, 1]) {
      k.beam(M.steel, 0.14, [x * 0.45, 0, 0.7], [x * 0.85, 0, -0.2]);
      k.beam(M.steel, 0.11, [x * 0.85, 0, -0.2], [x * 0.6, 0, -1.15]);
      k.gem(M.dark, 0.25, x * 0.58, 0, -1.25);
      ring(k, M.brass, 0.24, 0.06, x * 0.62, 0, 0.35);
    }
    const bolt: [number, number][] = [
      [-0.45, -1.25],
      [-0.16, -0.95],
      [0.02, -1.4],
      [0.2, -1.05],
      [0.45, -1.25],
    ];
    for (let i = 1; i < bolt.length; i++) {
      const [a, b] = [bolt[i - 1]!, bolt[i]!];
      k.beam(M.cyan, 0.06, [a[0], 0, a[1]], [b[0], 0, b[1]]);
    }
    k.box(rare, 0.8, 0.08, 0.2, 0, 0.3, 0.95);
  },
  flank(k, rare) {
    k.box(M.navy, 0.8, 0.6, 1.1);
    k.box(M.dark, 0.5, 0.2, 0.8, 0, 0.38, 0);
    for (const x of [-1, 1]) {
      for (const z of [-0.26, 0.26])
        k.barrel(M.steel, 0.13, 1.3, x * 0.95, 0, z, 7).rotation.y = Math.PI / 2;
      k.box(M.dark, 0.26, 0.42, 0.9, x * 1.35, 0, 0);
      for (const z of [-0.26, 0.26]) k.box(M.cyan, 0.05, 0.16, 0.16, x * 1.62, 0, z);
    }
    k.box(rare, 0.16, 0.08, 0.7, 0, 0.5, 0);
  },
  tail(k, rare) {
    // Mieri dozadu, preto má plutvy vpredu a ústie pri kamere.
    k.loft(M.navy, [
      [-1.5, 0.08, 0.08, 0.08],
      [-0.7, 0.4, 0.34, 0.26],
      [0.4, 0.44, 0.36, 0.28],
    ]);
    k.wing(M.steel, [0.35, 0, -0.6, 0.2, 0.08], [1.15, 0.1, 0.1, 0.55, 0.04]);
    for (const x of [-0.22, 0.22]) {
      k.barrel(M.steel, 0.15, 1.1, x, 0, 0.9, 8);
      k.barrel(M.dark, 0.21, 0.28, x, 0, 1.45, 8);
      k.barrel(M.cyan, 0.13, 0.06, x, 0, 1.6, 8);
    }
    k.box(rare, 0.14, 0.08, 0.7, 0, 0.38, -0.1);
  },
  seeker(k, rare) {
    k.box(M.navy, 1.5, 0.22, 1.2, 0, -0.36, 0.4);
    for (const x of [-0.42, 0.42]) {
      k.barrel(M.hull, 0.25, 1.7, x, 0.02, 0.1, 8);
      k.barrel(M.red, 0.25, 0.55, x, 0.02, -1.02, 8, 0.02);
      k.box(M.red, 0.78, 0.05, 0.36, x, 0.02, 0.8);
      k.box(M.red, 0.05, 0.78, 0.36, x, 0.02, 0.8);
      k.barrel(M.ember, 0.16, 0.06, x, 0.02, 0.98, 8);
    }
    k.box(rare, 1.5, 0.08, 0.14, 0, -0.22, -0.2);
  },
  wave(k, rare) {
    k.box(M.navy, 0.8, 0.55, 0.9, 0, 0, 1);
    k.barrel(M.steel, 0.16, 1.9, 0, 0, -0.2, 7);
    [0.3, -0.2, -0.7, -1.2].forEach((z, i) =>
      ring(k, i % 2 ? M.green : M.dark, 0.36 + i * 0.13, 0.08, 0, 0, z),
    );
    k.box(rare, 0.16, 0.08, 0.7, 0, 0.32, 1);
  },
  drone(k, rare) {
    k.loft(M.hull, [
      [-1.3, 0.04, 0.04, 0.04],
      [-0.2, 0.36, 0.32, 0.2],
      [0.8, 0.28, 0.2, 0.18],
    ]);
    k.wing(M.navy, [0.28, 0, -0.35, 0.7, 0.1], [1.25, -0.08, 0.5, 0.95, 0.04]);
    k.wing(M.steel, [0.12, 0.2, 0.3, 0.85, 0.05], [0.4, 0.7, 0.75, 1.05, 0.03]);
    k.barrel(M.cyan, 0.17, 0.08, 0, 0, 0.86, 7);
    k.box(M.eye, 0.26, 0.08, 0.1, 0, 0.24, -0.45);
    k.box(rare, 0.12, 0.06, 0.55, 0, 0.33, 0.1);
  },
  turret(k, rare) {
    k.tube(M.dark, 0.95, 0.24, 0, -0.45, 0.2, 8);
    k.tube(M.navy, 0.7, 0.5, 0, -0.1, 0.2, 8, 0.5);
    k.box(M.steel, 0.85, 0.42, 0.95, 0, 0.3, 0.15);
    for (const x of [-0.2, 0.2]) {
      k.barrel(M.steel, 0.12, 1.4, x, 0.34, -0.9, 7);
      k.barrel(M.dark, 0.17, 0.24, x, 0.34, -1.5, 7);
    }
    k.box(rare, 0.5, 0.08, 0.3, 0, 0.55, 0.25);
  },
  pod(k, rare) {
    k.box(M.navy, 1.7, 0.8, 1.5, 0, 0, 0.2);
    k.box(M.steel, 1.8, 0.14, 1.1, 0, 0.44, 0.3);
    for (const x of [-0.52, 0, 0.52]) {
      k.barrel(M.dark, 0.23, 0.14, x, 0, -0.58, 8);
      k.barrel(M.red, 0.17, 0.42, x, 0, -0.75, 7, 0.02);
    }
    k.box(rare, 1.3, 0.08, 0.16, 0, 0.55, 0.3);
  },
  guard(k, rare) {
    k.gem(M.steel, 0.48);
    k.gem(M.cyan, 0.2, 0, 0.42, 0);
    k.add(new THREE.TorusGeometry(1.2, 0.09, 5, 14).rotateX(Math.PI / 2), M.cyan);
    for (const a of [0, 1, 2]) {
      const turn = (a / 3) * Math.PI * 2 + 0.5;
      k.box(M.navy, 0.42, 0.3, 0.3, Math.cos(turn) * 1.2, 0, Math.sin(turn) * 1.2).rotation.y =
        -turn;
    }
    k.tube(rare, 0.3, 0.08, 0, -0.42, 0, 6);
  },
  veil(k, rare) {
    // Ľahký štít: len rám a svetlo v ňom.
    crest(k, M.steel, 1, 0.12, -0.1);
    crest(k, M.glass, 0.8, 0.12, 0.05);
    crest(k, M.cyan, 0.42, 0.06, 0.2);
    k.box(rare, 0.5, 0.1, 0.12, 0, -1, 0.14);
  },
  wall(k, rare) {
    // Ťažký štít: pancier s krížom.
    crest(k, M.navy, 1.08, 0.5, -0.3);
    crest(k, M.steel, 0.86, 0.14, 0.25);
    k.box(M.cyan, 0.24, 1.15, 0.12, 0, 0.05, 0.5);
    k.box(M.cyan, 0.95, 0.24, 0.12, 0, 0.2, 0.5);
    for (const x of [-0.72, 0.72]) k.box(rare, 0.12, 0.62, 0.12, x * 1.12, 0.35, 0.26);
  },
  reactor(k, rare) {
    k.tube(M.navy, 0.9, 0.36, 0, -0.95, 0, 8);
    k.tube(M.navy, 0.75, 0.36, 0, 0.95, 0, 8);
    k.tube(M.cyan, 0.42, 1.6, 0, 0, 0, 8);
    for (const y of [-0.4, 0, 0.4])
      k.add(new THREE.TorusGeometry(0.58, 0.09, 5, 10).rotateX(Math.PI / 2), M.steel, 0, y, 0);
    for (const a of [0, 1, 2, 3]) {
      const turn = (a + 0.5) * 1.571;
      k.box(M.dark, 0.18, 1.7, 0.18, Math.cos(turn) * 0.78, 0, Math.sin(turn) * 0.78);
    }
    k.tube(rare, 0.4, 0.1, 0, 1.17, 0, 6);
  },
  capacitor(k, rare) {
    k.box(M.navy, 2.2, 0.3, 1, 0, -0.95, 0);
    for (const x of [-0.7, 0, 0.7]) {
      k.tube(M.steel, 0.31, 1.3, x, -0.15, 0, 8);
      k.tube(M.yellow, 0.33, 0.16, x, 0.18, 0, 8);
      k.tube(M.dark, 0.2, 0.24, x, 0.6, 0, 8);
      k.tube(M.brass, 0.1, 0.2, x, 0.8, 0, 6);
    }
    k.box(rare, 1.9, 0.12, 0.08, 0, -0.95, 0.53);
  },
};

/** Legendárne kusy majú zlatý kov, mýtické fialový; ostatné odlíši len svetelný pásik. */
const METAL: Partial<Record<Rarity, THREE.Material>> = { 4: M.brass, 5: M.dusk };

export function gearModel(base: BaseId, rarity: Rarity): THREE.Group {
  let model: THREE.Group;
  if (base === 'swift' || base === 'falcon' || base === 'anvil') {
    model = playerShip({
      hull: { id: 0, base, level: 1, rarity, power: 0, affixes: [] },
    });
    for (const name of ['flame0', 'flame1', 'flame2'])
      model.getObjectByName(name)?.removeFromParent();
  } else {
    const k = new Kit();
    GEAR[base](k, RARITY_GLOW[rarity]!);
    model = k.done();
  }
  const metal = METAL[rarity];
  if (metal)
    model.traverse((one) => {
      if (one instanceof THREE.Mesh && (one.material === M.steel || one.material === M.blue))
        one.material = metal;
    });
  return model;
}
