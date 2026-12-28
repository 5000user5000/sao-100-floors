// 下一步要找的人，頭上有一個金色的驚嘆號
import * as THREE from 'three';
import { sin, smooth } from '../core/math.mjs';

export function createMark({ parent, calm }) {
  const c = document.createElement('canvas'),
    g = c.getContext('2d');
  c.width = 64;
  c.height = 128;
  for (const [blur, color] of [[14, 'rgba(255, 190, 90, .9)'], [0, '#ffe2a0']]) {
    g.shadowBlur = blur;
    g.shadowColor = color;
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(22, 18);
    g.quadraticCurveTo(32, 10, 42, 18);
    g.lineTo(35.5, 78);
    g.quadraticCurveTo(32, 82, 28.5, 78);
    g.closePath();
    g.moveTo(32, 90);
    g.lineTo(41, 101);
    g.lineTo(32, 112);
    g.lineTo(23, 101);
    g.closePath();
    g.fill();
  }
  const map = new THREE.CanvasTexture(c),
    material = new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, opacity: 0 });
  map.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(material);
  s.name = 'quest-mark';
  s.scale.set(0.24, 0.48, 1);
  parent.add(s);
  let k = 0;
  return {
    // at：人站的地方；y：地面多高；far：玩家離他幾公尺
    update(dt, clock, on, at, y, far) {
      k += ((on ? 1 : 0) - k) * Math.min(1, dt * 6);
      s.visible = k > 0.02;
      if (!s.visible) return;
      material.opacity = k * (1 - smooth((far - 38) / 14));
      s.position.set(at.x, y + 2.02 + (calm() ? 0 : 0.035 * sin(clock * 2.1)), at.z);
    },
    dispose() {
      map.dispose();
      material.dispose();
      s.removeFromParent();
    },
  };
}
