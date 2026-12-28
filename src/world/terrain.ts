import * as THREE from 'three';
import { Kit, discard } from './kit';
import { LOOKS, boulders, type Look, type Shape } from './scenes';

const WIDTH = 120;
const LENGTH = 40;
const COLS = 30;
const ROWS = 10;
const CHUNKS = 4;
const DEPTH = -11;
export const SCROLL = 7;

/** Hladký šum z niekoľkých vĺn; stačí a nadväzuje medzi pásmi krajiny. */
const wave = (x: number, z: number) =>
  Math.sin(x * 0.11 + z * 0.07) * 0.5 +
  Math.sin(x * 0.23 - z * 0.17 + 1.7) * 0.3 +
  Math.sin(x * 0.05 + z * 0.31 + 4) * 0.3;
const hash = (x: number, z: number) => {
  const v = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** `stage` je, akú časť misie má loď nad týmto miestom za sebou (0 až 1). */
function land(shape: Shape, x: number, z: number, stage: number): number {
  const rough = hash(Math.round(x), Math.round(z)) - 0.5;
  // Okraje sa dvíhajú, v strede ostáva voľné údolie.
  const valley = Math.min(1, Math.abs(x) / 46) ** 2;
  switch (shape) {
    case 'hills':
      return wave(x, z) * 3 + rough * 1.9 + valley * 8;
    case 'canyon': {
      // Kľukatá rieka s vysokými brehmi.
      const river = Math.abs(x - Math.sin(z * 0.045) * 13 - Math.sin(z * 0.11 + 1) * 4);
      return Math.min(4.5, river * 0.42 - 3.4) + rough * 1.5 + wave(z, x) * 0.8 + valley * 2.5;
    }
    case 'plates': {
      // Popraskané kryhy v niekoľkých výškach, medzi nimi trhliny. Ku koncu ich pretína vylámaný kanál.
      const [px, pz] = [(x + wave(x, z) * 6) / 17, (z + wave(z, x) * 6) / 17];
      const [cx, cz] = [Math.floor(px), Math.floor(pz)];
      const edge = Math.min(px - cx, pz - cz) * 17;
      const channel = Math.abs(x - Math.sin(z * 0.05) * 9) - Math.max(0, stage - 0.45) * 15;
      if (edge < 2.6 + stage * 1.4 || channel < 0) return -3.2 + rough * 0.5;
      return Math.floor(hash(cx, cz) * 5) - 0.9 + rough * 0.25 + valley * 3;
    }
    case 'crust': {
      // Vychladnutá platňa; úzke praskliny sa ku koncu zlejú do jednej rieky.
      const width = 1.7 + stage * stage * 3.4;
      const spread = 1 - stage * 0.75;
      const cracks = [-24, -5, 19].map((at, i) =>
        Math.abs(x - at * spread - Math.sin(z * (0.05 + i * 0.013) + i * 2) * (5 + i)),
      );
      const near = Math.min(...cracks);
      if (near < width) return -3.4;
      return Math.min(2.2, (near - width) * 0.5 - 0.9) + rough * 1.1 + wave(x, z) + valley * 5;
    }
    case 'islands':
      return Math.max(-3.4, wave(x * 1.6, z * 1.6) * 5 - 1.2) + rough * 1.3 + valley * 5;
    case 'terraces':
      return Math.round((wave(x, z) + rough * 0.4) * 2) * 1.1 + valley * 6 + rough * 0.4;
    case 'streets': {
      // Rovné nábrežia okolo kanála, aby mali domy kde stáť.
      const canal = Math.abs(x - Math.sin(z * 0.03) * 16);
      return canal < 5 ? -3 : 0.6 + hash(Math.floor(x / 9), Math.floor(z / 9)) * 1.6 + rough * 0.3;
    }
    case 'trench': {
      // Hlboká trhlina s kolmými stenami; dno sa zvoľna vlní.
      const wall = Math.abs(x - Math.sin(z * 0.035) * 6) - 25 - rough * 3;
      return Math.min(7.5, Math.max(0, wall) * 2.2) + wave(x, z) * 1.6 - 0.9 + rough * 1.2;
    }
    case 'hive':
      return (
        Math.abs(Math.sin(x * 0.19 + Math.sin(z * 0.09) * 2) * Math.cos(z * 0.16)) * 7 -
        2.6 +
        rough * 0.7 +
        valley * 4
      );
  }
}

/** Rovná plocha pod cieľom na zemi; `z` je vzdialenosť od začiatku misie, dopredu záporná. */
export interface Pad {
  x: number;
  z: number;
}
/** Výška rovnej plochy nad dnom krajiny a jej polomer. */
export const PAD = { y: 1.2, r: 4 } as const;

interface Chunk {
  index: number;
  ground: THREE.Mesh;
  props: THREE.Group;
}

export class Terrain {
  readonly group = new THREE.Group();
  private readonly chunks: Chunk[] = [];
  /** Dve rovnaké hladiny za sebou; keď jedna prejde dozadu, ide znova dopredu. */
  readonly liquid: THREE.Mesh[];
  private readonly rock = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  private readonly glow = new THREE.MeshBasicMaterial({ vertexColors: true });
  private distance = 0;
  /** Kde sa misia začala a aká je dlhá v jednotkách krajiny. */
  private start = 0;
  private span = 1;
  private look: Look = LOOKS['ice-1']!;
  private pads: Pad[] = [];

  constructor() {
    for (let i = 0; i < CHUNKS; i++) {
      const plane = new THREE.PlaneGeometry(WIDTH, LENGTH, COLS, ROWS)
        .rotateX(-Math.PI / 2)
        .toNonIndexed();
      plane.setAttribute(
        'color',
        new THREE.BufferAttribute(new Float32Array(plane.getAttribute('position').count * 3), 3),
      );
      plane.setAttribute('home', plane.getAttribute('position').clone());
      const ground = new THREE.Mesh(plane, this.rock);
      ground.receiveShadow = true;
      ground.frustumCulled = false;
      this.chunks.push({ index: -1, ground, props: new THREE.Group() });
      this.group.add(ground);
    }
    const sea = new THREE.PlaneGeometry(WIDTH, LENGTH * CHUNKS, 40, 50)
      .rotateX(-Math.PI / 2)
      .toNonIndexed();
    sea.setAttribute(
      'color',
      new THREE.BufferAttribute(new Float32Array(sea.getAttribute('position').count * 3), 3),
    );
    const at = sea.getAttribute('position');
    for (let i = 0; i < at.count; i++) {
      const x = at.getX(i);
      const z = at.getZ(i);
      // Predný a zadný okraj majú rovnaký posun, aby na seba hladiny nadviazali.
      const own = Math.round(z * 10) === LENGTH * CHUNKS * 5 ? -z : z;
      at.setXYZ(i, x + (hash(x, own) - 0.5) * 2.6, 0, z + (hash(own, x) - 0.5) * 2.6);
    }
    this.liquid = [new THREE.Mesh(sea, this.glow), new THREE.Mesh(sea, this.glow)];
    this.group.add(...this.liquid);
  }

  /** `length` je dĺžka misie v sekundách; v hangári sa ukáže jej druhá polovica. */
  use(look: Look, length?: number, pads: Pad[] = []) {
    this.look = look;
    this.pads = pads;
    for (const mesh of this.liquid) mesh.position.y = DEPTH - 1.5 + look.level;
    // Každý let začne nad iným miestom.
    this.distance = Math.random() * 5000;
    this.span = (length ?? 90) * SCROLL;
    this.start = this.distance - (length ? 0 : this.span * 0.45);
    for (const chunk of this.chunks) chunk.index = -1;
    this.move(0, 0);
  }

  /** Kde je práve plocha v súradniciach scény. */
  place(pad: Pad) {
    return new THREE.Vector3(pad.x, DEPTH + PAD.y, pad.z - this.start + this.distance);
  }
  /** Poloha pozdĺž trate; `z` je v súradniciach celej krajiny. */
  private stage(z: number) {
    return Math.min(1, Math.max(0, (-z - this.start) / this.span));
  }
  private height(x: number, z: number) {
    let y = land(this.look.shape, x, z, this.stage(z));
    // Pod veľkými stavbami je rovina.
    for (const sight of this.look.sights) {
      const far = Math.hypot(x - sight.x, z + this.start + sight.at * this.span) / sight.r;
      if (far < 1.5) y += (sight.y - y) * Math.min(1, (1.5 - far) * 2);
    }
    for (const pad of this.pads) {
      const far = Math.hypot(x - pad.x, z + this.start - pad.z) / PAD.r;
      if (far < 1.5) y += (PAD.y - y) * Math.min(1, (1.5 - far) * 2);
    }
    return y;
  }

  move(dt: number, time: number) {
    this.distance += SCROLL * dt;
    const first = Math.floor(this.distance / LENGTH) - 1;
    for (let i = first; i < first + CHUNKS; i++) {
      const chunk = this.chunks[((i % CHUNKS) + CHUNKS) % CHUNKS]!;
      if (chunk.index !== i) this.shape(chunk, i);
      const z = this.distance - i * LENGTH;
      chunk.ground.position.set(0, DEPTH, z);
      chunk.props.position.set(0, DEPTH, z);
    }
    const whole = LENGTH * CHUNKS;
    this.liquid.forEach((mesh, i) => {
      mesh.position.z = (this.distance % whole) - LENGTH - i * whole;
    });
    this.shimmer(time);
  }

  private shimmer(time: number) {
    const { look } = this;
    const base = new THREE.Color(look.liquid).multiplyScalar(look.liquidPower);
    const { geometry } = this.liquid[0]!;
    const at = geometry.getAttribute('position');
    const color = geometry.getAttribute('color') as THREE.BufferAttribute;
    for (let i = 0; i < at.count; i += 3) {
      // Každý trojuholník pulzuje vlastným tempom, preto hladina nemá pravidelný vzor.
      const own = hash(i, 7);
      const light = 0.42 + 0.3 * own + 0.28 * Math.sin(time * (0.5 + own) + own * 40);
      for (let v = 0; v < 3; v++)
        color.setXYZ(i + v, base.r * light, base.g * light, base.b * light);
    }
    color.needsUpdate = true;
  }

  private shape(chunk: Chunk, index: number) {
    chunk.index = index;
    const geometry = chunk.ground.geometry;
    const home = geometry.getAttribute('home');
    const at = geometry.getAttribute('position') as THREE.BufferAttribute;
    const color = geometry.getAttribute('color') as THREE.BufferAttribute;
    const { look } = this;
    const low = new THREE.Color(look.low);
    const high = new THREE.Color(look.high);
    const mix = new THREE.Color();
    for (let i = 0; i < at.count; i += 3) {
      let sum = 0;
      for (let v = i; v < i + 3; v++) {
        const zone = Math.round(home.getZ(v)) - index * LENGTH;
        // Vrcholy vnútri mriežky sú trochu posunuté, aby nebolo vidno štvorce.
        const jitter = (hash(home.getX(v), zone) - 0.5) * 2.4;
        const y = this.height(home.getX(v), zone);
        at.setXYZ(
          v,
          home.getX(v) +
            (look.shape === 'terraces' || look.shape === 'streets' ? jitter * 0.4 : jitter),
          y,
          home.getZ(v),
        );
        sum += y;
      }
      const tone = Math.min(1, Math.max(0, sum / 3 / 10 + 0.25 + (hash(i, index) - 0.5) * 0.22));
      mix.copy(low).lerp(high, tone);
      for (let v = i; v < i + 3; v++) color.setXYZ(v, mix.r, mix.g, mix.b);
    }
    at.needsUpdate = true;
    color.needsUpdate = true;
    geometry.computeVertexNormals();
    discard(chunk.props);
    chunk.props = this.props(index);
    this.group.add(chunk.props);
  }

  private props(index: number): THREE.Group {
    const k = new Kit();
    const { look } = this;
    for (let i = 0; i < look.crowd; i++) {
      const x = (hash(i * 3 + 1, index) - 0.5) * 100;
      const z = (hash(i * 5 + 2, index) - 0.5) * LENGTH;
      const world = z - index * LENGTH;
      const y = this.height(x, world);
      // V hladine nič nestojí.
      if (y < look.level - 0.9) continue;
      const taken =
        look.sights.some(
          (one) => Math.hypot(x - one.x, world + this.start + one.at * this.span) < one.r * 1.15,
        ) ||
        this.pads.some((pad) => Math.hypot(x - pad.x, world + this.start - pad.z) < PAD.r * 1.3);
      if (taken) continue;
      const size = 0.7 + hash(i, index * 3) * 0.6;
      const [roll, a, b] = [0.5, 0.7, 0.9].map((n) => hash(i + n, index * 7 + 3)) as [
        number,
        number,
        number,
      ];
      const place = { x, y, z, size, roll, a, b, stage: this.stage(world) };
      // Do výšky, v ktorej sa lieta, nesmie nič prečnievať: na kopcoch ležia len nízke kamene.
      if (DEPTH + y + 6.5 <= -1.5) look.prop(k, place);
      else if (DEPTH + y + 1.8 <= -1.5) boulders(k, place, look.rubble);
    }
    for (const sight of look.sights) {
      const z = index * LENGTH - this.start - sight.at * this.span;
      if (z >= -LENGTH / 2 && z < LENGTH / 2) sight.build(k, sight.x, sight.y, z);
    }
    look.trail?.(k, (z) => this.stage(z - index * LENGTH));
    return k.done();
  }
}
