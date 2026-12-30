import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ENEMIES } from '@/game/enemies';
import {
  BEAM,
  DIVE,
  FIELD,
  modulePlace,
  twinSide,
  type Enemy,
  type Flight,
  type BulletKind,
  type FlightEvent,
  type Target,
  type Pickup,
  type ShotKind,
  BLAST,
  GROUND,
  TANK,
  GATE,
  FENCE,
  mineWarn,
  landing,
  VENT,
} from '@/game/flight';
import type { Item, Slot } from '@/game/items';
import type { Paint } from '@/game/pilot';
import { RELIC } from '@/game/relics';
import { PERK } from '@/game/stats';
import { M, RARITY_COLOR, discard } from './kit';
import { pose, rayLook } from './bosses';
import { enemyModel, moduleModel, playerShip, stumpModel } from './models';
import { LOOKS, type Look } from './scenes';
import { HATCH_LIGHT, ruinModel, targetModel } from './targets';
import { SCROLL, Terrain, type Pad } from './terrain';

const SPARKS = 900;
const SHARDS = 260;
const DUST = 260;
const SMOKE = 140;
const BULLETS = 900;
/** Ako hlboko pod loďou sú strechy cieľov na zemi. */
const SIGHT = 9;
/** Ako dlho sa boss rozpadá, kým vybuchne celý. */
const COLLAPSE = 0.95;
const METAL = ['#5a2f38', '#6e4236', '#3a4050'];
const SHIP = ['#a9b3c2', '#4a6289', '#b8402f'];
const FLASHES = 4;
const STREAKS = 90;
/** Aká časť šírky poľa je vidno na telefóne. */
const NARROW = 0.56;
const SHOT: Record<ShotKind, { color: string; size: [number, number, number] }> = {
  bolt: { color: '#6fe0ff', size: [0.12, 0.12, 0.55] },
  lance: { color: '#9dfcff', size: [0.16, 0.16, 2.2] },
  plasma: { color: '#5f74ff', size: [0.62, 0.62, 0.62] },
  rocket: { color: '#7fe0c8', size: [0.17, 0.17, 0.42] },
  wave: { color: '#6dffc4', size: [0.3, 0.15, 0.3] },
  mirror: { color: '#ffffff', size: [0.2, 0.2, 0.4] },
  spark: { color: '#9fd0ff', size: [0.15, 0.15, 0.35] },
};

