import * as THREE from 'three';
import type { RelicId } from '@/game/relics';
import { Kit, M } from './kit';

type Spot = [number, number, number];
/** Zahnutý hrot cez zadané body, od hrubého konca po špičku. */
const horn = (k: Kit, material: THREE.Material, spots: Spot[], thick: number) => {
  const last = spots.length - 1;
  for (let i = 0; i < last; i++) {
    const [from, to] = [new THREE.Vector3(...spots[i]!), new THREE.Vector3(...spots[i + 1]!)];
    const size = (n: number) => Math.max(0.01, thick * (1 - n / last));
    const mesh = k.add(
      new THREE.CylinderGeometry(size(i + 1), size(i), from.distanceTo(to), 6),
      material,
    );
    mesh.position.copy(from).lerp(to, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.sub(from).normalize());
  }
};
/** Podlhovastý kryštál, `lean` je náklon do strany. */
const shard = (
  k: Kit,
  material: THREE.Material,
  r: number,
  tall: number,
  [x, y, z]: Spot,
  lean: number,
) =>
  (k.add(new THREE.OctahedronGeometry(r).scale(1, tall, 1), material, x, y, z).rotation.z = lean);

/** Relikty zblízka, spredu. Tvar hovorí meno reliktu a farba bossa, od ktorého je. */
const RELIC_MODEL: Record<RelicId, (k: Kit) => void> = {
  talon(k) {
    // Tri drápy z jednej päste, oblúkom doľava do špičky.
    k.gem(M.navy, 0.72, 0.75, 0.85, -0.1, 1);
    k.box(M.ember, 0.7, 0.14, 0.12, 0.85, 1.1, 0.55).rotation.z = -0.5;
    for (const [x, y, size] of [
      [0.1, 1.1, 0.95],
      [0.55, 0.45, 1.15],
      [1.15, 0.15, 1],
    ] as const) {
      k.gem(M.dark, 0.36, x, y, 0.15);
      const claw = [0, 1, 2, 3, 4, 5].map((n): Spot => {
        const a = 0.5 - n * 0.4;
        return [x + (Math.cos(a) - 0.88) * size * 1.5, y + (Math.sin(a) - 0.48) * size, 0.25];
      });
      horn(k, M.snow, claw, 0.3);
    }
  },
  icebreaker(k) {
    shard(k, M.cyan, 0.5, 2.7, [0, 0.35, 0], 0);
    shard(k, M.snow, 0.4, 2.4, [-0.55, 0.05, 0.15], 0.42);
    shard(k, M.snow, 0.4, 2.2, [0.55, 0, 0.15], -0.45);
    shard(k, M.frost, 0.3, 2, [-0.25, -0.2, 0.5], 0.2);
    shard(k, M.frost, 0.3, 1.8, [0.3, -0.25, 0.5], -0.2);
    k.tube(M.navy, 0.95, 0.45, 0, -0.95, 0.1, 8, 0.75);
    k.tube(M.steel, 0.82, 0.14, 0, -0.68, 0.1, 8);
  },
  convoy(k) {
    // Dva nárazníky a reťaz medzi nimi.
    for (const x of [-1, 1]) {
      k.box(M.rust, 0.34, 1.7, 0.9, x * 1.35, 0, 0);
      k.box(M.steel, 0.16, 1.2, 0.6, x * 1.12, 0, 0);
      k.box(M.yellow, 0.36, 0.16, 0.92, x * 1.35, 0.5, 0);
    }
    for (const x of [-0.45, 0.45]) {
      const link = k.add(
        new THREE.TorusGeometry(0.5, 0.17, 6, 10).scale(1.25, 1, 1),
        x < 0 ? M.steel : M.brass,
        x,
      );
      link.rotation.x = x < 0 ? -0.3 : 0.9;
    }
  },
  smelter(k) {
    k.tube(M.dark, 1.05, 0.3, 0, -1.15, 0, 8);
    k.tube(M.rust, 0.95, 1.4, 0, -0.35, 0, 8, 0.8);
    k.tube(M.dark, 0.88, 0.18, 0, 0.42, 0, 8);
    k.tube(M.rust, 0.7, 0.6, 0, 0.75, 0, 8, 0.4);
    k.tube(M.dark, 0.46, 0.2, 0, 1.1, 0, 8);
    k.tube(M.ember, 0.34, 0.08, 0, 1.2, 0, 8);
    // Otvorené ohnisko s mrežou.
    k.box(M.ember, 0.95, 0.75, 0.12, 0, -0.4, 0.84);
    for (const x of [-0.3, 0, 0.3]) k.box(M.dark, 0.09, 0.85, 0.12, x, -0.4, 0.94);
    k.box(M.steel, 1.2, 0.14, 0.24, 0, 0.05, 0.86);
    k.box(M.steel, 1.2, 0.14, 0.24, 0, -0.85, 0.88);
  },
  orloj(k) {
    k.box(M.navy, 2, 0.28, 0.8, 0, -1.3, 0);
    for (const x of [-1, 1]) k.beam(M.steel, 0.12, [x * 0.85, -1.2, 0], [x * 0.35, 1.1, 0]);
    k.add(new THREE.CylinderGeometry(0.62, 0.62, 0.24, 12).rotateX(Math.PI / 2), M.brass, 0, 1, 0);
    k.add(new THREE.CylinderGeometry(0.46, 0.46, 0.1, 12).rotateX(Math.PI / 2), M.cyan, 0, 1, 0.12);
    k.beam(M.dark, 0.06, [0, 1, 0.2], [0, 1.34, 0.2]);
    k.beam(M.dark, 0.06, [0, 1, 0.2], [0.22, 0.88, 0.2]);
    k.beam(M.steel, 0.07, [0, 0.8, 0.2], [0.5, -0.6, 0.2]);
    k.add(
      new THREE.CylinderGeometry(0.42, 0.42, 0.22, 10).rotateX(Math.PI / 2),
      M.brass,
      0.55,
      -0.72,
      0.2,
    );
  },
  mother(k) {
    // Oko v korune z ostňov.
    k.add(new THREE.TorusGeometry(0.72, 0.17, 6, 12), M.plum);
    k.gem(M.violet, 0.46, 0, 0, 0, 1);
    k.gem(M.white, 0.17, 0.05, 0.05, 0.42);
    for (const a of [0.35, 0.95, 1.571, 2.19, 2.79]) {
      const [x, y] = [Math.cos(a), Math.sin(a)];
      const far = 1.15 + y * 0.6;
      horn(
        k,
        M.dusk,
        [
          [x * 0.75, y * 0.75, 0],
          [x * 1.1, y * 1.1, 0.12],
          [x * far, y * far, 0],
        ],
        0.24,
      );
    }
    for (const x of [-1, 1])
      horn(
        k,
        M.maroon,
        [
          [x * 0.5, -0.6, 0],
          [x * 0.6, -1.05, 0.15],
          [x * 0.2, -1.5, 0],
        ],
        0.22,
      );
  },
};

export function relicModel(id: RelicId): THREE.Group {
  const k = new Kit();
  RELIC_MODEL[id](k);
  return k.done();
}
