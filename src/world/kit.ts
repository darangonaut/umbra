import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Rarity } from '@/game/items';

/** Stroje trochu svietia samy, aby ich bolo vidno aj v najtmavšej krajine. */
const paint = (color: string, extra: THREE.MeshLambertMaterialParameters = {}) =>
  new THREE.MeshLambertMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.22,
    flatShading: true,
    side: THREE.DoubleSide,
    ...extra,
  });
/** Svietiace časti prekračujú jas 1, aby ich zachytila žiara. */
const glow = (color: string, power = 1.5) =>
  new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power) });

export const RARITY_COLOR: Record<Rarity, string> = {
  0: '#b8c4d8',
  1: '#5fd08a',
  2: '#4c9dff',
  3: '#b670ff',
  4: '#ffb03b',
  5: '#ff7ad0',
};
/** Svetelný pásik vo farbe vzácnosti. */
export const RARITY_GLOW = Object.values(RARITY_COLOR).map((color) => glow(color, 1.1));

export const M = {
  hull: paint('#a9b3c2'),
  blue: paint('#4a6289'),
  navy: paint('#3d4c6c', { emissiveIntensity: 0.4 }),
  red: paint('#b8402f'),
  steel: paint('#7b879c'),
  /** Temný náter hráča: svieti viac než ostatné, inak loď nad nočnou krajinou zmizne. */
  shade: paint('#7d8097', { emissiveIntensity: 0.5 }),
  snow: paint('#c3dbe8', { emissiveIntensity: 0.35 }),
  frost: paint('#2f8aa3', { emissiveIntensity: 0.4 }),
  lichen: paint('#98a58a', { emissiveIntensity: 0.35 }),
  moss: paint('#3f7a55', { emissiveIntensity: 0.45 }),
  brass: paint('#b58a34', { emissiveIntensity: 0.4 }),
  dusk: paint('#6b4fb0', { emissiveIntensity: 0.6 }),
  dark: paint('#3f4757', { emissiveIntensity: 0.5 }),
  gold: paint('#a98c48'),
  olive: paint('#77774a'),
  rust: paint('#8a5241'),
  maroon: paint('#7d3c48'),
  plum: paint('#5f4f78'),
  bone: paint('#968c88'),
  rock: paint('#5b5f72'),
  glass: paint('#17304f', { emissive: '#1d6f9c', emissiveIntensity: 0.6 }),
  cyan: glow('#4fd8ff'),
  white: glow('#ffffff', 1.25),
  /** Žeravé miesta v krajine; tmavšie, aby si ich nikto nesplietol so strelou. */
  coal: glow('#8a2a0c', 0.7),
  ember: glow('#ff6a2a'),
  /** Plamene strojov: matnejšie než strely, aby sa s nimi neplietli. */
  exhaust: glow('#a3481f', 0.8),
  eye: glow('#ff2f4d'),
  green: glow('#5dffa0', 1.25),
  yellow: glow('#ffd65a', 1.25),
  violet: glow('#b06bff', 1.4),
  window: glow('#ffcf7a', 1.3),
};
type Paint = THREE.Material;
type Point = readonly [number, number];

export class Kit {
  readonly group = new THREE.Group();

