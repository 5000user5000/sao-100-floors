// 四隻燕子，由路肩穿過人前，先後拉高、分開滑翔。整群只借草地一筆繪製。
import * as THREE from 'three';
import { Bird } from '../../beasts/bird.js';
import { mergePainted, painted } from '../../lib/merge-painted.js';
import { Flush } from './flush.js';

export function swallows({ scene, quietSlope, sound, fauna, fight, hud }) {
  const flush = new Flush({ quietSlope, roam: fauna.roam });
  const birds = Array.from({ length: 4 }, (_, i) => {
    const bird = new Bird('swallow', { size: 1.45 + .08 * i, seed: i / 4 });
    // 十二公尺外頭和胸只剩兩三個像素，留分叉的尾、兩翅和深色的背。
    bird.trunk.geometry = painted(new THREE.IcosahedronGeometry(.05).scale(.84, .78, 2.2), '#27314a');
    return bird;
  });
  const parts = [];
  for (const bird of birds) bird.mesh.traverse(node => { if (node.isMesh) parts.push(node); });
  const geometry = mergePainted(parts.map(part => part.geometry));
  const mesh = new THREE.Mesh(geometry, birds[0].trunk.material);
  mesh.name = 'grass-swallows';
  mesh.frustumCulled = mesh.visible = false;
  scene.add(mesh);
  const { position, normal } = geometry.attributes;
  position.setUsage(THREE.DynamicDrawUsage);
  normal.setUsage(THREE.DynamicDrawUsage);
  const v = new THREE.Vector3();
  const n = new THREE.Matrix3();
  let origin = null, time;
  return (dt, player, runs, busy, jumped) => {
    mesh.visible = false;
    if (jumped) origin = null;
    const start = flush.step(dt, player, runs, jumped || busy || hud.messageSeconds > 0 || hud.placeSeconds > 0 ||
      fight.move || fight.slide || player.isDrinking, fight.foes);
    if (start) {
      origin = start;
      time = 0;
      sound.at('wingbeats', start);
    }
    if (!origin) return null;
    time += dt;
    if (time >= 3.1) {
      origin = null;
      return null;
    }
    const { x, y, dx, dy, side, height } = origin;
    birds.forEach((bird, i) => {
      const t = Math.max(0, time - i * .078);
      const forward = t * (4.2 + .65 * i);
      const across = side * (.38 * (i - 1) - (2.4 + .7 * i) * t + (i % 2 ? -.55 : 1.15) * t * t);
      const up = .12 + (3.4 + .42 * (i % 3)) * t - .49 * t * t;
      bird.mesh.position.set(x + dx * forward - dy * across, height + up, -y - dy * forward - dx * across);
      bird.mesh.rotation.y = Math.atan2(dy, dx) + Math.PI / 2 + Math.atan2(side * (-(2.4 + .7 * i) + (i % 2 ? -1.1 : 2.3) * t), 4.2 + .65 * i);
      bird.mesh.scale.setScalar((1.45 + .08 * i) * Math.max(0, Math.min(1, t * 15, (2.82 - t) * 2.6)));
      const glide = Math.min(1, Math.max(0, t * 2 - 2.1 - i * .18));
      bird.update(dt, { beat: 6 + i * .32, reach: .98 - .91 * glide, pitch: .62 - .2 * t, roll: (i % 2 ? -.24 : .38) * side, fan: .8 - .6 * glide });
      bird.mesh.updateMatrixWorld();
    });
    let at = 0;
    for (const part of parts) {
      const src = part.geometry.attributes;
      n.getNormalMatrix(part.matrixWorld);
      for (let i = 0; i < src.position.count; i++, at++) {
        v.fromBufferAttribute(src.position, i).applyMatrix4(part.matrixWorld);
        position.setXYZ(at, v.x, v.y, v.z);
        v.fromBufferAttribute(src.normal, i).applyNormalMatrix(n);
        normal.setXYZ(at, v.x, v.y, v.z);
      }
    }
    position.needsUpdate = normal.needsUpdate = true;
    return mesh;
  };
}
