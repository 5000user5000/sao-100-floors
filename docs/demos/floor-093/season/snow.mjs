// 廣場上空的細雪：跟著鏡頭走的一個盒子，出了邊界就從另一邊回來。一次畫完，位置全在著色器裡算
import * as THREE from 'three';
import { hash } from '../core/math.mjs';

export function createSnow({ count, sharp = 1 }) {
  const g = new THREE.BufferGeometry(),
    p = new Float32Array(count * 3),
    s = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    p.set([hash(i, 1), hash(i, 2), hash(i, 3)], i * 3);
    s[i] = hash(i, 4);
  }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('aS', new THREE.BufferAttribute(s, 1));
  const u = {
      uT: { value: 0 }, uEye: { value: new THREE.Vector3() }, uSize: { value: 1 }, uGlow: { value: new THREE.Vector3() },
    },
    m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: u,
      vertexShader: `attribute float aS; uniform float uT, uSize; uniform vec3 uEye; varying float vA; void main(){ vec3 box = vec3(30., 17., 30.);
        vec3 q = position * box + vec3(sin(uT * (.5 + aS) + aS * 40.) * .5 + uT * .35, -uT * (.7 + aS * .7), cos(uT * (.4 + aS * .8) + aS * 70.) * .5);
        vec3 base = uEye + vec3(0., 3.5, 0.), w = mod(q - base + box * .5, box) - box * .5 + base; vec3 e = abs(w - base) / (box * .5); float d = distance(w, cameraPosition);
        vA = smoothstep(1., .8, max(e.x, max(e.y, e.z))) * smoothstep(.7, 2.2, d) * step(.03, w.y); vec4 v = viewMatrix * vec4(w, 1.); gl_Position = projectionMatrix * v; gl_PointSize = clamp(uSize * mix(.026, .062, aS * aS) / -v.z, 1., 9. * ${Math.max(1, sharp).toFixed(2)}); }`,
      fragmentShader: `uniform vec3 uGlow; varying float vA; void main(){ float r = length(gl_PointCoord - .5) * 2.; if (r > 1.) discard; gl_FragColor = vec4(vec3(.74, .82, .98) + uGlow, vA * (1. - r * r) * .8); }`,
    }),
    o = new THREE.Points(g, m);
  o.name = 'xmas-snowfall';
  o.frustumCulled = false;
  o.renderOrder = 5;
  return {
    mesh: o,
    update(clock, p, camera, renderer, glow) {
      u.uT.value = clock;
      u.uEye.value.set(p.x, 0, p.z);
      // 半徑一公尺在畫面上是幾點：點的大小照距離縮放
      u.uSize.value = (renderer.domElement.height / 2) * camera.projectionMatrix.elements[5] * 2;
      u.uGlow.value.copy(glow);
    },
  };
}
