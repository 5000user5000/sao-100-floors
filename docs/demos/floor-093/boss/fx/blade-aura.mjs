// 劍氣：沿著劍身燒的一層光，外面有花瓣或光屑繞著轉。她每一招出劍前都會纏上來，落劍那一刻最亮（層主 2026-12-25：其他技能的效果要再加強）。
// 花是被劍捲起來的真花，光是系統劍技的光效：都不是魔法，也不會離開劍身變成光束。
//
//   const aura = createAura({ root, cap, phone, flash });
//   aura.burn({ want, tone, motes, power, wide, over });。這一格要燒到幾成。每格都要叫，沒叫就慢慢熄掉
//     want 0～1；tone [亮處, 暗處]；motes 'petal' 花瓣、'light' 光屑；power 火有多亮；wide 多寬（公尺）；over 火舌超出劍尖幾倍劍長
//   aura.flame(name);。同一種火，另外要一條的時候用（終末墜落的拖尾），自己設 uA、uB
import * as THREE from 'three';
import { ease } from '../../core/math.mjs';

const V = () => new THREE.Vector3(),
  u = value => ({ value }),
  NOISE =
    'float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1., 1.)), f.x), f.y); }',
  ADD = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending };

export function createAura({ root, cap, phone, flash }) {
  const all = [],
    put = (g, m, name, order = 3) => {
      const o = new THREE.Mesh(g, m);
      Object.assign(o, { name, visible: false, frustumCulled: false, renderOrder: order });
      root.add(o);
      all.push(o);
      return o;
    };
  // 沿著 uA→uB 的一層火，永遠面向鏡頭
  const flameGeo = new THREE.PlaneGeometry(1, 1, 1, 18).translate(0, 0.5, 0),
    flame = name =>
      put(
        flameGeo,
        new THREE.ShaderMaterial({
          ...ADD,
          uniforms: {
            uA: u(V()), uB: u(V()), uT: u(0), uK: u(0), uW: u(0.3), uC: u(new THREE.Color()), uD: u(new THREE.Color()),
          },
          vertexShader: `uniform vec3 uA, uB; uniform float uW, uT; varying vec2 v; void main(){ v = vec2(position.x * 2., position.y); vec3 d = uB - uA, p = uA + d * position.y, s = normalize(cross(d, cameraPosition - p) + vec3(1e-5)); float fat = uW * (1. - .55 * position.y) * (1. + .16 * sin(position.y * 17. - uT * 21.)); gl_Position = projectionMatrix * viewMatrix * vec4(p + s * position.x * 2. * fat, 1.); }`,
          fragmentShader: `uniform float uT, uK; uniform vec3 uC, uD; varying vec2 v; ${NOISE} void main(){ float x = abs(v.x), f = n(vec2(v.x * 3.2, v.y * 5. - uT * 7.)) * .6 + n(vec2(v.x * 7., v.y * 12. - uT * 13.)) * .4, body = smoothstep(1., .1, x + (f - .45) * .9) * smoothstep(0., .08, v.y) * smoothstep(1.02, .72, v.y + (f - .5) * .3), core = exp(-x * x * 26.) * smoothstep(1., .8, v.y); gl_FragColor = vec4((mix(uD, uC, clamp(body * 1.2 - x * .5, 0., 1.)) * body * (.35 + f) + mix(uC, vec3(1.), .55) * core * .7) * uK, 1.); }`,
        }),
        name,
      ),
    fire = flame('art-flame');

  // 繞著劍身轉的花瓣或光屑
  const N = phone ? 26 : 52,
    sg = new THREE.InstancedBufferGeometry(),
    quad = new THREE.PlaneGeometry(1, 1);
  sg.index = quad.index;
  sg.setAttribute('position', quad.attributes.position);
  sg.setAttribute(
    'aR',
    new THREE.InstancedBufferAttribute(
      new Float32Array(N * 4).map(() => Math.random()),
      4,
    ),
  );
  sg.instanceCount = N;
  const spiral = put(
    sg,
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { uA: u(V()), uB: u(V()), uT: u(0), uK: u(0), uBlue: u(0), uC: u(new THREE.Color()), uD: u(new THREE.Color()) },
      vertexShader: `attribute vec4 aR; uniform vec3 uA, uB; uniform float uT, uK, uBlue; varying vec2 v; varying float vK, vR; void main(){ v = position.xy * 2.; vR = aR.w; vec3 d = uB - uA, e = normalize(d), s = normalize(cross(e, vec3(.31, .9, .27))), w = cross(e, s);
        float t = fract(aR.x + uT * (.55 + aR.y * .5)), a = aR.z * 6.283 + uT * (7. + aR.y * 5.) + t * 7., r = (.07 + .17 * aR.w) * (1. - .45 * t) * (.4 + .6 * uK); vec3 c = uA + d * t + (s * cos(a) + w * sin(a)) * r; vK = uK * smoothstep(0., .12, t) * smoothstep(1., .82, t);
        float z = aR.w * 40. + uT * (5. + aR.y * 6.), size = mix(.05, .085, aR.y) * mix(1., .45, uBlue); vec2 p = position.xy * vec2(.62, 1.) * size; p = vec2(p.x * cos(z) - p.y * sin(z), p.x * sin(z) + p.y * cos(z)); vec4 q = viewMatrix * vec4(c, 1.); q.xy += p; gl_Position = projectionMatrix * q; if (vK < .02) gl_Position = vec4(2., 2., 2., 1.); }`,
      fragmentShader: `uniform float uBlue; uniform vec3 uC, uD; varying vec2 v; varying float vK, vR; void main(){ if (uBlue > .5) { float d = length(v); gl_FragColor = vec4(mix(uC, vec3(1.), exp(-d * 5.)) * exp(-d * d * 3.) * (1. - smoothstep(.8, 1., d)) * vK * 1.6, 0.); return; } float x = abs(v.x) / max(.05, 1. - pow(abs(v.y), 1.6)); if (x > 1. || v.y > .84 + .12 * abs(v.x)) discard; gl_FragColor = vec4(mix(uD, uC, .5 + .5 * v.y) * (.75 + .4 * vR) * vK, vK * .95); }`,
    }),
    'art-spiral',
  );
  const hilt = V(),
    tip = V(),
    now = { want: 0, tone: ['#ffffff', '#8fa6c8'], motes: 'light', power: 0.5, wide: 0.2, over: 0 };
  let k = 0,
    clock = 0;
  return {
    flame,
    burn(o) {
      Object.assign(now, { power: 0.5, wide: 0.2, over: 0 }, o);
    },
    update(dt) {
      clock += dt;
      k += (now.want - k) * ease(now.want > k ? 9 : 5, dt);
      now.want = 0;
      fire.visible = spiral.visible = k > 0.02;
      if (!fire.visible) return;
      const s = cap.sword.group;
      s.updateWorldMatrix(true, false);
      hilt.set(0, 0.1, 0).applyMatrix4(s.matrixWorld);
      tip.set(0, cap.sword.tip * 1.06, 0).applyMatrix4(s.matrixWorld);
      for (const o of [fire, spiral]) {
        const m = o.material.uniforms;
        m.uA.value.copy(hilt);
        m.uB.value.copy(tip);
        m.uT.value = clock;
        m.uC.value.set(now.tone[0]);
        m.uD.value.set(now.tone[1]);
      }
      const f = fire.material.uniforms;
      f.uK.value = k * now.power * (flash.calm ? 0.55 : 1);
      f.uW.value = now.wide;
      if (now.over) f.uB.value.lerpVectors(hilt, tip, 1 + now.over);
      spiral.material.uniforms.uK.value = k;
      spiral.material.uniforms.uBlue.value = now.motes === 'light' ? 1 : 0;
    },
    clear() {
      k = now.want = 0;
      for (const o of all) o.visible = false;
    },
    dispose() {
      for (const o of all) {
        o.removeFromParent();
        o.material.dispose();
      }
      flameGeo.dispose();
      sg.dispose();
      quad.dispose();
    },
  };
}
