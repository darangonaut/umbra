import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { ALL, TARGETS } from '@/game/campaign';
import { Kit } from '@/world/kit';
import { newFlight } from '@/game/flight';
import { loadout, newPilot } from '@/game/pilot';
import { LOOKS } from '@/world/scenes';
import { targetModel } from '@/world/targets';
import { PAD, SCROLL } from '@/world/terrain';

/** Dno krajiny je v hĺbke −11 a lieta sa vo výške 0. */
const top = (build: (k: Kit) => void) => {
  const k = new Kit();
  build(k);
  return new THREE.Box3().setFromObject(k.done()).max.y - 11;
};

describe('krajiny', () => {
  it('každá misia má aspoň dva veľké orientačné body', () => {
    for (const { id } of ALL) expect(LOOKS[id]!.sights.length, id).toBeGreaterThan(1);
  });
  it('žiadna veľká stavba nezasahuje do výšky, v ktorej sa lieta', () => {
    for (const { id } of ALL) {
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
  it('ciele na zemi nesiahajú do výšky letu a nestoja v orientačných bodoch', () => {
    for (const kind of TARGETS) {
      const box = new THREE.Box3().setFromObject(targetModel(kind));
      expect(box.max.y - 11 + PAD.y, kind).toBeLessThan(-1.5);
    }
    const clash: string[] = [];
    ALL.forEach((m, mission) => {
      for (const difficulty of [0, 1, 2, 3]) {
        const { ends, ground } = newFlight(loadout(newPilot(1)), difficulty, mission, 1);
        for (const t of ground)
          for (const s of LOOKS[m.id]!.sights) {
            // Približne ako `seat` vo World.ts.
            const [dx, dz] = [t.x * 1.2 - s.x, (t.at - s.at * ends) * SCROLL + 4];
            if (Math.hypot(dx, dz) < s.r + 3.5)
              clash.push(`${m.id}/${difficulty} ${t.kind} ${t.x}`);
          }
      }
    });
    expect(clash).toEqual([]);
  });
});
