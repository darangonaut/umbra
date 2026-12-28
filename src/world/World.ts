import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ENEMIES } from '@/game/enemies';
import {
  BEAM,
  FIELD,
  modulePlace,
  twinSide,
  type Flight,
  type FlightEvent,
  type Pickup,
  type ShotKind,
  GATE,
  VENT,
} from '@/game/flight';
import type { Item, Rarity, Slot } from '@/game/items';
import { M, discard } from './kit';
import { enemyModel, moduleModel, playerShip } from './models';
import { LOOKS, type Look } from './scenes';
import { SCROLL, Terrain } from './terrain';

const SPARKS = 900;
const SHARDS = 260;
const DUST = 260;
const FLASHES = 4;
const STREAKS = 90;
/** Aká časť šírky poľa je vidno na telefóne. */
const NARROW = 0.56;
export const RARITY_COLOR: Record<Rarity, string> = {
  0: '#b8c4d8',
  1: '#5fd08a',
  2: '#4c9dff',
  3: '#b670ff',
  4: '#ffb03b',
};

const SHOT: Record<ShotKind, { color: string; size: [number, number, number] }> = {
  bolt: { color: '#6fe0ff', size: [0.12, 0.12, 0.55] },
  lance: { color: '#9dfcff', size: [0.16, 0.16, 2.2] },
  plasma: { color: '#7d8bff', size: [0.55, 0.55, 0.55] },
  rocket: { color: '#7fe0c8', size: [0.17, 0.17, 0.42] },
  wave: { color: '#6dffc4', size: [0.3, 0.15, 0.3] },
  mirror: { color: '#ffffff', size: [0.2, 0.2, 0.4] },
  spark: { color: '#9fd0ff', size: [0.15, 0.15, 0.35] },
};

interface Spark {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  size: number;
  color: THREE.Color;
  drag: number;
}
interface Wreck extends Spark {
  spin: number;
}
interface Ripple {
  mesh: THREE.Mesh;
  age: number;
  life: number;
  radius: number;
}

const glowing = (extra: THREE.MeshBasicMaterialParameters = {}) =>
  new THREE.MeshBasicMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    ...extra,
  });

