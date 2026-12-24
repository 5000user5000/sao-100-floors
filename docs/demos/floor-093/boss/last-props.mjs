// 最後一擊用的東西：樹幹的裂口、伸出來的花枝、留在裂口前的那把劍。
import * as THREE from 'three';
import { FINALE } from './rules/config.mjs';
import { PI, sin, cos } from '../core/math.mjs';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  TRUNK = FINALE.trunk;

export function createLastProps({ add, cap }) {
  /* ---------- 樹幹的裂口、回來找她的主根 ---------- */
  const crack = add(
    new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 4.2),
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide,
        uniforms: { uP: { value: 0 }, uT: { value: 0 }, uEnd: { value: 0 } },
        vertexShader:
          'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: `uniform float uP, uT, uEnd; varying vec2 vU; float h(float x){ return fract(sin(x * 91.7) * 4375.5); } float n(float x){ float i = floor(x), f = fract(x); return mix(h(i), h(i + 1.), f * f * (3. - 2. * f)); }
    void main(){ float y = vU.y, x = (vU.x - .5) * 2.6 + (n(y * 7.) - .5) * .55 + (n(y * 23.) - .5) * .16, w = .34 * uP * pow(max(0., sin(3.1416 * y)), .7) * (.7 + .5 * n(y * 11. + 3.)), d = abs(x) - w, core = smoothstep(.02, -.1, d), rim = smoothstep(.1, 0., abs(d)), beat = .75 + .25 * sin(uT * 5.);
      float vein = .45 + .55 * n(y * 31. + x * 9. - uT * .8); vec3 c = mix(vec3(.12, .62, .5), vec3(.62, .95, .78), core * vein) * (core * .85 * beat * vein + rim * .7 + exp(-max(d, 0.) * 5.) * .2 * beat) + uEnd * vec3(1., .85, .7) * exp(-max(d, 0.) * 2.); gl_FragColor = vec4(c, clamp(core + rim + exp(-max(d, 0.) * 5.) * .4 + uEnd, 0., 1.) * smoothstep(0., .1, uP)); }`,
      }),
    ),
  );
  crack.position.set(TRUNK.x, 2.05, TRUNK.z - 0.25);
  crack.name = 'trunk-crack';
  crack.renderOrder = 3;
  // 五條絞在一起的根，從裂口一路伸到她的背甲
  const K = FINALE.kneel,
    spine = new THREE.CatmullRomCurve3([
      V(TRUNK.x - 0.3, 0.5, TRUNK.z - 0.4),
      V(TRUNK.x + 0.7, 1.5, TRUNK.z + 0.9),
      V(K.x + 0.5, 1.75, K.z - 2.1),
      V(K.x + 0.1, 1.3, K.z - 0.85),
      V(K.x, 1.0, K.z - 0.16),
    ]),
    woodMap = (() => {
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 128;
      const q = c.getContext('2d');
      q.fillStyle = '#6b564b';
      q.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 150; i++) {
        const v = (40 + Math.random() * 80) | 0;
        q.strokeStyle = `rgba(${v + 14},${v},${v - 6},.5)`;
        q.lineWidth = 1 + Math.random() * 2.5;
        const y = Math.random() * 128,
          x = Math.random() * 128;
        q.beginPath();
        q.moveTo(x, y);
        q.quadraticCurveTo(x + 25, y + Math.random() * 8 - 4, x + 55, y);
        q.stroke();
      }
      const m = new THREE.CanvasTexture(c);
      m.wrapS = m.wrapT = THREE.RepeatWrapping;
      m.repeat.set(7, 1);
      m.colorSpace = THREE.SRGBColorSpace;
      return m;
    })();
  const boughMat = new THREE.MeshStandardMaterial({
      map: woodMap, bumpMap: woodMap, bumpScale: 3, roughness: 0.9, emissive: '#2f8f80', emissiveMap: woodMap,
      emissiveIntensity: 0.5,
    }),
    bough = add(new THREE.Group()),
    strands = Array.from({ length: 5 }, (_, n) => {
      const pts = Array.from({ length: 16 }, (_, i) => {
          const v = i / 15,
            a = (n / 5) * PI * 2 + v * 7,
            d = n ? (0.13 + 0.05 * sin(v * 9 + n)) * (1 - v * 0.55) : 0;
          return spine.getPoint(v).add(V(cos(a) * d, sin(a) * d, sin(a + 1) * d * 0.5));
        }),
        m = new THREE.Mesh(
          new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 70, n ? 0.06 + 0.012 * (n % 3) : 0.1, 7),
          boughMat,
        );
      m.frustumCulled = false;
      bough.add(m);
      return m;
    });
  bough.name = 'returning-root';
  const boughN = strands[0].geometry.index.count;
  const relic = add(cap.second.group.clone());
  relic.name = 'relic-sword';
  relic.traverse(o => {
    o.visible = true;
    if (o.isMesh) o.material = o.material.clone();
  });
  // 破曉色：光從劍格沿著劍身亮到劍尖（uRise 0～1），中線最亮，劍身仍是黑的。這把劍原本的發光貼圖是全黑的，調 emissive 看不到
  const dawn = { uRise: { value: 0 }, uDawn: { value: new THREE.Color('#ff9a5c') } };
  relic.traverse(o => {
    if (!o.isMesh || !o.material.emissiveMap) return;
    o.material.emissiveMap = null;
    o.material.emissive.set('#000000');
    o.material.onBeforeCompile = s => {
      Object.assign(s.uniforms, dawn);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uRise; uniform vec3 uDawn;')
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          float along = vMapUv.y, mid = abs(vMapUv.x * 2. - 1.), lit = smoothstep(along - .02, along + .16, uRise * 1.2);
          totalEmissiveRadiance += lit * (uDawn * (.05 + .75 * exp(-mid * mid * 11.)) + vec3(1., .86, .7) * exp(-mid * mid * 70.) * .8);`,
        );
    };
    o.material.customProgramCacheKey = () => 'relic-dawn';
  });
  const halo = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: dawn,
    vertexShader:
      'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader:
      'uniform float uRise; uniform vec3 uDawn; varying vec2 vUv; void main(){ float x = abs(vUv.x * 2. - 1.), y = vUv.y, on = smoothstep(y - .02, y + .16, uRise * 1.2); gl_FragColor = vec4(uDawn * .2 * exp(-x * x * 7.) * smoothstep(0., .1, y) * smoothstep(1., .8, y) * on, 1.); }',
  });
  for (const r of [0, PI / 2]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 1.24), halo);
    m.position.y = 0.68;
    m.rotation.y = r;
    m.renderOrder = 1;
    relic.add(m);
  }
  return { bough, strands, boughN, crack, relic, dawn };
}
