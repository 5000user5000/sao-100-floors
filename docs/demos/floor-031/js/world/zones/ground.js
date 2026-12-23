// zones/ground.js
// Island base terrain: cobblestone plaza, outer dirt ring, forest floor.
// Reference: floor-031.webp (top-down map layout).
import * as THREE from 'three';

export function buildGround(root, mats, geos, blockout) {
  // Main cobblestone town plaza (inner city ring)
  const plazaGeo = new THREE.CircleGeometry(85, 64);
  plazaGeo.rotateX(-Math.PI / 2);
  geos.push(plazaGeo);
  const plaza = new THREE.Mesh(plazaGeo, mats.cobble);
  plaza.position.y = -1.38;
  plaza.receiveShadow = true;
  root.add(plaza);

  // Dirt / grass outer ring beyond city walls
  const outerGeo = new THREE.RingGeometry(85, 160, 64);
  outerGeo.rotateX(-Math.PI / 2);
  geos.push(outerGeo);
  const outer = new THREE.Mesh(outerGeo, mats.dirt);
  outer.position.y = -1.42;
  outer.receiveShadow = true;
  root.add(outer);

  // Forest ground east (east half)
  const forestGeo = new THREE.CircleGeometry(90, 32, 0, Math.PI);
  forestGeo.rotateX(-Math.PI / 2);
  geos.push(forestGeo);
  const forestFloor = new THREE.Mesh(forestGeo, mats.forestGround);
  forestFloor.position.set(100, -1.45, -20);
  forestFloor.receiveShadow = true;
  root.add(forestFloor);
}