/** Pohľad zhora, let smerom −z. Každý druh strely sa musí dať spoznať podľa obrysu, nielen podľa farby. */
const BULLET: Record<BulletKind, { color: string; shape: () => THREE.BufferGeometry }> = {
  ball: { color: '#ff1f4f', shape: () => new THREE.OctahedronGeometry(1, 1) },
  needle: {
    color: '#ff2a3c',
    shape: () => new THREE.OctahedronGeometry(1, 0).scale(0.75, 0.75, 3.1),
  },
  blade: { color: '#ff4a1c', shape: () => star(4, 1.7, 0.5) },
  lump: {
    color: '#ff6a10',
    // Kvapka s chvostom dozadu.
    shape: () => new THREE.ConeGeometry(0.95, 3.4, 6).rotateX(Math.PI / 2).translate(0, 0, 0.9),
  },
  shell: { color: '#ff7a14', shape: () => new THREE.CylinderGeometry(1, 1, 0.9, 6) },
  seed: { color: '#ff2f3a', shape: () => star(8, 1.45, 0.95) },
  missile: {
    color: '#ff3a26',
    shape: () => new THREE.ConeGeometry(0.62, 3, 4).rotateX(-Math.PI / 2),
  },
};
/** Plochá hviezda s hrúbkou, leží v rovine letu. */
function star(points: number, outer: number, inner: number) {
  const shape = new THREE.Shape(
    Array.from({ length: points * 2 }, (_, i) => {
      const r = i % 2 ? inner : outer;
      const a = (i / points) * Math.PI;
      return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r);
    }),
  );
  return new THREE.ExtrudeGeometry(shape, { depth: 0.3, bevelEnabled: false }).rotateX(
    -Math.PI / 2,
  );
}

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
interface Enemy3D {
  model: THREE.Group;
  halo: THREE.Mesh | null;
  size: number;
  parent: number;
  boss: boolean;
  /** Odkiaľ sa dymí: miesta zničených častí. */
  scars: THREE.Vector3[];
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
  private readonly circles: { ring: THREE.Mesh; fill: THREE.Mesh }[] = [];
  private readonly gates: THREE.Mesh[][] = [];
  private readonly fences: THREE.Mesh[][] = [];
  private readonly flashes: { light: THREE.PointLight; left: number }[] = [];
  private readonly shots: THREE.InstancedMesh;
  private readonly bullets: Record<BulletKind, THREE.InstancedMesh>;
  private readonly cores: THREE.InstancedMesh;
  private readonly sparks: THREE.InstancedMesh;
  private readonly shards: THREE.InstancedMesh;
  private readonly dust: THREE.Points;
  private readonly streaks: THREE.InstancedMesh;
  private readonly shield: THREE.Mesh;
  private readonly smokes: THREE.InstancedMesh;
  private readonly beams: THREE.Mesh[][] = [];
  private readonly allies = new Map<number, THREE.Group>();
  private readonly friendly = new THREE.MeshLambertMaterial({
    color: '#5b8fc4',
    emissive: '#2f6fb0',
    emissiveIntensity: 0.55,
    flatShading: true,
  });
  private readonly forge = ['#1f7fae', '#e6fbff'].map((color) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 0.2, 1), glowing({ color }));
    mesh.visible = false;
    return mesh;
  });
  private readonly lane = [0.1, 0.14].map(
    (opacity) =>
      new THREE.Mesh(
        new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({
          color: '#ff2448',
          transparent: true,
          opacity,
          depthWrite: false,
        }),
      ),
  );
  private readonly enemies = new Map<number, Enemy3D>();
  private readonly targets = new Map<number, { model: THREE.Group; pad: Pad; ruin?: boolean }>();
  private dying: { model: THREE.Group; left: number }[] = [];
  private later: { left: number; run: () => void }[] = [];
  private smoke: Wreck[] = [];
  /** Chvíľa po zásahu trupu: loď sčervenie a štít sa nekreslí. */
  private wound = 0;
  private readonly pickups = new Map<Pickup, THREE.Mesh>();
  private readonly modules: { slot: 'left' | 'right'; model: THREE.Group; item: Item }[] = [];
  private ship = new THREE.Group();
  private twin: THREE.Group | null = null;
  private live: Spark[] = [];
  private wrecks: Wreck[] = [];
  private readonly rays: THREE.Mesh[][] = [];
  private ripples: Ripple[] = [];
  private arcs: { line: THREE.Mesh; left: number }[] = [];
  private shake = 0;
  private shieldFlash = 0;
  private clock = 0;
  /** 0 = hangár zblízka, 1 = let. */
  private zoom = 0;
  /** Obrazovka s vlastným obrázkom lode; tá v hangári by bola druhá. */
  parked = false;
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

  private readonly scorched = new THREE.MeshLambertMaterial({
    color: '#ff5a48',
    emissive: '#ff2a1c',
    emissiveIntensity: 0.9,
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
    // Celkom čierny tieň vyzeral ako ďalší stroj.
    this.moon.shadow.intensity = 0.5;
    this.lamp.target.position.set(0, -11, -14);
    this.scene.add(
      this.sky,
      this.moon,
      this.lamp,
      this.lamp.target,
      this.terrain.group,
      ...this.lane,
      ...this.forge,
    );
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
    this.bullets = Object.fromEntries(
      Object.entries(BULLET).map(([kind, { shape }]) => [
        kind,
        instanced(shape(), new THREE.MeshBasicMaterial(), BULLETS),
      ]),
    ) as Record<BulletKind, THREE.InstancedMesh>;
    this.cores = instanced(
      new THREE.OctahedronGeometry(1, 0),
      new THREE.MeshBasicMaterial(),
      BULLETS,
    );
    this.sparks = instanced(new THREE.TetrahedronGeometry(1, 0), glowing(), SPARKS);
    this.shards = instanced(
      new THREE.TetrahedronGeometry(1, 0),
      new THREE.MeshLambertMaterial({ flatShading: true }),
      SHARDS,
    );

    this.smokes = instanced(
      new THREE.IcosahedronGeometry(1, 0),
      new THREE.MeshLambertMaterial({
        flatShading: true,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      }),
      SMOKE,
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

  /** Krajina podľa označenia misie; v hangári let chýba. */
  use(mission: string, flight?: Flight) {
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
    for (const { model } of this.targets.values()) discard(model);
    this.targets.clear();
    for (const target of flight?.ground ?? []) {
      const model = targetModel(target.kind);
      this.targets.set(target.id, { model, pad: this.seat(target) });
      this.scene.add(model);
    }
    this.terrain.use(
      look,
      flight?.ends,
      [...this.targets.values()].map((one) => one.pad),
    );
  }

  /**
   * Miesto na zemi, ktoré pilot vidí tam, kde je cieľ na hernom poli: zem je hlbšie, preto je ďalej od stredu.
   * Sedí presne vtedy, keď je loď pod cieľom; v tej chvíli na ňom záleží.
   */
  private seat(target: Target): Pad {
    const height = this.distance * 0.93;
    const deeper = (height + SIGHT) / height;
    const side = target.x * this.follow;
    const back = this.distance * 0.37 + (this.tall ? -3 : 0.6);
    const line = 4;
    return {
      x: side + (target.x - side) * deeper,
      z: back + (-line - back) * deeper - SCROLL * (target.at - line / GROUND),
    };
  }
  private placeTargets(flight: Flight | null, dt: number) {
    // Poklop dvakrát krátko blikne a potom je chvíľu tma.
    const beat = this.clock % 1.8;
    const lit = beat < 0.35 || (beat > 0.55 && beat < 0.9);
    HATCH_LIGHT.color.set('#b06bff').multiplyScalar(lit ? 1.8 : 0.12);
    for (const [id, one] of this.targets) {
      const at = this.terrain.place(one.pad);
      one.model.position.copy(at);
      one.model.visible = Math.abs(at.z) < 90;
      const aim = one.model.getObjectByName('aim');
      const gun = aim && flight?.ground.find((t) => t.id === id);
      if (flight && gun) aim.rotation.y = Math.atan2(flight.x - gun.x, gun.y - flight.y);
      if (one.ruin && Math.abs(at.z) < 40 && Math.random() < dt * 5)
        this.puff(at.x, at.z, 0.9, 1, at.y + 1);
    }
  }

  setShip(gear: Partial<Record<Slot, Item>>, twin: boolean, paint: Paint) {
    discard(this.ship);
    this.ship = playerShip(gear, paint);
    this.keepPaint(this.ship);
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
    for (const model of this.allies.values()) discard(model);
    this.allies.clear();
    for (const mesh of this.forge) mesh.visible = false;
    for (const { model } of this.dying) discard(model);
    this.dying = [];
    this.later = [];
    this.wound = 0;
    for (const mesh of this.pickups.values()) discard(mesh);
    this.pickups.clear();
    this.shots.count = this.cores.count = 0;
    for (const mesh of Object.values(this.bullets)) mesh.count = 0;
    for (const beam of this.beams) for (const mesh of beam) mesh.visible = false;
    for (const set of this.rays) for (const mesh of set) mesh.visible = false;
    for (const mesh of this.lane) mesh.visible = false;
    for (const { ring, fill } of this.circles) ring.visible = fill.visible = false;
    for (const bars of [...this.gates, ...this.fences]) for (const bar of bars) bar.visible = false;
  }

  /** `flight` je null v hangári; `dt` nula pri pauze. */
  frame(flight: Flight | null, dt: number, still: boolean, draw = true) {
    this.clock += dt;
    if (flight) for (const event of flight.events) this.react(event, flight);
    this.terrain.move(dt * (flight?.bubble ? PERK.timeBubbleSlow : 1), this.clock);
    this.moveDust(dt, flight?.wind ?? 0);
    this.zoom += ((flight ? 1 : 0) - this.zoom) * (1 - Math.exp(-dt * 3.2));
    this.placeShip(flight);
    if (flight) {
      this.placeTargets(flight, dt);
      this.placeEnemies(flight, dt);
      this.placeAllies(flight, dt);
      this.placeShots(flight);
      this.placeBullets(flight, dt);
      this.placePickups(flight);
      this.placeBeams(flight);
      this.placeLane(flight);
      this.placeRays(flight);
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
      ship.visible = !this.parked;
    }
    for (const name of ['flame0', 'flame1', 'flame2']) {
      const flame = ship.getObjectByName(name);
      if (flame) flame.scale.z = 0.8 + Math.random() * 0.5 + (flight ? 0.3 : 0);
    }
    this.repaint(ship, this.wound > 0.3 ? this.scorched : null);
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
      this.twin.visible = flight ? flight.state !== 'lost' : !this.parked;
    }
    this.shield.position.copy(ship.position);
    this.shield.rotation.y = this.clock;
    const strength = flight ? flight.shield / (flight.ship.shield || 1) : 0;
    (this.shield.material as THREE.MeshBasicMaterial).opacity = ship.visible
      ? strength * 0.1 +
        this.shieldFlash +
        // Po zásahu trupu je loď tiež chvíľu nezraniteľná, no štít nevydržal: nesmie svietiť.
        (flight && flight.safe > 0 && flight.time > 2 && !this.wound ? 0.45 : 0)
      : 0;
  }

  /** Spojenci a vagóny majú modrý náter, aby si ich nikto neplietol s nepriateľmi. */
  private placeAllies(flight: Flight, dt: number) {
    const seen = new Set(flight.allies.map((a) => a.id));
    for (const a of flight.allies) {
      let model = this.allies.get(a.id);
      if (!model) {
        model = enemyModel(a.kind);
        this.keepPaint(model);
        this.repaint(model, this.friendly);
        model.scale.setScalar(a.kind === 'wagon' ? 0.7 : 0.85);
        model.position.set(a.x, 0, -a.y);
        model.rotation.y = Math.PI;
        this.allies.set(a.id, model);
        this.scene.add(model);
        this.burst(a.x, -a.y, 12, '#6fe0ff', 0.7);
      }
      const [dx, dz] = [a.x - model.position.x, -a.y - model.position.z];
      if (a.kind === 'wagon' && dt && Math.hypot(dx, dz) > dt) {
        const turn = Math.atan2(dx, dz) - model.rotation.y;
        model.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 9);
      }
      model.position.set(a.x, 0, -a.y);
    }
    for (const [id, model] of this.allies)
      if (!seen.has(id)) {
        discard(model);
        this.allies.delete(id);
      }
    const power = flight.forging ? 1 : 0;
    const length = FIELD.y + 6 - flight.y;
    this.forge.forEach((mesh, i) => {
      mesh.visible = power > 0;
      const flicker = 1 + Math.sin(this.clock * 50 + i) * 0.1;
      mesh.position.set(flight.x, i * 0.1, -flight.y - 1.5 - length / 2);
      mesh.scale.set(RELIC.smelter.width * (i ? 0.7 : 2) * flicker, 1, length);
    });
    if (flight.dash) this.burst(flight.x, -flight.y, 5, '#9fe8ff', 0.4);
  }

  private placeEnemies(flight: Flight, dt: number) {
    const seen = new Set<number>();
    for (const e of flight.enemies) {
      seen.add(e.id);
      let entry = this.enemies.get(e.id);
      if (!entry) {
        const model = enemyModel(e.kind, e.traits.length > 0);
        let halo: THREE.Mesh | null = null;
        if (e.traits.length) {
          halo = new THREE.Mesh(
            new THREE.RingGeometry(e.radius * 1.42, e.radius * 1.5, 6).rotateX(-Math.PI / 2),
            glowing({ color: '#ffb52e', side: THREE.DoubleSide }),
          );
          this.scene.add(halo);
        }
        this.keepPaint(model);
        const size = (e.radius / ENEMIES[e.kind].radius) * (e.traits.length ? 1.15 : 1);
        entry = {
          model,
          halo,
          size,
          parent: e.parent,
          boss: ENEMIES[e.kind].phases !== undefined,
          scars: [],
        };
        this.enemies.set(e.id, entry);
        this.scene.add(model);
      }
      const { model, halo, boss } = entry;
      const [dx, dz] = [e.x - model.position.x, -e.y - model.position.z];
      const lean = dt ? dx / dt : 0;
      model.position.set(e.x, 0, -e.y);
      if (e.kind === 'rock' || e.kind === 'mine') model.rotation.set(e.age * 0.7, e.age * 0.9, 0);
      else if (e.path === 'cross') model.rotation.set(0, (e.id % 2 ? -1 : 1) * 0.9, 0);
      else if (e.path === 'flank') model.rotation.set(0, e.ox < 0 ? 1.1 : -1.1, 0);
      else if (e.kind === 'warden') model.rotation.y = e.age * 0.8;
      else if (e.kind === 'plate')
        model.rotation.y = Math.atan2(Math.cos(e.spin), -Math.sin(e.spin));
      else if (e.kind === 'convoy' || e.kind === 'wagon' || e.kind === 'tanker') {
        // Vlak sa otáča tam, kam ide; pri pauze a v obrátke ostane, ako je.
        if (dt && Math.hypot(dx, dz) > dt) {
          const turn = Math.atan2(dx, dz) - model.rotation.y;
          model.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 7);
        }
      } else if (!e.parent && e.kind !== 'tower')
        model.rotation.z += (Math.max(-0.6, Math.min(0.6, -lean * 0.05)) - model.rotation.z) * 0.15;
      const spin = model.getObjectByName('spin');
      if (spin) spin.rotation.y = e.age * (e.kind === 'spinner' ? 3 : 0.8);
      const aim = model.getObjectByName('aim');
      if (aim) {
        const goal = Math.atan2(flight.x - e.x, e.y - flight.y) - model.rotation.y;
        const turn = Math.atan2(Math.sin(goal - aim.rotation.y), Math.cos(goal - aim.rotation.y));
        aim.rotation.y += turn * Math.min(1, dt * 6);
      }
      if (!e.hidden) this.wear(entry, e.hp / e.max, e.radius, dt);
      // Boss pod stálou paľbou by blikal celý a stratil by tvar, preto sa len chveje.
      if (boss && e.flash > 0) model.position.y = Math.sin(this.clock * 90) * 0.14;
      // Na telefóne vidno aj miesto, kde stroje vznikajú, preto dorastú.
      if (e.age < 0.4) model.scale.setScalar(entry.size * Math.min(1, e.age * 2.5 + 0.01));
      else model.scale.setScalar(entry.size);
      this.repaint(model, e.flash > 0 && !e.guarded && !boss ? this.white : null);
      pose(model, e, this.clock);
      if (e.kind === 'borer' && e.hidden) this.crack(e, dt);
      halo?.position.set(e.x, 0.1, -e.y);
      if (halo) halo.rotation.y = e.age * 1.5;
    }
    for (const [id, entry] of this.enemies)
      if (!seen.has(id)) {
        const { model, halo } = entry;
        const owner = seen.has(entry.parent) ? this.enemies.get(entry.parent) : undefined;
        const boss = flight.enemies.find((e) => e.id === entry.parent);
        // Čo nie je k bossovi pevne prichytené, po sebe nič nenechá.
        if (owner && boss && !ENEMIES[boss.kind].move) {
          // Po zničenej časti ostane na bossovi pahýľ, z ktorého sa dymí.
          const stump = stumpModel();
          stump.position.copy(model.position).sub(owner.model.position).divideScalar(owner.size);
          owner.model.add(stump);
          owner.scars.push(stump.position);
        }
        if (entry.boss) this.dying.push({ model, left: COLLAPSE });
        else discard(model);
        if (halo) discard(halo);
        this.enemies.delete(id);
      }
  }
  /** Žeravá trhlina nad Hlbinárom, kým je pod zemou; tesne pred vynorením sa rozžiari. */
  private crack(e: Enemy, dt: number) {
    const near = e.mode === 1 ? 3 : 1;
    for (let i = 0; i < 2 * near; i++) {
      if (Math.random() > dt * 45) continue;
      const [x, z] = [e.x + (Math.random() - 0.5) * 2.4 * near, -e.y + (Math.random() - 0.5) * 2.4];
      this.burst(x, z, 2 * near, '#ff7a2c', 0.35);
      this.puff(x, z, 0.7);
    }
  }
  /** Laserové úsečky bossov: medzi Blížencami, vlákna Tkáča, smery Magnetu. */
  private placeRays(flight: Flight) {
    flight.rays.forEach((ray, i) => {
      let set = this.rays[i];
      if (!set) {
        set = [0, 1].map(() => new THREE.Mesh(new THREE.BoxGeometry(1, 0.2, 1), glowing()));
        this.rays.push(set);
        this.scene.add(...set);
      }
      const [dx, dz] = [ray.x2 - ray.x1, ray.y1 - ray.y2];
      rayLook(ray, this.clock).forEach(([color, width, power], n) => {
        const mesh = set[n]!;
        mesh.visible = true;
        mesh.position.set((ray.x1 + ray.x2) / 2, n * 0.1, -(ray.y1 + ray.y2) / 2);
        mesh.rotation.y = Math.atan2(dx, dz);
        mesh.scale.set(width, 1, Math.max(0.1, Math.hypot(dx, dz)));
        (mesh.material as THREE.MeshBasicMaterial).color.set(color).multiplyScalar(power);
      });
    });
    for (const set of this.rays.slice(flight.rays.length))
      for (const mesh of set) mesh.visible = false;
    // Šmuhy k Magnetu ukazujú, kam loď ťahá.
    if (flight.magnet && Math.random() < 0.5) {
      const [x, y] = [
        flight.magnet.x + (Math.random() - 0.5) * 24,
        flight.magnet.y - Math.random() * 20,
      ];
      this.live.push({
        x,
        y: 0,
        z: -y,
        vx: (flight.magnet.x - x) * 1.4,
        vy: 0,
        vz: (y - flight.magnet.y) * 1.4,
        age: 0,
        life: 0.5,
        size: 0.13,
        drag: 0,
        color: new THREE.Color('#8f86c8'),
      });
    }
  }
  private keepPaint(model: THREE.Object3D) {
    model.traverse((one) => {
      if (one instanceof THREE.Mesh) one.userData.paint = one.material;
    });
  }
  /** Prefarbí celý model; `null` mu vráti vlastné farby. */
  private repaint(model: THREE.Object3D, paint: THREE.Material | null) {
    if ((model.userData.painted ?? null) === paint) return;
    model.userData.painted = paint;
    model.traverse((one) => {
      if (one instanceof THREE.Mesh) one.material = paint ?? (one.userData.paint as THREE.Material);
    });
  }
  /** Poškodenie vidno: väčšie stroje sa pod 60 % zdravia dymia a pod 30 % aj iskria. */
  private wear(entry: Enemy3D, health: number, radius: number, dt: number) {
    if (radius < 1.4) return;
    const { x, z } = entry.model.position;
    for (const scar of entry.scars)
      if (Math.random() < dt * 5) this.puff(x + scar.x, z + scar.z, 0.7);
    if (health > 0.6) return;
    const reach = radius * (entry.boss ? 0.7 : 0.4);
    const spot = () => (Math.random() - 0.5) * 2 * reach;
    if (Math.random() < dt * (health < 0.3 ? 11 : 5) * (entry.boss ? 1.5 : 1))
      this.puff(x + spot(), z + spot(), 0.4 + radius * 0.16);
    if (health < 0.3 && Math.random() < dt * 7)
      this.burst(x + spot(), z + spot(), 3, '#ffb070', 0.3);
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
    const furious = flight.fury > 0;
    let n = 0;
    for (const s of flight.shots.slice(0, 590)) {
      const { color, size: usual } = SHOT[s.kind];
      const size = usual.map((one) => one * (furious ? 1.35 : 1)) as typeof usual;
      this.tint.set(color).multiplyScalar((s.source === 'front' ? 1.9 : 1.4) * (furious ? 1.4 : 1));
      const turn = s.kind === 'plasma' ? this.clock * 7 : Math.atan2(-s.vx, s.vy);
      this.put(this.shots, n++, s.x, 0, -s.y, ...size, turn, this.tint);
      if (s.kind === 'plasma' && n < 600) {
        // Žeravé jadro, bez neho je plazma len plochý štvorec.
        this.tint.set('#cfe0ff').multiplyScalar(2.2);
        this.put(this.shots, n++, s.x, 0.4, -s.y, 0.3, 0.3, 0.3, -turn, this.tint);
      }
    }
    this.flush(this.shots, n);
  }

  /** Plný farebný obal a biely stred: strely musia byť čitateľné aj vo výbuchu. */
  private placeBullets(flight: Flight, dt: number) {
    const count = { ball: 0, needle: 0, blade: 0, lump: 0, shell: 0, seed: 0, missile: 0 };
    let cores = 0;
    for (const b of flight.bullets.slice(0, BULLETS)) {
      const ahead = Math.atan2(-b.vx, b.vy);
      const left = b.fuse - b.age;
      let size = b.radius * (1.25 + Math.sin(this.clock * 18 + b.x) * 0.08);
      let height = 0;
      let turn = 0;
      let glow = 1.25;
      let core: [number, number, number] = [0.5, 0.5, 0.5];
      switch (b.kind) {
        case 'needle':
          turn = ahead;
          core = [0.35, 0.35, 1.7];
          break;
        case 'blade':
          turn = this.clock * 11 + b.x;
          break;
        case 'lump':
          turn = ahead;
          break;
        case 'shell': {
          // Letí oblúkom: v strede dráhy je najvyššie a najväčší. Pred výbuchom bliká.
          const arc = Math.sin((Math.PI * b.age) / b.fuse);
          height = arc * 3;
          size *= 1 + arc * 0.5;
          turn = b.age * 5;
          if (left < 0.5 && Math.sin(this.clock * 45) > 0) glow = 2.2;
          break;
        }
        case 'seed':
          // Napuchne tesne pred rozpadom.
          size *= 1 + Math.max(0, 0.4 - left) * 1.2;
          turn = this.clock * 3;
          core = [0.6, 0.6, 0.6];
          break;
        case 'missile': {
          turn = ahead;
          core = [0.3, 0.3, 0.9];
          const speed = Math.hypot(b.vx, b.vy);
          const [tx, tz] = [b.x - (b.vx / speed) * 0.8, -b.y + (b.vy / speed) * 0.8];
          if (Math.random() < dt * 40) this.burst(tx, tz, 1, '#ffb060', 0);
          if (Math.random() < dt * 12) this.puff(tx, tz, 0.3, 0.3);
          break;
        }
      }
      // Zastavená strela je bledofialová: visí, dá sa zostreliť a čaká.
      this.tint.set(b.held ? '#a58cff' : BULLET[b.kind].color).multiplyScalar(glow);
      this.put(
        this.bullets[b.kind],
        count[b.kind]++,
        b.x,
        height,
        -b.y,
        size,
        size,
        size,
        turn,
        this.tint,
      );
      this.tint.set('#ffe9d8');
      const [cx, cy, cz] = core;
      this.put(
        this.cores,
        cores++,
        b.x,
        height + size * (b.kind === 'shell' ? 0.3 : 1),
        -b.y,
        size * cx,
        size * cy,
        size * cz,
        turn,
        this.tint,
      );
    }
    for (const kind of Object.keys(count) as BulletKind[])
      this.flush(this.bullets[kind], count[kind]);
    this.flush(this.cores, cores);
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

  /** Dráha bossa, ktorý sa vrhá: červený pás sa napĺňa zhora a keď je plný, boss letí. */
  private placeLane(flight: Flight) {
    const e = flight.enemies.find((one) => one.dive > 0 && !one.dead);
    this.lane.forEach((mesh, i) => {
      mesh.visible = !!e;
      if (!e) return;
      const top = Math.min(e.y, FIELD.y);
      const length = Math.max(0.1, (top + FIELD.y + 4) * (i ? Math.min(1, e.dive / DIVE.warn) : 1));
      mesh.position.set(e.goal, -0.6 + i * 0.05, -top + length / 2);
      mesh.scale.set((e.radius + 0.7) * 2, 1, length);
    });
  }

  private placeBeams(flight: Flight) {
    flight.beams.forEach((beam, i) => {
      let set = this.beams[i];
      if (!set) {
        // Obal, svetlý stred a záblesk pri ústí.
        set = [
          new THREE.Mesh(new THREE.BoxGeometry(1, 0.2, 1), glowing()),
          new THREE.Mesh(new THREE.BoxGeometry(1, 0.2, 1), glowing()),
          new THREE.Mesh(new THREE.IcosahedronGeometry(1, 0), glowing()),
        ];
        this.beams.push(set);
        this.scene.add(...set);
      }
      const live = beam.age > BEAM.warn;
      const length = beam.y + FIELD.y + 6;
      const fade = live ? 1 - (beam.age - BEAM.warn) / BEAM.live : beam.age / BEAM.warn;
      const look: [string, number, number][] = live
        ? [
            ['#ff2e63', BEAM.width * (0.5 + fade * 0.6), 0.5 + fade * 1.3],
            ['#ffffff', BEAM.width * 0.4 * (0.3 + fade * 0.7), fade * 1.6],
          ]
        : [
            ['#ff2448', 0.24, 0.5 + fade * 0.8],
            ['#ffc4b8', 0.07, 0.5 + fade * 0.7],
          ];
      look.forEach(([color, width, power], n) => {
        const mesh = set[n]!;
        mesh.position.set(beam.x, n * 0.1, -beam.y + length / 2 + 1);
        mesh.scale.set(width, 1, length);
        (mesh.material as THREE.MeshBasicMaterial).color.set(color).multiplyScalar(power);
      });
      const muzzle = set[2]!;
      muzzle.position.set(beam.x, 0.2, -beam.y + 1.4);
      muzzle.rotation.y = this.clock * 9;
      muzzle.scale.setScalar(live ? BEAM.width * (0.35 + fade * 0.6) : 0.15 + fade * 0.3);
      (muzzle.material as THREE.MeshBasicMaterial).color
        .set('#ff9aa8')
        .multiplyScalar(live ? 0.6 + fade : 0.6);
      for (const mesh of set) mesh.visible = beam.age < BEAM.warn + BEAM.live;
    });
    for (const set of this.beams.slice(flight.beams.length))
      for (const mesh of set) mesh.visible = false;
  }

  private placeHazards(flight: Flight) {
    // Výbuchy zo zeme aj granáty varujú rovnakým kruhom.
    const circles = [
      ...flight.vents
        .filter((v) => !v.fired)
        .map((v) => ({
          x: v.x,
          y: v.y,
          radius: v.radius ?? VENT.radius,
          warned: v.age / VENT.warn,
        })),
      ...flight.bullets
        .filter((b) => b.kind === 'shell')
        .map((b) => ({ ...landing(b), radius: BLAST, warned: b.age / b.fuse })),
      ...flight.enemies
        .filter((e) => e.fuse < Infinity)
        .map((e) => ({
          x: e.x,
          y: e.y,
          radius: BLAST,
          warned: 1 - e.fuse / mineWarn(flight.difficulty),
        })),
    ];
    circles.forEach(({ x, y, radius, warned }, i) => {
      let pair = this.circles[i];
      if (!pair) {
        const flat = (g: THREE.BufferGeometry) =>
          new THREE.Mesh(g.rotateX(-Math.PI / 2), glowing({ side: THREE.DoubleSide }));
        pair = {
          ring: flat(new THREE.RingGeometry(0.93, 1, 10)),
          fill: flat(new THREE.CircleGeometry(1, 10)),
        };
        this.circles.push(pair);
        this.scene.add(pair.ring, pair.fill);
      }
      const { ring, fill } = pair;
      ring.visible = fill.visible = true;
      for (const mesh of [ring, fill]) mesh.position.set(x, -0.2, -y);
      ring.scale.setScalar(radius);
      // Výplň dorastie po okraj presne vo chvíli výbuchu.
      fill.scale.setScalar(Math.max(0.01, radius * Math.min(1, warned)));
      // Rovnaká reč ako nepriateľské strely: červená plocha a svetlý okraj.
      (ring.material as THREE.MeshBasicMaterial).color.set('#ffc4b8');
      (fill.material as THREE.MeshBasicMaterial).color
        .set('#ff2448')
        .multiplyScalar(0.2 + warned * 0.35);
    });
    for (const { ring, fill } of this.circles.slice(circles.length))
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
    this.placeFences(flight);
  }

  /** Laserový plot: dva zväzky s bielym stredom medzi stĺpikmi; po zničení elektrárne ostanú len stĺpiky. */
  private placeFences(flight: Flight) {
    flight.fences.forEach((fence, i) => {
      let set = this.fences[i];
      if (!set) {
        const ray = (width: number, color: string, power: number) =>
          new THREE.Mesh(
            new THREE.BoxGeometry(1, 0.2, width),
            glowing({ color: new THREE.Color(color).multiplyScalar(power) }),
          );
        const post = () => new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.7, 1.6, 6), M.steel);
        // Vľavo a vpravo od medzery: dva obaly, dve jadrá, stĺpik.
        set = [-1, 1].flatMap(() => [
          ray(0.3, '#ff2e63', 0.6),
          ray(0.3, '#ff2e63', 0.6),
          ray(0.09, '#ffd9e2', 0.75),
          ray(0.09, '#ffd9e2', 0.75),
          post(),
        ]);
        this.fences.push(set);
        this.scene.add(...set);
      }
      const seen = Math.abs(fence.y) < FIELD.y + 6;
      const reach = FIELD.x + 30;
      [-1, 1].forEach((side, n) => {
        const edge = fence.x + side * FENCE.half;
        const length = Math.abs(side * reach - edge);
        const parts = set.slice(n * 5, n * 5 + 5);
        parts.forEach((mesh, k) => {
          if (k === 4) {
            mesh.visible = seen;
            mesh.position.set(edge, 0, -fence.y);
            return;
          }
          mesh.visible = seen && fence.on;
          mesh.position.set(
            edge + (side * length) / 2,
            k < 2 ? 0 : 0.12,
            -fence.y + (k % 2 ? 0.45 : -0.45),
          );
          mesh.scale.set(length, 1, 0.8 + Math.sin(this.clock * 40 + k * 2) * 0.3);
        });
      });
    });
    for (const set of this.fences.slice(flight.fences.length))
      for (const mesh of set) mesh.visible = false;
  }

  // ------------------------------------------------------------------ efekty

  private react(event: FlightEvent, flight: Flight) {
    switch (event.type) {
      case 'boom':
        if (event.tone === 'boss') this.collapse(event.x, -event.y, event.size);
        else if (event.tone === 'ship') this.wreckShip(event.x, -event.y);
        else if (event.tone === 'plasma')
          this.burst(event.x, -event.y, Math.round(8 + event.size * 9), '#8f9bff', event.size);
        else {
          this.explode(event.x, -event.y, event.size);
          // Väčší stroj dohorí druhým výbuchom.
          if (event.size > 1.9)
            this.after(0.13, () =>
              this.explode(event.x + 0.7, -event.y + 0.5, event.size * 0.6, false),
            );
        }
        break;
      case 'hit':
        this.burst(
          event.x,
          -event.y,
          event.crit ? 6 : 2,
          event.crit ? '#ffe27a' : '#9fe8ff',
          event.crit ? 0.6 : 0.3,
        );
        break;
      case 'raze': {
        const one = this.targets.get(event.id);
        if (!one) break;
        const { x, y, z } = this.terrain.place(one.pad);
        discard(one.model);
        one.model = ruinModel();
        one.model.position.set(x, y, z);
        one.ruin = true;
        this.scene.add(one.model);
        const tank = event.kind === 'tank';
        const color = tank ? '#ff8a3c' : event.kind === 'depot' ? '#ffd27a' : '#9fc8ff';
        this.burst(x, z, tank ? 50 : 24, color, tank ? 2.2 : 1.2, y + 1);
        this.debris(x, z, tank ? 14 : 18, 2, METAL, 1.1, y + 1);
        for (let i = 0; i < 5; i++) this.puff(x, z, 1.3, 2.5, y + 1);
        this.flash(x, z, color, tank ? 700 : 260, y + 2);
        this.shake = Math.min(1.2, this.shake + (tank ? 0.3 : 0.12));
        if (tank) {
          this.fountain(x, z, '#ff8a3c');
          const t = flight.ground.find((one) => one.id === event.id)!;
          this.ripple(t.x, -t.y, TANK, '#8a94a8', true);
        }
        break;
      }
      case 'fury':
        this.ripple(flight.x, -flight.y, 5, '#b06bff');
        this.burst(flight.x, -flight.y, 26, '#b98cff', 1.4);
        break;
      case 'relic':
        this.ripple(
          flight.x,
          -flight.y,
          event.id === 'orloj' ? 24 : 5,
          '#6fe0ff',
          event.id === 'orloj',
        );
        this.flash(flight.x, -flight.y, '#8fdcff', 260);
        break;
      case 'charged':
        this.ripple(flight.x, -flight.y, 2.6, '#6fe0ff', true);
        break;
      case 'unplug':
        for (let x = -FIELD.x; x <= FIELD.x; x += 3)
          if (Math.abs(x - event.x) > FENCE.half) this.burst(x, -event.y, 5, '#ff6a8c', 0.5);
        break;
      case 'jam':
        this.ripple(flight.x, -flight.y, 26, '#58c4ff', true);
        for (const e of flight.enemies)
          if (!e.dead && !e.parent && e.id !== flight.boss)
            this.burst(e.x, -e.y, 8, '#8fd4ff', 0.4);
        break;
      case 'blast':
        // Oranžový kruh presne po okraj: sem výbuch dosiahol.
        this.explode(event.x, -event.y, 2.1, false);
        this.ripple(event.x, -event.y, BLAST, '#ff7a2c');
        this.burst(event.x, -event.y, 26, '#ffe0b8', 1.6);
        break;
      case 'split':
        this.burst(event.x, -event.y, 10, '#ff5a5a', 0.6);
        this.flash(event.x, -event.y, '#ff3a4a', 120);
        break;
      case 'vent': {
        const color = this.look.liquid;
        this.burst(event.x, -event.y, 45, color, 1.6);
        this.burst(event.x, -event.y, 14, '#ffd9b0', 1);
        this.fountain(event.x, -event.y, color);
        for (let i = 0; i < 6; i++)
          this.puff(event.x + (Math.random() - 0.5) * 3, -event.y + (Math.random() - 0.5) * 3, 1.1);
        this.ripple(event.x, -event.y, event.radius * 1.2, '#7d8494', true);
        this.flash(event.x, -event.y, color, 420);
        this.shake = Math.min(1.2, this.shake + 0.25);
        break;
      }
      case 'beat':
        this.ripple(event.x, -event.y, event.strong ? 7 : 3.5, '#8a94a8', true);
        break;
      case 'still':
        this.ripple(event.x, -event.y, 26, '#a58cff', true);
        this.flash(event.x, -event.y, '#a58cff', 500);
        break;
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
        this.shieldFlash = event.hull ? 0 : 0.7;
        if (event.hull) {
          this.wound = 0.45;
          this.burst(flight.x, -flight.y, 20, '#ff6a4a', 0.9);
          this.debris(flight.x, -flight.y, 4, 0.8, SHIP);
          this.flash(flight.x, -flight.y, '#ff3b30', 260);
        }
        this.shake = Math.min(1.2, this.shake + (event.hull ? 0.55 : 0.2));
        break;
      case 'shieldBreak':
        this.ripple(flight.x, -flight.y, 4, '#58a8ff');
        this.burst(flight.x, -flight.y, 26, '#58a8ff', 1.1);
        break;
      case 'level':
        // Nesmie prekryť strely pri lodi, preto len jeden tenký kruh vo farbe skúseností.
        this.ripple(flight.x, -flight.y, 5, '#a98bff', true);
        this.flash(flight.x, -flight.y, '#a98bff', 120);
        this.burst(flight.x, -flight.y, 15, '#a98bff', 1);
        break;
      case 'phase':
        this.shake = 0.9;
        break;
      case 'pickup':
        if (event.item) this.ripple(flight.x, -flight.y, 3.5, RARITY_COLOR[event.item.rarity]);
        else if (event.kind === 'credits') this.burst(flight.x, -flight.y, 3, '#ffd65a', 0.1);
        break;
    }
  }

  private after(left: number, run: () => void) {
    this.later.push({ left, run });
  }
  private explode(x: number, z: number, size: number, ring = true) {
    this.burst(x, z, Math.round(8 + size * 9), '#ff8a3c', size);
    this.debris(x, z, Math.round(3 + size * 3), size);
    // Kruh je sivý a tenký: červená a oranžová patria nebezpečenstvu.
    if (ring) this.ripple(x, z, size * 1.8, '#8a94a8', true);
    if (size > 1.3) for (let i = 0; i < size * 1.6; i++) this.puff(x, z, size * 0.45, 2.5);
    this.flash(x, z, '#ff8a3c', size * 130);
    this.shake = Math.min(1.2, this.shake + size * 0.09);
  }
  /** Boss sa rozpadáva po kusoch a až potom vybuchne celý. */
  private collapse(x: number, z: number, size: number) {
    for (let i = 0; i < 6; i++)
      this.after(i * 0.15, () => {
        const [dx, dz] = [(Math.random() - 0.5) * size, (Math.random() - 0.5) * size * 0.6];
        this.explode(x + dx, z + dz, 1.6 + Math.random() * 0.9, false);
      });
    this.after(COLLAPSE, () => {
      this.burst(x, z, 130, '#ffb45e', 3.4);
      this.burst(x, z, 40, '#ffffff', 2.2);
      this.debris(x, z, 60, 4, METAL, 1.9);
      for (let i = 0; i < 22; i++)
        this.puff(x + (Math.random() - 0.5) * size, z + (Math.random() - 0.5) * size * 0.6, 2, 4);
      this.ripple(x, z, size * 2.2, '#dfe6f2', true);
      this.flash(x, z, '#ffd9a8', 1400);
      this.shake = 1.2;
    });
  }
  private wreckShip(x: number, z: number) {
    this.flash(x, z, '#ffffff', 700);
    this.burst(x, z, 45, '#5fc8ff', 2.4);
    this.debris(x, z, 25, 2.2, SHIP, 1.3);
    this.ripple(x, z, 8, '#cfe6ff', true);
    this.shake = 1.2;
    for (const [left, dx, dz] of [
      [0.15, 0.9, 0.4],
      [0.35, -0.7, 1],
    ] as const)
      this.after(left, () => this.explode(x + dx, z + dz, 1.8, false));
    for (let i = 0; i < 12; i++)
      this.after(i * 0.11, () => this.puff(x + (Math.random() - 0.5) * 2, z + i * 0.3, 1.2));
  }
  /** Tmavý dym letí pod strelami, aby ich nezakryl. */
  private puff(x: number, z: number, size: number, spread = 1, y = -1.4) {
    if (this.smoke.length >= SMOKE) return;
    this.smoke.push({
      x,
      y: y - Math.random(),
      z,
      vx: (Math.random() - 0.5) * 2 * spread,
      vy: 0.3,
      vz: SCROLL * 0.6 + (Math.random() - 0.5) * 2 * spread,
      age: 0,
      life: 0.9 + Math.random() * 0.8,
      size: size * (0.7 + Math.random() * 0.6),
      spin: Math.random() * 2,
      drag: 0.6,
      color: new THREE.Color(Math.random() < 0.5 ? '#4a4d58' : '#33363f'),
    });
  }
  /** Stĺp iskier rovno hore. */
  private fountain(x: number, z: number, color: string) {
    for (let i = 0; i < 36 && this.live.length < SPARKS; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = Math.random() * 3;
      this.live.push({
        x,
        y: -8,
        z,
        vx: Math.cos(a) * v,
        vy: 16 + Math.random() * 18,
        vz: Math.sin(a) * v,
        age: 0,
        life: 0.4 + Math.random() * 0.5,
        size: 0.2 + Math.random() * 0.3,
        drag: 0.5,
        color: new THREE.Color(color).multiplyScalar(1.5 + Math.random()),
      });
    }
  }

  private burst(x: number, z: number, count: number, color: string, power: number, y = 0) {
    for (let i = 0; i < count && this.live.length < SPARKS; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = (3 + Math.random() * 11) * (0.5 + power * 0.45);
      this.live.push({
        x,
        y,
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
  private debris(
    x: number,
    z: number,
    count: number,
    size: number,
    colors = METAL,
    force = 1,
    y = 0,
  ) {
    for (let i = 0; i < count && this.wrecks.length < SHARDS; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = (2 + Math.random() * 7) * force;
      this.wrecks.push({
        x,
        y,
        z,
        vx: Math.cos(a) * v,
        vy: 2 + Math.random() * 5,
        vz: Math.sin(a) * v + SCROLL * 0.5,
        age: 0,
        life: 1.6,
        size: 0.16 + Math.random() * 0.16 * size,
        spin: Math.random() * 10,
        drag: 0.4,
        color: new THREE.Color(colors[i % colors.length]),
      });
    }
  }
  private ripple(x: number, z: number, radius: number, color: string, thin = false) {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(thin ? 1 - Math.min(0.08, 0.35 / radius) : 0.86, 1, 28).rotateX(
        -Math.PI / 2,
      ),
      glowing({ color, side: THREE.DoubleSide }),
    );
    mesh.position.set(x, 0.05, z);
    mesh.scale.setScalar(0.01);
    this.scene.add(mesh);
    this.ripples.push({ mesh, age: 0, life: 0.35 + radius * 0.012, radius });
  }
  private flash(x: number, z: number, color: string, power: number, y = 0.5) {
    const slot = this.flashes.reduce((a, b) => (b.left < a.left ? b : a));
    slot.left = 1;
    slot.light.color.set(color);
    slot.light.position.set(x, y, z);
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
    this.wound = Math.max(0, this.wound - dt);
    const ready = this.later.filter((one) => (one.left -= dt) <= 0);
    this.later = this.later.filter((one) => one.left > 0);
    for (const { run } of ready) run();
    this.dying = this.dying.filter((one) => {
      one.left -= dt;
      one.model.position.y = Math.sin(this.clock * 80) * 0.2 - (COLLAPSE - one.left);
      one.model.rotation.z += dt * 0.12;
      if (one.left > 0) return true;
      discard(one.model);
      return false;
    });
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
    this.smoke = this.smoke.filter(fly);
    this.smoke.forEach((p, i) => {
      const t = p.age / p.life;
      // Rýchlo narastie a pomaly sa stratí.
      const s = p.size * Math.min(1, t * 5) * (1 - t) * 1.4;
      this.put(this.smokes, i, p.x, p.y, p.z, s, s, s, p.age * p.spin, p.color);
    });
    this.flush(this.smokes, this.smoke.length);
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
