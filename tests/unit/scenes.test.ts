import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { MISSIONS } from '@/game/campaign';
import { Kit } from '@/world/kit';
import { LOOKS } from '@/world/scenes';

/** Dno krajiny je v hĺbke −11 a lieta sa vo výške 0. */
const top = (build: (k: Kit) => void) => {
  const k = new Kit();
  build(k);
  return new THREE.Box3().setFromObject(k.done()).max.y - 11;
};

describe('krajiny', () => {
  it('každá misia má aspoň dva veľké orientačné body', () => {
    for (const { id } of MISSIONS) expect(LOOKS[id]!.sights.length, id).toBeGreaterThan(1);
  });
  it('žiadna veľká stavba nezasahuje do výšky, v ktorej sa lieta', () => {
    for (const { id } of MISSIONS) {
      const { sights, trail } = LOOKS[id]!;
      for (const s of sights)
        expect(
          top((k) => s.build(k, s.x, s.y, 0)),
          `${id} ${s.at}`,
        ).toBeLessThan(-1.5);
      if (trail)
        expect(
          top((k) => trail(k, () => 1)),
          id,
        ).toBeLessThan(-1.5);
    }
  });
});
