import * as THREE from 'three';
import type { Paint } from '@/game/pilot';
import type { BaseId, Item, Rarity, Slot } from '@/game/items';
import type { RelicId } from '@/game/relics';
import { gearModel } from './gear';
import { discard } from './kit';
import { moduleModel, playerShip } from './models';
import { relicModel } from './relic';

/** Dvojnásobok najväčšieho použitia, aby bol obrázok ostrý aj na jemnom displeji. */
const SIZE = 192;
const SIDE = new THREE.Vector3(-0.75, 0.95, 0.8);
const FRONT = new THREE.Vector3(0.45, 0.35, 1);
/** Odkiaľ sa fotí; väčšina zboku zozadu ako loď v hangári. */
const VIEW: Partial<Record<BaseId, THREE.Vector3>> = {
  veil: FRONT,
  wall: FRONT,
  reactor: FRONT,
  capacitor: FRONT,
  // Rakety trčia vpredu.
  pod: new THREE.Vector3(-0.6, 0.75, -1),
};

function studio() {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setSize(SIZE, SIZE, false);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.3;
  const scene = new THREE.Scene();
  const key = new THREE.DirectionalLight('#fff1dc', 3.2);
  key.position.set(-3, 6, 4);
  // Studené svetlo zozadu oddelí tmavé diely od tmavého políčka.
  const rim = new THREE.DirectionalLight('#7fb4ff', 2.4);
  rim.position.set(4, 2, -5);
  scene.add(new THREE.HemisphereLight('#cfdcff', '#3a3f55', 1.5), key, rim);
  return { renderer, scene, camera: new THREE.PerspectiveCamera(24, 1, 0.1, 100) };
}
let room: ReturnType<typeof studio> | null = null;
/** Loď vo Výbave je väčšia než kusy; záber je pevný, aby moduly sedeli oproti svojim miestam. */
const SHIP = 720;
const above = new THREE.OrthographicCamera(-3.3, 3.3, 3.3, -3.3, 1, 40);
above.position.set(0, 18, 6);
above.lookAt(0, 0, 0);
let last: { id: string; url: string | null } | null = null;

/** Celá loď zhora, nosom hore, s namontovanými modulmi po stranách. */
export function shipPortrait(gear: Partial<Record<Slot, Item>>, paint: Paint): string | null {
  const id = [
    paint,
    ...(['hull', 'front', 'rear', 'left', 'right'] as const).map(
      (slot) => gear[slot] && gear[slot].base + gear[slot].rarity,
    ),
  ].join();
  if (last?.id === id) return last.url;
  let url: string | null = null;
  try {
    const { renderer, scene } = (room ??= studio());
    const model = playerShip(gear, paint);
    for (const slot of ['left', 'right'] as const) {
      if (!gear[slot]) continue;
      const side = moduleModel(gear[slot].base);
      side.position.x = slot === 'left' ? -2.65 : 2.65;
      model.add(side);
    }
    scene.add(model);
    renderer.setSize(SHIP, SHIP, false);
    renderer.render(scene, above);
    url = renderer.domElement.toDataURL();
    renderer.setSize(SIZE, SIZE, false);
    discard(model);
  } catch {
    // Bez obrázka ostanú miesta na výbavu čitateľné.
  }
  last = { id, url };
  return url;
}
const done = new Map<string, string | null>();

/** Obrázok kusu výbavy; vykreslí sa raz, keď ho treba. Bez 3D vráti null a stačí plochá značka. */
export const portrait = (base: BaseId, rarity: Rarity) =>
  once(`${base}${rarity}`, () => gearModel(base, rarity), VIEW[base] ?? SIDE);
export const relicPortrait = (id: RelicId) => once(id, () => relicModel(id), FRONT);

function once(id: string, build: () => THREE.Group, from: THREE.Vector3): string | null {
  if (!done.has(id)) {
    try {
      done.set(id, shoot(build(), from));
    } catch {
      done.set(id, null);
    }
  }
  return done.get(id)!;
}

/** Orezanie presne podľa obrysu, aby dlhá hlaveň aj guľa vyplnili políčko rovnako. */
function fill(camera: THREE.PerspectiveCamera, model: THREE.Object3D) {
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  model.updateMatrixWorld(true);
  const seen = new THREE.Box2();
  const at = new THREE.Vector3();
  model.traverse((one) => {
    if (!(one instanceof THREE.Mesh)) return;
    const spots = (one.geometry as THREE.BufferGeometry).getAttribute('position');
    for (let i = 0; i < spots.count; i++) {
      at.fromBufferAttribute(spots, i).applyMatrix4(one.matrixWorld).project(camera);
      seen.expandByPoint(new THREE.Vector2(at.x, at.y));
    }
  });
  const middle = seen.getCenter(new THREE.Vector2());
  const size = seen.getSize(new THREE.Vector2());
  const zoom = 1.9 / Math.max(size.x, size.y);
  camera.projectionMatrix
    .premultiply(new THREE.Matrix4().makeTranslation(-middle.x, -middle.y, 0))
    .premultiply(new THREE.Matrix4().makeScale(zoom, zoom, 1));
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
}

function shoot(model: THREE.Group, from: THREE.Vector3): string {
  const { renderer, scene, camera } = (room ??= studio());
  scene.add(model);
  const { center, radius } = new THREE.Box3()
    .setFromObject(model)
    .getBoundingSphere(new THREE.Sphere());
  camera.position.copy(center).addScaledVector(from.clone().normalize(), radius * 5);
  camera.lookAt(center);
  fill(camera, model);
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL();
  discard(model);
  return url;
}
