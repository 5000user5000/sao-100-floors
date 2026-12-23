// js/world/kit.js
// Shared primitive helpers injected into every zone builder.
// Pattern mirrors floor-041: each zone receives a kit object rather than
// importing THREE directly, keeping zone files decoupled from the THREE
// namespace and easy to replace with img2threejs-generated factories.

import * as THREE from 'three';

export const _dummy = new THREE.Object3D();

/** LCG seeded RNG — deterministic scatter, same seed = same layout. */
export function seededRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s ^ (s >>> 15), 1 | s) + 0x6d2b79f5) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Finalise an InstancedMesh after placement.
 * TECH_STACK §4, §12 item 5: computeBoundingSphere + matrixAutoUpdate = false.
 */
export function finaliseInstanced(im) {
  im.computeBoundingSphere();
  im.matrixAutoUpdate = false;
  return im;
}