export class World {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly composer: EffectComposer;
  private readonly bloom: UnrealBloomPass;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(30, 1, 1, 400);
  private readonly sky = new THREE.HemisphereLight('#fff', '#000', 1);
  private readonly moon = new THREE.DirectionalLight('#fff', 1);
  private readonly lamp = new THREE.SpotLight('#fff', 900, 60, 0.42, 0.7, 1.6);
  private readonly fog = new THREE.Fog('#000', 55, 125);
  private readonly terrain = new Terrain();
  private look: Look = LOOKS['ice-1']!;
  private readonly vents: { ring: THREE.Mesh; fill: THREE.Mesh }[] = [];
  private readonly gates: THREE.Mesh[][] = [];
  private readonly flashes: { light: THREE.PointLight; left: number }[] = [];
  private readonly shots: THREE.InstancedMesh;
  private readonly bullets: THREE.InstancedMesh;
  private readonly cores: THREE.InstancedMesh;
  private readonly sparks: THREE.InstancedMesh;
  private readonly shards: THREE.InstancedMesh;
  private readonly dust: THREE.Points;
  private readonly streaks: THREE.InstancedMesh;
  private readonly shield: THREE.Mesh;
  private readonly beams: THREE.Mesh[] = [];
  private readonly enemies = new Map<
    number,
    { model: THREE.Group; halo: THREE.Mesh | null; size: number }
  >();
  private readonly pickups = new Map<Pickup, THREE.Mesh>();
  private readonly modules: { slot: 'left' | 'right'; model: THREE.Group; item: Item }[] = [];
  private ship = new THREE.Group();
  private twin: THREE.Group | null = null;
  private live: Spark[] = [];
  private wrecks: Wreck[] = [];
  private ripples: Ripple[] = [];
  private arcs: { line: THREE.Mesh; left: number }[] = [];
  private shake = 0;
  private shieldFlash = 0;
  private clock = 0;
  /** 0 = hangár zblízka, 1 = let. */
  private zoom = 0;
  private distance = 60;
  private readonly ray = new THREE.Raycaster();
  private readonly deck = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private readonly white = new THREE.MeshLambertMaterial({
    color: '#c9a79c',
    emissive: '#a8503c',
    emissiveIntensity: 0.7,
    flatShading: true,
    side: THREE.DoubleSide,
  });

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio));
    this.renderer.shadowMap.enabled = true;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.moon.position.set(-18, 34, 6);
    this.moon.castShadow = true;
    this.moon.shadow.mapSize.set(2048, 2048);
    Object.assign(this.moon.shadow.camera, {
      left: -54,
      right: 54,
      top: 54,
      bottom: -54,
      far: 110,
    });
    this.moon.shadow.normalBias = 0.05;
    this.lamp.target.position.set(0, -11, -14);
    this.scene.add(this.sky, this.moon, this.lamp, this.lamp.target, this.terrain.group);
    for (let i = 0; i < FLASHES; i++) {
      const light = new THREE.PointLight('#ff9a4a', 0, 26, 1.5);
      this.flashes.push({ light, left: 0 });
      this.scene.add(light);
    }

    const instanced = (geometry: THREE.BufferGeometry, material: THREE.Material, count: number) => {
      const mesh = new THREE.InstancedMesh(geometry, material, count);
      mesh.frustumCulled = false;
      mesh.count = 0;
      mesh.setColorAt(0, new THREE.Color());
      this.scene.add(mesh);
      return mesh;
    };
    this.shots = instanced(new THREE.OctahedronGeometry(1, 0), glowing(), 600);
    this.bullets = instanced(
      new THREE.OctahedronGeometry(1, 1),
      new THREE.MeshBasicMaterial(),
      900,
    );
    this.cores = instanced(new THREE.OctahedronGeometry(1, 0), new THREE.MeshBasicMaterial(), 900);
    this.sparks = instanced(new THREE.TetrahedronGeometry(1, 0), glowing(), SPARKS);
    this.shards = instanced(
      new THREE.TetrahedronGeometry(1, 0),
      new THREE.MeshLambertMaterial({ flatShading: true }),
      SHARDS,
    );

    this.streaks = instanced(
      new THREE.BoxGeometry(0.05, 0.05, 1),
      glowing({ opacity: 0.5 }),
      STREAKS,
    );

    this.shield = new THREE.Mesh(
      new THREE.IcosahedronGeometry(2.1, 1),
      glowing({ color: '#3fa9ff', wireframe: true, opacity: 0 }),
    );
    this.scene.add(this.shield);

    const specks = new Float32Array(DUST * 3).map(
      (_, i) => (Math.random() - 0.5) * [96, 16, 80][i % 3]!,
    );
    const dust = new THREE.BufferGeometry().setAttribute(
      'position',
      new THREE.BufferAttribute(specks, 3),
    );
    this.dust = new THREE.Points(
      dust,
      new THREE.PointsMaterial({ size: 0.13, transparent: true, opacity: 0.55, depthWrite: false }),
    );
    this.dust.frustumCulled = false;
    this.scene.add(this.dust, this.ship);

    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(this.renderer, target);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.5, 0.45, 0.9);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.resize();
    window.addEventListener('resize', this.resize);
    this.use('ice-1');
  }

  dispose() {
    window.removeEventListener('resize', this.resize);
    this.composer.dispose();
    this.renderer.dispose();
  }

  private readonly resize = () => {
    const { innerWidth: w, innerHeight: h } = window;
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.distance = this.fit();
    // Na úzkej obrazovke je kamera ďalej, hmla musí ustúpiť s ňou.
    this.fog.near = this.distance;
    this.fog.far = this.distance * 2.3;
  };

  /** Najmenšia vzdialenosť, z ktorej je vidno celé herné pole. */
  private fit(): number {
    let near = 20;
    let far = 200;
    for (let i = 0; i < 20; i++) {
      const mid = (near + far) / 2;
      this.aim(mid);
      this.camera.updateMatrixWorld();
      const ok = [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ].every(([x, y]) => {
        const p = new THREE.Vector3(
          x! * FIELD.x * (this.tall ? NARROW : 1),
          0,
          -y! * FIELD.y,
        ).project(this.camera);
        return Math.abs(p.x) < 0.985 && Math.abs(p.y) < 0.985;
      });
      if (ok) far = mid;
      else near = mid;
    }
    return far;
  }
  /** Na výšku sa celé pole nezmestí tak, aby bolo niečo vidno: ukáže sa časť a kamera ide za loďou. */
  private get tall() {
    return this.camera.aspect < 0.8;
  }
  private get follow() {
    return this.tall ? 1 - NARROW : 0.04;
  }
  private aim(distance: number) {
    // Hore treba miesto na ukazovatele, preto je pole na výšku nižšie.
    const middle = this.tall ? -3 : 0.6;
    this.camera.position.set(0, distance * 0.93, distance * 0.37 + middle);
    this.camera.lookAt(0, 0, middle);
  }

  /** Krajina podľa označenia misie. */
  use(mission: string) {
    const look = LOOKS[mission]!;
    this.look = look;
    this.scene.background = new THREE.Color(look.fog);
    this.fog.color.set(look.fog);
    this.scene.fog = this.fog;
    // Tlmené svetlo: sýte farby robili z krajiny hračku.
    const calm = (light: THREE.Color, color: string) => {
      light.set(color);
      const grey = light.r * 0.3 + light.g * 0.59 + light.b * 0.11;
      light.lerp(new THREE.Color(grey, grey, grey), 0.55);
    };
    calm(this.sky.color, look.sky);
    calm(this.sky.groundColor, look.ground);
    this.sky.intensity = 0.7 * look.light;
    calm(this.moon.color, look.moon);
    this.moon.intensity = 1.9 * look.light;
    calm(this.lamp.color, look.lamp);
    const dust = this.dust.material as THREE.PointsMaterial;
    dust.color.set(look.dust.color);
    dust.size = look.dust.size;
    this.terrain.use(look);
  }

  setShip(gear: Partial<Record<Slot, Item>>, twin: boolean) {
    discard(this.ship);
    this.ship = playerShip(gear);
    this.scene.add(this.ship);
    if (this.twin) discard(this.twin);
    this.twin = null;
    if (twin) {
      this.twin = playerShip(gear);
      const ghost = glowing({ color: '#1f6fa8', opacity: 0.55 });
      this.twin.traverse((one) => {
        if (!(one instanceof THREE.Mesh)) return;
        one.material = ghost;
        one.castShadow = false;
      });
      this.twin.scale.setScalar(0.8);
      this.scene.add(this.twin);
    }
    for (const { model } of this.modules) discard(model);
    this.modules.length = 0;
    for (const slot of ['left', 'right'] as const) {
      const item = gear[slot];
      if (!item) continue;
      const model = moduleModel(item.base);
      this.modules.push({ slot, model, item });
      this.scene.add(model);
    }
  }

  /** Bod herného poľa pod kurzorom. */
  point(clientX: number, clientY: number): { x: number; y: number } | null {
    const at = new THREE.Vector2(
      (clientX / window.innerWidth) * 2 - 1,
      1 - (clientY / window.innerHeight) * 2,
    );
    this.ray.setFromCamera(at, this.camera);
    const hit = this.ray.ray.intersectPlane(this.deck, new THREE.Vector3());
    return hit && { x: hit.x, y: -hit.z };
  }

  /** Odstráni zvyšky predošlého letu. */
  clear() {
    for (const { model, halo } of this.enemies.values()) {
      discard(model);
      if (halo) discard(halo);
    }
    this.enemies.clear();
    for (const mesh of this.pickups.values()) discard(mesh);
    this.pickups.clear();
    this.shots.count = this.bullets.count = this.cores.count = 0;
    for (const beam of this.beams) beam.visible = false;
    for (const { ring, fill } of this.vents) ring.visible = fill.visible = false;
    for (const bars of this.gates) for (const bar of bars) bar.visible = false;
  }

  /** `flight` je null v hangári; `dt` nula pri pauze. */
  frame(flight: Flight | null, dt: number, still: boolean, draw = true) {
    this.clock += dt;
    if (flight) for (const event of flight.events) this.react(event, flight);
    this.terrain.move(dt * (flight?.bubble ? 0.5 : 1), this.clock);
    this.moveDust(dt, flight?.wind ?? 0);
    this.zoom += ((flight ? 1 : 0) - this.zoom) * (1 - Math.exp(-dt * 3.2));
    this.placeShip(flight);
    if (flight) {
      this.placeEnemies(flight, dt);
      this.placeShots(flight);
      this.placePickups(flight);
      this.placeBeams(flight);
      this.placeHazards(flight);
    }
    this.moveEffects(dt);
    this.placeCamera(flight, still ? 0 : dt);
    if (draw) this.composer.render();
  }

  private placeCamera(flight: Flight | null, dt: number) {
    this.aim(this.distance);
    const side = (flight?.x ?? 0) * this.follow;
    const wide = this.camera.aspect > 1.2;
    const near = new THREE.Vector3(wide ? -2.2 : 0, wide ? 6 : 9, wide ? 12.5 : 18);
    const look = new THREE.Vector3(wide ? -3.4 : 0, wide ? -0.6 : -3.6, 0);
    const ease = this.zoom * this.zoom * (3 - 2 * this.zoom);
    const from = this.camera.position.clone().add(new THREE.Vector3(side, 0, 0));
    this.camera.position.copy(near.lerp(from, ease));
    this.camera.lookAt(look.lerp(new THREE.Vector3(side, 0, this.tall ? -3 : 0.6), ease));
    this.shake = Math.max(0, this.shake - dt * 2.2);
    const kick = this.shake * this.shake * 0.7;
    this.camera.position.x += Math.sin(this.clock * 71) * kick;
    this.camera.position.z += Math.cos(this.clock * 83) * kick;
  }

  private placeShip(flight: Flight | null) {
    const { ship } = this;
    const idle = Math.sin(this.clock * 1.3);
    if (flight) {
      ship.position.set(flight.x, 0, -flight.y);
      ship.rotation.set(0, 0, -flight.lean * 0.55);
      ship.visible = flight.state !== 'lost';
    } else {
      ship.position.set(0, idle * 0.14, 0);
      ship.rotation.set(0, 0.55, Math.sin(this.clock * 0.7) * 0.1);
      ship.visible = true;
    }
    for (const name of ['flame0', 'flame1', 'flame2']) {
      const flame = ship.getObjectByName(name);
      if (flame) flame.scale.z = 0.8 + Math.random() * 0.5 + (flight ? 0.3 : 0);
    }
    this.lamp.position.set(ship.position.x, -1.2, ship.position.z - 1);
    this.lamp.target.position.set(ship.position.x, -11, ship.position.z - 15);
    const at = { x: ship.position.x, y: -ship.position.z, time: this.clock };
    for (const { slot, model, item } of this.modules) {
      const place = modulePlace(flight ?? at, slot, item.base);
      model.visible = ship.visible;
      model.position.set(place.x, ship.position.y, -place.y);
      if (item.base === 'guard') model.rotation.y = this.clock * 5;
    }
    if (this.twin) {
      const x = ship.position.x - twinSide(at) * 3.4;
      this.twin.position.x += (x - this.twin.position.x) * 0.12;
      this.twin.position.y = ship.position.y - 0.3;
      this.twin.position.z = ship.position.z + 1.5;
      this.twin.visible = flight?.state !== 'lost';
    }
    this.shield.position.copy(ship.position);
    this.shield.rotation.y = this.clock;
    const strength = flight ? flight.shield / (flight.ship.shield || 1) : 0;
    (this.shield.material as THREE.MeshBasicMaterial).opacity = ship.visible
      ? strength * 0.1 +
        this.shieldFlash +
        (flight && flight.safe > 0 && flight.time > 2 ? 0.45 : 0)
      : 0;
  }

  private placeEnemies(flight: Flight, dt: number) {
    const seen = new Set<number>();
    for (const e of flight.enemies) {
      seen.add(e.id);
      let entry = this.enemies.get(e.id);
      if (!entry) {
        const model = enemyModel(e.kind);
        let halo: THREE.Mesh | null = null;
        if (e.traits.length) {
          halo = new THREE.Mesh(
            new THREE.RingGeometry(e.radius * 1.35, e.radius * 1.5, 6).rotateX(-Math.PI / 2),
            glowing({ color: '#ffb52e', side: THREE.DoubleSide }),
          );
          this.scene.add(halo);
        }
        model.traverse((one) => {
          if (one instanceof THREE.Mesh) one.userData.paint = one.material;
        });
        const size = (e.radius / ENEMIES[e.kind].radius) * (e.traits.length ? 1.15 : 1);
        entry = { model, halo, size };
        this.enemies.set(e.id, entry);
        this.scene.add(model);
      }
      const { model, halo } = entry;
      const lean = dt ? (e.x - model.position.x) / dt : 0;
      model.position.set(e.x, 0, -e.y);
      if (e.kind === 'rock' || e.kind === 'mine') model.rotation.set(e.age * 0.7, e.age * 0.9, 0);
      else if (e.path === 'cross') model.rotation.set(0, (e.id % 2 ? -1 : 1) * 0.9, 0);
      else if (e.path === 'flank') model.rotation.set(0, e.ox < 0 ? 1.1 : -1.1, 0);
      else if (e.kind === 'warden') model.rotation.y = e.age * 0.8;
      else if (!e.parent && e.kind !== 'tower')
        model.rotation.z += (Math.max(-0.6, Math.min(0.6, -lean * 0.05)) - model.rotation.z) * 0.15;
      const spin = model.getObjectByName('spin');
      if (spin) spin.rotation.y = e.age * (e.kind === 'spinner' ? 3 : 0.8);
      // Boss pod stálou paľbou by blikal celý a stratil by tvar, preto sa len chveje.
      const boss = ENEMIES[e.kind].phases !== undefined;
      if (boss && e.flash > 0) model.position.y = Math.sin(this.clock * 90) * 0.14;
      // Na telefóne vidno aj miesto, kde stroje vznikajú, preto dorastú.
      if (e.age < 0.4) model.scale.setScalar(entry.size * Math.min(1, e.age * 2.5 + 0.01));
      else model.scale.setScalar(entry.size);
      const lit = e.flash > 0 && !e.guarded && !boss;
      if (model.userData.lit !== lit) {
        model.userData.lit = lit;
        model.traverse((one) => {
          if (one instanceof THREE.Mesh)
            one.material = lit ? this.white : (one.userData.paint as THREE.Material);
        });
      }
      halo?.position.set(e.x, 0.1, -e.y);
      if (halo) halo.rotation.y = e.age * 1.5;
    }
    for (const [id, { model, halo }] of this.enemies)
      if (!seen.has(id)) {
        discard(model);
        if (halo) discard(halo);
        this.enemies.delete(id);
      }
  }

  private readonly dummy = new THREE.Object3D();
  private readonly tint = new THREE.Color();
  private put(
    mesh: THREE.InstancedMesh,
    i: number,
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    turn: number,
    color: THREE.Color,
  ) {
    this.dummy.position.set(x, y, z);
    this.dummy.rotation.set(0, turn, 0);
    this.dummy.scale.set(sx, sy, sz);
    this.dummy.updateMatrix();
    mesh.setMatrixAt(i, this.dummy.matrix);
    mesh.setColorAt(i, color);
  }
  private flush(mesh: THREE.InstancedMesh, count: number) {
    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  private placeShots(flight: Flight) {
    let n = 0;
    for (const s of flight.shots.slice(0, 600)) {
      const { color, size } = SHOT[s.kind];
      this.tint.set(color).multiplyScalar(s.source === 'front' ? 1.9 : 1.4);
      this.put(this.shots, n++, s.x, 0, -s.y, ...size, Math.atan2(-s.vx, s.vy), this.tint);
    }
    this.flush(this.shots, n);
    n = 0;
    // Plný farebný obal a biely stred: strely musia byť čitateľné aj vo výbuchu.
    for (const b of flight.bullets.slice(0, 900)) {
      const pulse = b.radius * (1.25 + Math.sin(this.clock * 18 + b.x) * 0.08);
      this.tint.set(b.radius > 0.4 ? '#ff6a10' : '#ff1f4f').multiplyScalar(1.25);
      this.put(this.bullets, n, b.x, 0, -b.y, pulse, pulse, pulse, 0, this.tint);
      this.tint.set('#ffe9d8');
      this.put(
        this.cores,
        n,
        b.x,
        pulse,
        -b.y,
        pulse * 0.5,
        pulse * 0.5,
        pulse * 0.5,
        0,
        this.tint,
      );
      n++;
    }
    this.flush(this.bullets, n);
    this.flush(this.cores, n);
  }

  private placePickups(flight: Flight) {
    const seen = new Set<Pickup>(flight.pickups);
    for (const p of flight.pickups) {
      let mesh = this.pickups.get(p);
      if (!mesh) {
        const crate = p.kind === 'item';
        const color = p.item ? RARITY_COLOR[p.item.rarity] : null;
        const material = color
          ? new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.6) })
          : { credits: M.yellow, repair: M.green, energy: M.cyan, bomb: M.violet, item: M.white }[
              p.kind
            ];
        mesh = new THREE.Mesh(
          crate
            ? new THREE.OctahedronGeometry(0.62, 0)
            : p.kind === 'credits'
              ? new THREE.OctahedronGeometry(0.24, 0)
              : new THREE.BoxGeometry(0.6, 0.6, 0.6),
          material,
        );
        if (crate) {
          const ring = new THREE.Mesh(
            new THREE.TorusGeometry(1, 0.06, 4, 8).rotateX(Math.PI / 2),
            material,
          );
          mesh.add(ring);
        }
        this.pickups.set(p, mesh);
        this.scene.add(mesh);
      }
      mesh.position.set(p.x, 0, -p.y);
      mesh.rotation.y = p.age * 3;
    }
    for (const [p, mesh] of this.pickups)
      if (!seen.has(p)) {
        discard(mesh);
        this.pickups.delete(p);
      }
  }

  private placeBeams(flight: Flight) {
    flight.beams.forEach((beam, i) => {
      let mesh = this.beams[i];
      if (!mesh) {
        mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 0.2, 1), glowing());
        this.beams.push(mesh);
        this.scene.add(mesh);
      }
      const live = beam.age > BEAM.warn;
      const length = beam.y + FIELD.y + 6;
      const fade = live ? 1 - (beam.age - BEAM.warn) / BEAM.live : beam.age / BEAM.warn;
      mesh.visible = beam.age < BEAM.warn + BEAM.live;
      mesh.position.set(beam.x, 0, -beam.y + length / 2 + 1);
      mesh.scale.set(live ? BEAM.width * (0.5 + fade * 0.6) : 0.1, 1, length);
      const material = mesh.material as THREE.MeshBasicMaterial;
      material.color.set(live ? '#ff5fd0' : '#ff2e63').multiplyScalar(live ? 2 : 0.4 + fade * 0.8);
    });
    for (let i = flight.beams.length; i < this.beams.length; i++) this.beams[i]!.visible = false;
  }

  private placeHazards(flight: Flight) {
    flight.vents.forEach((vent, i) => {
      let pair = this.vents[i];
      if (!pair) {
        const flat = (g: THREE.BufferGeometry) =>
          new THREE.Mesh(g.rotateX(-Math.PI / 2), glowing({ side: THREE.DoubleSide }));
        pair = {
          ring: flat(new THREE.RingGeometry(0.93, 1, 10)),
          fill: flat(new THREE.CircleGeometry(1, 10)),
        };
        this.vents.push(pair);
        this.scene.add(pair.ring, pair.fill);
      }
      const { ring, fill } = pair;
      const warned = Math.min(1, vent.age / VENT.warn);
      ring.visible = fill.visible = !vent.fired;
      for (const mesh of [ring, fill]) mesh.position.set(vent.x, -0.2, -vent.y);
      ring.scale.setScalar(VENT.radius);
      // Výplň dorastie po okraj presne vo chvíli výbuchu.
      fill.scale.setScalar(Math.max(0.01, VENT.radius * warned));
      // Rovnaká reč ako nepriateľské strely: červená plocha a svetlý okraj.
      (ring.material as THREE.MeshBasicMaterial).color.set('#ffc4b8');
      (fill.material as THREE.MeshBasicMaterial).color
        .set('#ff2448')
        .multiplyScalar(0.2 + warned * 0.35);
    });
    for (const { ring, fill } of this.vents.slice(flight.vents.length))
      ring.visible = fill.visible = false;

    flight.gates.forEach((gate, i) => {
      let bars = this.gates[i];
      if (!bars) {
        bars = [0, 1, 2, 3].map((n) => {
          const mesh =
            n < 2
              ? new THREE.Mesh(
                  new THREE.BoxGeometry(1, 0.2, 0.22),
                  glowing({ color: new THREE.Color('#ff3f6a').multiplyScalar(1.6) }),
                )
              : new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 0), M.steel);
          this.scene.add(mesh);
          return mesh;
        });
        this.gates.push(bars);
      }
      const reach = FIELD.x + 30;
      [-1, 1].forEach((side, n) => {
        const edge = gate.x + side * GATE.half;
        const length = Math.abs(side * reach - edge);
        const bar = bars[n]!;
        bar.visible = true;
        bar.position.set(edge + (side * length) / 2, 0, -gate.y);
        bar.scale.set(length, 1, 1 + Math.sin(this.clock * 30) * 0.25);
        const post = bars[n + 2]!;
        post.visible = true;
        post.position.set(edge, 0, -gate.y);
        post.rotation.y = this.clock * 2;
      });
    });
    for (const bars of this.gates.slice(flight.gates.length))
      for (const bar of bars) bar.visible = false;
  }

  // ------------------------------------------------------------------ efekty

  private react(event: FlightEvent, flight: Flight) {
    switch (event.type) {
      case 'boom': {
        const { x, y, size, tone } = event;
        const color = { enemy: '#ff8a3c', boss: '#ffb45e', ship: '#5fc8ff', plasma: '#8f9bff' }[
          tone
        ];
        this.burst(x, -y, Math.round(8 + size * 9), color, size);
        if (tone !== 'plasma') {
          this.debris(x, -y, Math.round(3 + size * 3), size);
          this.ripple(x, -y, size * 2.6, color);
          this.flash(x, -y, color, size * 130);
          this.shake = Math.min(1.2, this.shake + size * (tone === 'enemy' ? 0.09 : 0.35));
        }
        break;
      }
      case 'hit':
        this.burst(
          event.x,
          -event.y,
          event.crit ? 6 : 2,
          event.crit ? '#ffe27a' : '#9fe8ff',
          event.crit ? 0.6 : 0.3,
        );
        break;
      case 'vent': {
        const color = this.look.liquid;
        this.burst(event.x, -event.y, 45, color, 1.6);
        this.burst(event.x, -event.y, 14, '#ffd9b0', 1);
        this.ripple(event.x, -event.y, VENT.radius * 1.3, '#ff8a4a');
        this.flash(event.x, -event.y, color, 420);
        this.shake = Math.min(1.2, this.shake + 0.25);
        break;
      }
      case 'arc':
        for (let i = 1; i < event.points.length; i++)
          this.bolt(event.points[i - 1]!, event.points[i]!);
        break;
      case 'pulse':
        this.ripple(event.x, -event.y, event.radius, '#58c4ff');
        break;
      case 'bomb':
        this.ripple(flight.x, -flight.y, 26, '#ffffff');
        this.ripple(flight.x, -flight.y, 18, '#5fb8ff');
        this.flash(flight.x, -flight.y, '#bfe4ff', 900);
        this.shake = 1.1;
        break;
      case 'hurt':
        this.shieldFlash = event.hull ? 0.1 : 0.7;
        if (event.hull) this.burst(flight.x, -flight.y, 10, '#ff6a4a', 0.8);
        this.shake = Math.min(1.2, this.shake + (event.hull ? 0.55 : 0.2));
        break;
      case 'shieldBreak':
        this.ripple(flight.x, -flight.y, 4, '#58a8ff');
        break;
      case 'level':
        for (const radius of [5, 9, 14]) this.ripple(flight.x, -flight.y, radius, '#ffd65a');
        this.flash(flight.x, -flight.y, '#ffd65a', 500);
        this.burst(flight.x, -flight.y, 40, '#ffd65a', 1.4);
        break;
      case 'phase':
        this.shake = 0.9;
        break;
      case 'pickup':
        if (event.item) this.ripple(flight.x, -flight.y, 3.5, RARITY_COLOR[event.item.rarity]);
        break;
    }
  }

  private burst(x: number, z: number, count: number, color: string, power: number) {
    for (let i = 0; i < count && this.live.length < SPARKS; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = (3 + Math.random() * 11) * (0.5 + power * 0.45);
      this.live.push({
        x,
        y: 0,
        z,
        vx: Math.cos(a) * v,
        vy: (Math.random() - 0.3) * v * 0.6,
        vz: Math.sin(a) * v,
        age: 0,
        life: 0.25 + Math.random() * 0.5,
        size: 0.1 + Math.random() * 0.14 * (1 + power),
        drag: 3,
        color: new THREE.Color(color).multiplyScalar(1 + Math.random()),
      });
    }
  }
  private debris(x: number, z: number, count: number, size: number) {
    for (let i = 0; i < count && this.wrecks.length < SHARDS; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 2 + Math.random() * 7;
      this.wrecks.push({
        x,
        y: 0,
        z,
        vx: Math.cos(a) * v,
        vy: 2 + Math.random() * 5,
        vz: Math.sin(a) * v + SCROLL * 0.5,
        age: 0,
        life: 1.6,
        size: 0.16 + Math.random() * 0.16 * size,
        spin: Math.random() * 10,
        drag: 0.4,
        color: new THREE.Color(['#5a2f38', '#6e4236', '#3a4050'][i % 3]),
      });
    }
  }
  private ripple(x: number, z: number, radius: number, color: string) {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.86, 1, 28).rotateX(-Math.PI / 2),
      glowing({ color, side: THREE.DoubleSide }),
    );
    mesh.position.set(x, 0.05, z);
    mesh.scale.setScalar(0.01);
    this.scene.add(mesh);
    this.ripples.push({ mesh, age: 0, life: 0.35 + radius * 0.012, radius });
  }
  private flash(x: number, z: number, color: string, power: number) {
    const slot = this.flashes.reduce((a, b) => (b.left < a.left ? b : a));
    slot.left = 1;
    slot.light.color.set(color);
    slot.light.position.set(x, 0.5, z);
    slot.light.userData.power = power;
  }
  private bolt([ax, ay]: [number, number], [bx, by]: [number, number]) {
    const joints = Array.from({ length: 6 }, (_, i) => {
      const t = i / 5;
      const wobble = i && i < 5 ? 0.9 : 0;
      return new THREE.Vector3(
        ax + (bx - ax) * t + (Math.random() - 0.5) * wobble,
        0.1,
        -(ay + (by - ay) * t) + (Math.random() - 0.5) * wobble,
      );
    });
    const path = new THREE.CurvePath<THREE.Vector3>();
    for (let i = 1; i < joints.length; i++)
      path.add(new THREE.LineCurve3(joints[i - 1]!, joints[i]!));
    const line = new THREE.Mesh(
      new THREE.TubeGeometry(path, 10, 0.07, 3),
      glowing({ color: new THREE.Color('#a9d8ff').multiplyScalar(2) }),
    );
    this.scene.add(line);
    this.arcs.push({ line, left: 0.1 });
  }

  private moveEffects(dt: number) {
    this.shieldFlash = Math.max(0, this.shieldFlash - dt * 3);
    const fly = (p: Spark) => {
      p.age += dt;
      const drag = Math.exp(-p.drag * dt);
      p.vx *= drag;
      p.vz *= drag;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      return p.age < p.life;
    };
    this.live = this.live.filter(fly);
    this.live.forEach((p, i) => {
      const left = 1 - p.age / p.life;
      const stretch = 1 + Math.hypot(p.vx, p.vz) * 0.12;
      this.put(
        this.sparks,
        i,
        p.x,
        p.y,
        p.z,
        p.size * left,
        p.size * left,
        p.size * left * stretch,
        Math.atan2(p.vx, p.vz),
        p.color,
      );
    });
    this.flush(this.sparks, this.live.length);
    this.wrecks = this.wrecks.filter((p) => {
      p.vy -= 14 * dt;
      return fly(p) && p.y > -11;
    });
    this.wrecks.forEach((p, i) => {
      const s = p.size * (1 - (p.age / p.life) * 0.5);
      this.put(this.shards, i, p.x, p.y, p.z, s, s * 0.6, s * 1.4, p.age * p.spin, p.color);
    });
    this.flush(this.shards, this.wrecks.length);
    this.ripples = this.ripples.filter((r) => {
      r.age += dt;
      const t = r.age / r.life;
      r.mesh.scale.setScalar(Math.max(0.01, r.radius * (1 - (1 - t) ** 3)));
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - t);
      if (t < 1) return true;
      discard(r.mesh);
      return false;
    });
    this.arcs = this.arcs.filter((a) => {
      a.left -= dt;
      if (a.left > 0) return true;
      discard(a.line);
      return false;
    });
    for (const f of this.flashes) {
      f.left = Math.max(0, f.left - dt * 3.5);
      f.light.intensity = f.left * f.left * ((f.light.userData.power as number | undefined) ?? 0);
    }
  }

  private moveDust(dt: number, wind: number) {
    const at = this.dust.geometry.getAttribute('position') as THREE.BufferAttribute;
    const { speed, drift } = this.look.dust;
    for (let i = 0; i < DUST; i++) {
      const fall = speed + (i % 7);
      const z = at.getZ(i) + dt * (SCROLL + fall);
      const x = at.getX(i) + dt * (drift * fall + wind * 4);
      at.setZ(i, z > 40 ? z - 80 : z);
      at.setX(i, x > 48 ? x - 96 : x < -48 ? x + 96 : x);
    }
    at.needsUpdate = true;
    this.placeWind(wind);
  }
  /** Dlhé čiary snehu ukazujú, kam a ako silno fúka. */
  private placeWind(wind: number) {
    const force = Math.min(1, Math.abs(wind) / 6);
    const count = Math.round(STREAKS * force);
    const at = this.dust.geometry.getAttribute('position');
    this.tint.set('#8fb4d8').multiplyScalar(0.35 + force * 0.5);
    const turn = Math.atan2(wind * 6, 20);
    for (let i = 0; i < count; i++)
      this.put(
        this.streaks,
        i,
        at.getX(i),
        0.4,
        at.getZ(i),
        1,
        1,
        1.5 + force * 3.5,
        turn,
        this.tint,
      );
    this.flush(this.streaks, count);
  }
}
