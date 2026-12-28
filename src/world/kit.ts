import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const paint = (color: string, extra: THREE.MeshLambertMaterialParameters = {}) =>
  new THREE.MeshLambertMaterial({ color, flatShading: true, side: THREE.DoubleSide, ...extra });
/** Svietiace časti prekračujú jas 1, aby ich zachytila žiara. */
const glow = (color: string, power = 1.5) =>
  new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power) });

export const M = {
  hull: paint('#c9d6ea'),
  blue: paint('#2f7fe0'),
  navy: paint('#28406e'),
  red: paint('#e2463c'),
  steel: paint('#6d7c98'),
  dark: paint('#3d4863'),
  gold: paint('#d9a930'),
  rust: paint('#bb4a35'),
  maroon: paint('#96304a'),
  plum: paint('#6d4080'),
  bone: paint('#b9a99a'),
  rock: paint('#5b5f72'),
  glass: paint('#17304f', { emissive: '#1d6f9c', emissiveIntensity: 0.6 }),
  cyan: glow('#4fd8ff'),
  white: glow('#ffffff', 1.25),
  /** Žeravé miesta v krajine; tmavšie, aby si ich nikto nesplietol so strelou. */
  coal: glow('#8a2a0c', 0.7),
  ember: glow('#ff6a2a'),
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
