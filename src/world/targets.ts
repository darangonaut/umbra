import * as THREE from 'three';
import type { TargetKind } from '@/game/campaign';
import { Kit } from './kit';

const paint = (color: string) =>
  new THREE.MeshLambertMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.16,
    flatShading: true,
    side: THREE.DoubleSide,
  });
const P = {
  pad: paint('#2c3444'),
  steel: paint('#6d788c'),
  dark: paint('#333b4a'),
  tank: paint('#7f8b98'),
  band: paint('#6e3a34'),
  crate: paint('#8a7440'),
  cloth: paint('#4b5a48'),
  burnt: paint('#17151a'),
  /** Svetlé rohy majú len ciele, podľa nich ich hráč spozná od kulisy. */
  corner: new THREE.MeshBasicMaterial({ color: '#dfeaff' }),
  gold: new THREE.MeshBasicMaterial({ color: '#d8ac40' }),
  /** Elektráreň svieti rovnako ako laser, ktorý napája. */
  red: new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff3f6a').multiplyScalar(1.3) }),
  blue: new THREE.MeshBasicMaterial({ color: '#58b8ff' }),
};
/** Poklop bliká, preto má vlastný materiál. */
export const HATCH_LIGHT = new THREE.MeshBasicMaterial({ color: '#b06bff' });

/** Podstavec siaha hlboko, aby pod ním nebolo vidno nerovnosti. */
const pad = (k: Kit) => {
  k.box(P.pad, 4.8, 3, 4.8, 0, -1.3, 0);
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      k.box(P.corner, 0.9, 0.1, 0.22, x * 1.9, 0.26, z * 2.25);
      k.box(P.corner, 0.22, 0.1, 0.9, x * 2.25, 0.26, z * 1.9);
    }
};

export function targetModel(kind: TargetKind): THREE.Group {
  const k = new Kit();
  switch (kind) {
    case 'tank':
      pad(k);
      k.tube(P.tank, 1.75, 1.7, 0, 1, 0, 12);
      k.tube(P.tank, 1.75, 0.5, 0, 2.1, 0, 12, 0.9);
      k.tube(P.band, 1.84, 0.55, 0, 1.1, 0, 12);
      k.tube(P.band, 0.95, 0.12, 0, 2.38, 0, 12);
      k.tube(P.dark, 0.4, 0.5, 0, 2.5, 0, 8);
      k.beam(P.steel, 0.14, [1.7, 0.9, 0], [2.3, 0.2, 1.4]);
      break;
    case 'depot':
      pad(k);
      k.box(P.dark, 3.7, 1.5, 2.5, 0, 0.9, -0.5);
      k.box(P.cloth, 3.9, 0.2, 2.7, 0, 1.7, -0.5);
      k.box(P.gold, 3.2, 0.1, 0.24, 0, 1.84, -0.5);
      for (const [x, z, h] of [
        [-1.3, 1.5, 0.9],
        [-0.2, 1.6, 0.7],
        [1.1, 1.4, 1],
      ] as const)
        k.box(P.crate, 0.95, h, 0.95, x, h / 2 + 0.2, z).rotation.y = x * 0.2;
      break;
    case 'mast':
      pad(k);
      k.box(P.dark, 1.9, 0.8, 1.9, 0, 0.6, 0);
      for (const [x, z] of [
        [-1.3, -1.1],
        [1.3, -1.1],
        [0, 1.4],
      ] as const)
        k.beam(P.steel, 0.12, [x, 0.2, z], [0, 3.1, 0]);
      k.add(
        new THREE.CylinderGeometry(1.7, 0.4, 0.7, 10, 1, true).rotateX(-0.45),
        P.steel,
        0,
        3.1,
        0,
      );
      k.gem(P.blue, 0.34, 0, 3.5, 0.2);
      break;
    case 'plant':
      pad(k);
      k.box(P.dark, 3.6, 0.9, 3.4, 0, 0.6, 0);
      for (const x of [-1, 1])
        for (const z of [-0.9, 0.9]) {
          k.tube(P.steel, 0.55, 1.1, x, 1.5, z, 8, 0.42);
          k.tube(P.red, 0.44, 0.16, x, 2.12, z, 8);
        }
      k.box(P.red, 0.3, 0.1, 3, 0, 1.1, 0);
      break;
    case 'gun': {
      pad(k);
      k.tube(P.dark, 1.7, 0.7, 0, 0.5, 0, 8, 1.4);
      const top = new Kit();
      top.tube(P.steel, 1.15, 0.8, 0, 1.2, 0, 8, 0.9);
      for (const x of [-0.34, 0.34]) top.barrel(P.dark, 0.2, 2.2, x, 1.35, 1.5, 7);
      top.box(P.red, 0.8, 0.12, 0.24, 0, 1.66, 0.4);
      const aim = top.done();
      aim.name = 'aim';
      k.group.add(aim);
      return k.done(aim);
    }
    case 'hatch':
      // Zámerne nenápadný: bez svetlých rohov, prezradí ho len svetlo uprostred.
      k.tube(P.pad, 2.5, 3, 0, -1.3, 0, 8);
      k.tube(P.dark, 2, 0.2, 0, 0.3, 0, 8);
      for (const x of [-0.9, 0.9]) k.box(P.steel, 0.2, 0.16, 2.6, x, 0.44, 0);
      k.tube(HATCH_LIGHT, 0.42, 0.2, 0, 0.5, 0, 6);
  }
  return k.done();
}
/** Čo po cieli ostane. */
export function ruinModel(): THREE.Group {
  const k = new Kit();
  k.box(P.pad, 4.8, 3, 4.8, 0, -1.36, 0);
  k.tube(P.burnt, 2.1, 0.2, 0, 0.16, 0, 9);
  for (let i = 0; i < 6; i++) {
    const r = 0.35 + (i % 3) * 0.2;
    const chunk = k.gem(
      i % 2 ? P.dark : P.burnt,
      r,
      Math.cos(i * 2.2) * 1.5,
      0.3,
      Math.sin(i) * 1.5,
    );
    chunk.rotation.set(i, i * 2, 0);
  }
  return k.done();
}
