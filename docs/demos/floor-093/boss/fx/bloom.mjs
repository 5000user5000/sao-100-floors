// 炸開的一大蓬花：從一點往四面八方衝出來，很快被空氣拖慢，打著轉落下。櫻滅最後畫面破掉的那一刻用（層主 2026-12-25）。
//   bloom.burst({ x, y, z, size });。size 是飛多遠，1 是櫻滅那麼大；全部一個網格，位置在著色器裡算。小的只畫一部分
import * as THREE from 'three';

const u = value => ({ value }),
  LIFE = 2.6;

export function createBloom({ root, phone }) {
  const N = phone ? 240 : 460,
    quad = new THREE.PlaneGeometry(1, 1),
    shape = new THREE.InstancedBufferGeometry();
  shape.index = quad.index;
  shape.setAttribute('position', quad.attributes.position);
  shape.setAttribute(
    'aR',
    new THREE.InstancedBufferAttribute(
      new Float32Array(N * 4).map(() => Math.random()),
      4,
    ),
  );
  shape.instanceCount = N;
  const m = new THREE.Mesh(
    shape,
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uT: u(0), uFar: u(1), uA: u(new THREE.Color('#ffd9e5')), uB: u(new THREE.Color('#ff7fab')) },
      vertexShader: `attribute vec4 aR; uniform float uT, uFar; varying vec2 v; varying float vK, vS;
        void main(){ v = position.xy * 2.; vS = aR.w; float a = aR.x * 6.2832, h = mix(-.35, 1., aR.y), t = max(0., uT - aR.z * .05), go = 1. - exp(-t * 3.1), far = mix(1.5, 9.5, aR.w * aR.w) * uFar; vec3 d = normalize(vec3(cos(a), h, sin(a)));
          vec3 c = d * far * go; c.y += .5 * go - .42 * t * t * mix(.5, 1.2, aR.z); c.x += sin(t * 2.6 + aR.z * 20.) * .22 * go; c.z += cos(t * 2.1 + aR.x * 20.) * .22 * go; vec4 w = modelMatrix * vec4(c, 1.); w.y = max(.03, w.y); vec4 e = viewMatrix * w;
          float z = aR.z * 40. + t * mix(3., 11., aR.w), s = mix(.075, .15, aR.y), fold = .35 + .65 * abs(sin(t * 5. + aR.x * 30.)); vec2 p = position.xy * vec2(.62 * fold, 1.) * s; p = vec2(p.x * cos(z) - p.y * sin(z), p.x * sin(z) + p.y * cos(z)); e.xy += p; vK = smoothstep(0., .02, t) * smoothstep(${LIFE.toFixed(1)}, 1.5, t) * smoothstep(.35, 1.1, -e.z); gl_Position = projectionMatrix * e; if (vK < .01) gl_Position = vec4(2., 2., 2., 1.); }`,
      fragmentShader:
        'uniform vec3 uA, uB; varying vec2 v; varying float vK, vS; void main(){ float x = abs(v.x) / max(.05, 1. - pow(abs(v.y), 1.6)); if (x > 1. || v.y > .84 + .12 * abs(v.x)) discard; gl_FragColor = vec4(mix(uB, uA, .35 + .4 * v.y + .5 * vS) * 1.15, vK * .96); }',
    }),
  );
  Object.assign(m, { name: 'art-bloom', visible: false, frustumCulled: false, renderOrder: 5 });
  root.add(m);
  return {
    burst({ x, y = 1.3, z, size = 1 }) {
      shape.instanceCount = Math.round(N * Math.min(1, size));
      m.material.uniforms.uFar.value = size;
      m.position.set(x, y, z);
      m.material.uniforms.uT.value = 0;
      m.visible = true;
    },
    update(dt) {
      if (!m.visible) return;
      m.material.uniforms.uT.value += dt;
      m.visible = m.material.uniforms.uT.value < LIFE;
    },
    clear() {
      m.visible = false;
    },
    dispose() {
      m.removeFromParent();
      m.material.dispose();
      shape.dispose();
      quad.dispose();
    },
  };
}
