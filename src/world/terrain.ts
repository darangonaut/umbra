import * as THREE from 'three';
import type { WorldId } from '@/game/campaign';
import { Kit, M, discard } from './kit';

const WIDTH = 120;
const LENGTH = 40;
const COLS = 30;
const ROWS = 10;
const CHUNKS = 4;
const DEPTH = -11;
export const SCROLL = 7;

export interface Look {
  fog: string;
  sky: string;
  ground: string;
  moon: string;
  low: string;
  high: string;
  /** Svietiaca hladina v údoliach. */
  liquid: string;
  liquidPower: number;
  lamp: string;
  dust: string;
}
export const LOOKS: Record<WorldId, Look> = {
  ice: {
    fog: '#05080f',
    sky: '#8fa6c8',
    ground: '#141a26',
    moon: '#c4d6f5',
    low: '#161e2b',
    high: '#66748c',
    liquid: '#1583ad',
    liquidPower: 0.8,
    lamp: '#9fd0ff',
    dust: '#cfe6ff',
  },
  lava: {
    fog: '#0c0506',
    sky: '#8a6a86',
    ground: '#3a130c',
    moon: '#ffb795',
    low: '#1c1518',
    high: '#493839',
    liquid: '#d8380c',
    liquidPower: 0.62,
    lamp: '#ffb27a',
    dust: '#ff9a5a',
  },
  colony: {
    fog: '#050a0a',
    sky: '#6fa39c',
    ground: '#0c1f1b',
    moon: '#b5e6d4',
    low: '#131b19',
    high: '#3d4a49',
    liquid: '#22a066',
    liquidPower: 0.7,
    lamp: '#b8ffe0',
    dust: '#a5e8c8',
  },
};

/** Hladký šum z niekoľkých vĺn; stačí a nadväzuje medzi pásmi krajiny. */
const wave = (x: number, z: number) =>
  Math.sin(x * 0.11 + z * 0.07) * 0.5 +
  Math.sin(x * 0.23 - z * 0.17 + 1.7) * 0.3 +
  Math.sin(x * 0.05 + z * 0.31 + 4) * 0.3;