  add(geometry: THREE.BufferGeometry, material: Paint, x = 0, y = 0, z = 0) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    this.group.add(mesh);
    return mesh;
  }
  /** Kváder, `y` je jeho stred. */
  box(material: Paint, w: number, h: number, d: number, x = 0, y = 0, z = 0) {
    return this.add(new THREE.BoxGeometry(w, h, d), material, x, y, z);
  }
  /** Zvislý valec alebo kužeľ, `y` je stred. */
  tube(material: Paint, r: number, h: number, x = 0, y = 0, z = 0, sides = 8, top = r) {
    return this.add(new THREE.CylinderGeometry(top, r, h, sides), material, x, y, z);
  }
  /** Ležatý valec pozdĺž osi z; `front` je polomer konca pri −z. */
  barrel(material: Paint, r: number, length: number, x = 0, y = 0, z = 0, sides = 8, front = r) {
    const geometry = new THREE.CylinderGeometry(front, r, length, sides).rotateX(-Math.PI / 2);
    return this.add(geometry, material, x, y, z);
  }
  gem(material: Paint, r: number, x = 0, y = 0, z = 0, detail = 0) {
    return this.add(new THREE.IcosahedronGeometry(r, detail), material, x, y, z);
  }
  beam(material: Paint, r: number, a: [number, number, number], b: [number, number, number]) {
    const from = new THREE.Vector3(...a);
    const to = new THREE.Vector3(...b);
    const mesh = this.add(new THREE.CylinderGeometry(r, r, from.distanceTo(to), 5), material);
    mesh.position.copy(from).lerp(to, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.sub(from).normalize());
    return mesh;
  }
  /** Doska podľa obrysu v rovine x/z so skosenou hranou; `mirror` pridá aj druhú stranu. */
  slab(material: Paint, outline: Point[], thickness: number, y = 0, mirror = false, bevel = 0.1) {
    for (const side of mirror ? [1, -1] : [1]) {
      const shape = new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x * side, -z)));
      const geometry = new THREE.ExtrudeGeometry(shape, {
        depth: thickness,
        bevelEnabled: bevel > 0,
        bevelSize: bevel,
        bevelThickness: bevel,
        bevelSegments: 1,
      }).rotateX(-Math.PI / 2);
      this.add(geometry, material, 0, y - thickness / 2, 0);
    }
  }
  /** Trup z priečnych rezov [z, polovica šírky, výška nad osou, hĺbka pod osou]. */
  loft(material: Paint, sections: [number, number, number, number][], x = 0, y = 0) {
    const rings = sections.map(([z, w, up, down]) =>
      [
        [-w, 0],
        [-w * 0.45, up],
        [w * 0.45, up],
        [w, 0],
        [w * 0.4, -down],
        [-w * 0.4, -down],
      ].map(([a, b]) => [a!, b!, z]),
    );
    const at: number[] = [];
    const quad = (a: number[], b: number[], c: number[], d: number[]) =>
      at.push(...a, ...b, ...c, ...a, ...c, ...d);
    for (let i = 1; i < rings.length; i++)
      for (let n = 0; n < 6; n++) {
        const m = (n + 1) % 6;
        quad(rings[i - 1]![n]!, rings[i]![n]!, rings[i]![m]!, rings[i - 1]![m]!);
      }
    for (const [ring, flip] of [
      [rings[0]!, false],
      [rings[rings.length - 1]!, true],
    ] as const)
      for (let n = 1; n < 5; n++)
        at.push(...ring[0]!, ...ring[flip ? n + 1 : n]!, ...ring[flip ? n : n + 1]!);
    return this.add(this.solid(at), material, x, y);
  }
  /** Zužujúce sa krídlo; koreň a špička sú [x, y, z predku, z zadku, hrúbka]. Pridá aj druhú stranu. */
  wing(
    material: Paint,
    root: [number, number, number, number, number],
    tip: [number, number, number, number, number],
  ) {
    for (const side of [1, -1]) {
      const edge = ([x, y, front, back, thick]: number[]) => [
        [x! * side, y!, front!],
        [x! * side, y! + thick!, (front! + back! * 2) / 3],
        [x! * side, y!, back!],
        [x! * side, y! - thick! * 0.6, (front! + back! * 2) / 3],
      ];
      const [a, b] = [edge(root), edge(tip)];
      const at: number[] = [];
      for (let n = 0; n < 4; n++) {
        const m = (n + 1) % 4;
        at.push(...a[n]!, ...b[n]!, ...b[m]!, ...a[n]!, ...b[m]!, ...a[m]!);
      }
      at.push(...b[0]!, ...b[1]!, ...b[2]!, ...b[0]!, ...b[2]!, ...b[3]!);
      // Na druhej strane by steny smerovali dovnútra.
      if (side < 0)
        for (let i = 0; i < at.length; i += 9)
          for (let c = 0; c < 3; c++)
            [at[i + 3 + c], at[i + 6 + c]] = [at[i + 6 + c]!, at[i + 3 + c]!];
      this.add(this.solid(at), material);
    }
  }
  private solid(at: number[]) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    geometry.computeVertexNormals();
    return geometry;
  }
  /** Diely toho istého materiálu zlúči; čo sa má hýbať samo, treba vymenovať. */
  done(...live: THREE.Object3D[]): THREE.Group {
    const { group } = this;
    group.updateMatrixWorld(true);
    const parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
    for (const child of [...group.children]) {
      if (live.includes(child) || !(child instanceof THREE.Mesh)) continue;
      const source = child.geometry as THREE.BufferGeometry;
      const geometry = (source.index ? source.toNonIndexed() : source.clone()).applyMatrix4(
        child.matrix,
      );
      geometry.deleteAttribute('uv');
      geometry.clearGroups();
      const material = child.material as THREE.Material;
      parts.set(material, [...(parts.get(material) ?? []), geometry]);
      group.remove(child);
      source.dispose();
    }
    for (const [material, list] of parts) {
      group.add(new THREE.Mesh(mergeGeometries(list), material));
      list.forEach((g) => g.dispose());
    }
    group.traverse((one) => {
      const lit = one instanceof THREE.Mesh && !(one.material instanceof THREE.MeshBasicMaterial);
      one.castShadow = lit;
      one.receiveShadow = lit;
    });
    return group;
  }
}

export function discard(object: THREE.Object3D) {
  object.removeFromParent();
  object.traverse((one) => {
    if (one instanceof THREE.Mesh) one.geometry.dispose();
  });
}
