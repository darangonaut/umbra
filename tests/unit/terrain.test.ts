import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { SCROLL, Terrain } from '@/world/terrain';

/** Vrcholy hladiny v okolí lode, zaokrúhlené, s farbou trojuholníka bez pulzovania. */
function sea(terrain: Terrain, shift: number) {
  terrain.group.updateMatrixWorld(true);
  const found = new Set<string>();
  const at = new THREE.Vector3();
  for (const mesh of terrain.liquid) {
    const points = mesh.geometry.getAttribute('position');
    for (let i = 0; i < points.count; i += 3) {
      at.fromBufferAttribute(points, i).applyMatrix4(mesh.matrixWorld);
      const z = at.z - shift;
      if (Math.abs(z) < 25) found.add(`${i} ${at.x.toFixed(1)} ${z.toFixed(1)}`);
    }
  }
  return found;
}

describe('hladina', () => {
  it('plynie súvisle so zemou a nikde neskočí späť', () => {
    const terrain = new Terrain();
    terrain.move(0, 0);
    const step = 0.1;
    // Vyše jednej dĺžky celej hladiny, aby sa prešiel aj jej prechod na začiatok.
    for (let i = 0; i < 260; i++) {
      const before = sea(terrain, 0);
      terrain.move(step, 0);
      const after = sea(terrain, SCROLL * step);
      const kept = [...before].filter((one) => after.has(one)).length;
      expect(kept / before.size, `krok ${i}`).toBeGreaterThan(0.8);
    }
  });
});
