/** Stav náhody je súčasť stavu hry, aby sa let dal zopakovať. */
export interface Rng {
  seed: number;
}

export function next(rng: Rng): number {
  rng.seed = (rng.seed + 0x6d2b79f5) | 0;
  let t = Math.imul(rng.seed ^ (rng.seed >>> 15), 1 | rng.seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export const between = (rng: Rng, from: number, to: number) => from + next(rng) * (to - from);

export function pick<T>(rng: Rng, list: readonly T[]): T {
  return list[Math.floor(next(rng) * list.length)]!;
}

export function weighted<T>(rng: Rng, list: readonly (readonly [T, number])[]): T {
  let roll = next(rng) * list.reduce((sum, [, weight]) => sum + weight, 0);
  for (const [value, weight] of list) {
    roll -= weight;
    if (roll < 0) return value;
  }
  return list[list.length - 1]![0];
}
