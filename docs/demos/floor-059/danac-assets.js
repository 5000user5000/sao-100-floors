// Files of floor 001 that Danac's pages borrow, and the player's figure.
import * as THREE from 'three';
import { loadSmartGlb } from '../floor-001/glb-rig-loader.js';

export const PBR_BASE = '../floor-001/textures/pbr/';
const MODEL_BASE = '../floor-001/models/';

// Redirect shared town-assets.js & glb-rig-loader.js relative fetches cleanly to ../floor-001/
THREE.DefaultLoadingManager.setURLModifier((url) => {
  if (url.startsWith('./textures/pbr/')) return url.replace('./textures/pbr/', PBR_BASE);
  if (url.startsWith('./models/')) return url.replace('./models/', MODEL_BASE);
  return url;
});
const _origFetch = window.fetch.bind(window);
window.fetch = (input, init) => {
  if (typeof input === 'string' && input.startsWith('./models/')) {
    return _origFetch(input.replace('./models/', MODEL_BASE), init);
  }
  return _origFetch(input, init);
};

export function loadPbrSet(texLoader, name, repeatX = 1, repeatY = 1) {
  const mk = (file, srgb = false) => {
    const t = texLoader.load(`${PBR_BASE}${file}`);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeatX, repeatY);
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  return {
    map: mk(`${name}_diff.webp`, true),
    normalMap: mk(`${name}_nor.webp`, false),
    roughnessMap: mk(`${name}_rough.webp`, false)
  };
}

/** The swordsman with the sword on the back, or null if the model cannot be loaded. */
export async function loadPlayer() {
  const pRes = await loadSmartGlb('player_swordsman.glb', { targetHeight: 1.74, role: 'player' });
  if (!pRes) return null;
  const wRes = await loadSmartGlb('weapon_straight_sword.glb', { targetHeight: 1.18, role: 'weapon_sword' });
  if (wRes) {
    const scabbardGroup = new THREE.Group();
    const leatherMat = new THREE.MeshStandardMaterial({ color: 0x16181f, roughness: 0.56, metalness: 0.22 });
    const silverTrim = new THREE.MeshStandardMaterial({ color: 0xc8d0dc, roughness: 0.24, metalness: 0.88 });
    const sheath = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.022, 0.94, 10), leatherMat);
    sheath.scale.set(1.25, 1.0, 0.52);
    sheath.position.set(0, 0.72, 0);
    const locket = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.034, 0.075, 10), silverTrim);
    locket.scale.set(1.28, 1.0, 0.56);
    locket.position.set(0, 0.27, 0);
    const chape = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.11, 10), silverTrim);
    chape.scale.set(1.22, 1.0, 0.52);
    chape.position.set(0, 1.23, 0);
    scabbardGroup.add(wRes.group, sheath, locket, chape);
    scabbardGroup.position.set(-0.20, 0.34, -0.055);
    scabbardGroup.rotation.set(0.06, 0.08, -2.62);
    (pRes.backSocket || pRes.group).add(scabbardGroup);
    const sword = wRes.group, home = [sword.position.clone(), sword.quaternion.clone()], grip = new THREE.Group();
    grip.position.set(0.01, -0.02, 0.02); grip.rotation.set(Math.PI * 0.44, 0, 0.1);
    pRes.rightHandBone?.add(grip);
    pRes.grip = grip; // the blade runs from (0, 0.08, 0) to (0, 1.05, 0) in it
    pRes.draw = (out) => { // sword in the hand, or in the scabbard on the back
      if (!pRes.rightHandBone) return;
      if (out) { grip.add(sword); sword.position.set(0, -0.14, 0); sword.quaternion.identity(); } else { scabbardGroup.add(sword); sword.position.copy(home[0]); sword.quaternion.copy(home[1]); }
    };
  }
  return pRes;
}