const hash = (x: number, z: number) => {
  const v = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

function height(world: WorldId, x: number, z: number): number {
  const rough = hash(Math.round(x), Math.round(z)) - 0.5;
  // Okraje sa dvíhajú, v strede ostáva voľné údolie.
  const valley = Math.min(1, Math.abs(x) / 42) ** 2;
  if (world === 'colony') {
    const step = Math.round((wave(x, z) + rough * 0.4) * 2) / 2;
    return step * 2.2 + valley * 7 + rough * 0.4;
  }
  const sharp = world === 'lava' ? 3.6 : 3;
  return wave(x, z) * sharp + rough * 1.9 + valley * 9;
}

interface Chunk {
  index: number;
  ground: THREE.Mesh;
  props: THREE.Group;
}

export class Terrain {
  readonly group = new THREE.Group();
  private readonly chunks: Chunk[] = [];
  private readonly liquid: THREE.Mesh;
  private readonly rock = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  private readonly glow = new THREE.MeshBasicMaterial({ vertexColors: true });
  private distance = 0;
  private world: WorldId = 'ice';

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
      at.setXYZ(i, x + (hash(x, z) - 0.5) * 2.6, 0, z + (hash(z, x) - 0.5) * 2.6);
    }
    this.liquid = new THREE.Mesh(sea, this.glow);
    this.liquid.position.set(0, DEPTH - 1.5, -LENGTH);
    this.group.add(this.liquid);
  }

  use(world: WorldId) {
    this.world = world;
    // Každý let začne nad iným miestom.
    this.distance = Math.random() * 5000;
    for (const chunk of this.chunks) chunk.index = -1;
    this.move(0, 0);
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
    this.liquid.position.z = -LENGTH + (this.distance % ((LENGTH * CHUNKS) / 50));
    this.shimmer(time);
  }

  private shimmer(time: number) {
    const look = LOOKS[this.world];
    const base = new THREE.Color(look.liquid).multiplyScalar(look.liquidPower);
    const geometry = this.liquid.geometry;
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
    const look = LOOKS[this.world];
    const low = new THREE.Color(look.low);
    const high = new THREE.Color(look.high);
    const mix = new THREE.Color();
    for (let i = 0; i < at.count; i += 3) {
      let sum = 0;
      for (let v = i; v < i + 3; v++) {
        const zone = Math.round(home.getZ(v)) - index * LENGTH;
        // Vrcholy vnútri mriežky sú trochu posunuté, aby nebolo vidno štvorce.
        const jitter = (hash(home.getX(v), zone) - 0.5) * 2.4;
        const y = height(this.world, home.getX(v), zone);
        at.setXYZ(
          v,
          home.getX(v) + (this.world === 'colony' ? jitter * 0.4 : jitter),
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
    const { world } = this;
    const count = world === 'colony' ? 22 : 18;
    for (let i = 0; i < count; i++) {
      const roll = hash(i + 0.5, index * 7 + 3);
      const x = (hash(i * 3 + 1, index) - 0.5) * 90;
      const z = (hash(i * 5 + 2, index) - 0.5) * LENGTH;
      const y = height(world, x, z - index * LENGTH);
      // V hladine nič nestojí a nič nesmie prečnievať do výšky, v ktorej sa lieta.
      if (y < -0.9 || DEPTH + y + 6.5 > -1.5) continue;
      const size = 0.7 + hash(i, index * 3) * 0.6;
      if (world === 'ice') {
        if (roll < 0.7) {
          for (let c = 0; c < 3; c++) {
            const spike = k.add(
              new THREE.ConeGeometry(0.5 * size, (2.4 + c) * size, 5),
              c === 1 ? M.blue : M.hull,
              x + (c - 1) * 0.8 * size,
              y + size,
              z + (c % 2) * 0.7,
            );
            spike.rotation.set((roll - 0.35) * 0.9, c, (c - 1) * -0.4);
          }
        } else if (roll < 0.85) mast(k, x, y, z);
        else dome(k, x, y, z, size);
      } else if (world === 'lava') {
        if (roll < 0.75) {
          k.tube(M.rock, 0.9 * size, 3.4 * size, x, y + size, z, 5, 0.25 * size).rotation.set(
            (roll - 0.4) * 0.6,
            roll * 9,
            0.15,
          );
          if (roll < 0.2) k.gem(M.coal, 0.35, x, y + 2.8 * size, z);
        } else {
          k.tube(M.dark, 1.3, 3, x, y + 1, z, 8, 0.9);
          k.tube(M.coal, 0.6, 0.1, x, y + 2.55, z, 8);
          k.beam(M.steel, 0.2, [x, y + 0.6, z], [x + 4, y, z + 1]);
        }
      } else if (roll < 0.6) block(k, x, y, z, size, i + index * 31);
      else if (roll < 0.75) dome(k, x, y, z, size * 1.2);
      else if (roll < 0.9) mast(k, x, y, z);
      else k.tube(M.steel, 1.2 * size, 1.8 * size, x, y + 0.7, z, 9);
    }
    return k.done();
  }
}

function mast(k: Kit, x: number, y: number, z: number) {
  for (const [a, b] of [
    [-0.5, -0.4],
    [0.5, -0.4],
    [0, 0.6],
  ] as const)
    k.beam(M.steel, 0.07, [x + a, y - 0.5, z + b], [x, y + 5, z]);
  k.gem(M.eye, 0.16, x, y + 5.1, z);
}
function dome(k: Kit, x: number, y: number, z: number, size: number) {
  k.add(
    new THREE.SphereGeometry(1.6 * size, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2),
    M.navy,
    x,
    y - 0.1,
    z,
  );
  k.box(M.window, 0.5, 0.35, 0.1, x, y + 0.5, z + 1.56 * size);
}
function block(k: Kit, x: number, y: number, z: number, size: number, seed: number) {
  const tall = 2 + hash(seed, 1) * 4.5;
  const wide = 1.8 * size;
  k.box(hash(seed, 2) < 0.5 ? M.navy : M.dark, wide, tall, wide, x, y + tall / 2 - 0.6, z);
  k.box(M.steel, wide * 0.5, 0.4, wide * 0.5, x, y + tall - 0.5, z);
  // Väčšina kolónie je mŕtva, svieti len pár okien.
  for (let f = 0; f < 3; f++)
    if (hash(seed, f + 5) < 0.45)
      k.box(
        M.window,
        0.35,
        0.25,
        0.08,
        x + (f - 1) * wide * 0.28,
        y + tall * (0.35 + f * 0.17),
        z + wide / 2 + 0.03,
      );
}
