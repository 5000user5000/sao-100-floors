// ai_assisted: true · human_reviewed: false
// The breaking wave Crassus throws with both claws (WAVE WALL): a curling sheet of water, its foam and its spray.
// Only the look lives here; where the wave is and whom it hits stays in game.js.
// The curl with a bright foam crest follows the "tide" effect of LumenForge (MIT); no code or image of it is used.

/** Half the width of the crest in metres. The blow reaches 3.4 m from the middle, so the water is drawn as wide. */
export const WAVE_HALF_WIDTH = 3.4;
const TIP = 6; // the lip's place in the outlines below

// Side view as [ahead, up] in metres: up the back, over the lip, back under it and down the hollow front
const SWELL = [[-2.8, 0], [-1.8, 0.4], [-1.0, 1.05], [-0.4, 1.7], [0, 2.02], [0.3, 2.05], [0.45, 1.85], [0.36, 1.55], [0.28, 1.15], [0.35, 0.65], [0.9, 0.2], [2.0, 0]];
const BREAKER = [[-2.8, 0], [-1.8, 0.55], [-0.95, 1.55], [-0.2, 2.35], [0.65, 2.6], [1.4, 2.2], [1.72, 1.45], [1.25, 1.95], [0.55, 1.95], [0.05, 1.05], [0.6, 0.25], [2.0, 0]];

/** A point of a smooth line through `pts`, `k` from 0 to 1. */
export function along(pts, k) {
  const f = Math.min(0.99999, Math.max(0, k)) * (pts.length - 1), i = Math.floor(f), t = f - i;
  const p = (n) => pts[Math.min(pts.length - 1, Math.max(0, n))];
  return [0, 1].map((c) => {
    const a = p(i - 1)[c], b = p(i)[c], d = p(i + 1)[c], e = p(i + 2)[c];
    return b + 0.5 * t * (d - a + t * (2 * a - 5 * b + 4 * d - e + t * (3 * (b - d) + e - a)));
  });
}

/** How high the wave stands (0..1) `age` seconds after the blow with `life` seconds left. It hurts at once, so it is never low at first. */
export function waveRise(age, life) {
  const s = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  return (0.45 + 0.55 * s(0, 0.3, age)) * (0.15 + 0.85 * s(0, 0.5, life));
}

const NOISE = `
  float hash(vec2 p){ vec3 k = fract(p.xyx * vec3(.1031, .1030, .0973)); k += dot(k, k.yzx + 33.33); return fract((k.x + k.y) * k.z); }
  float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
  float fbm(vec2 p){ return noise(p) * .55 + noise(p * 2.1 + 7.) * .3 + noise(p * 4.3 + 3.) * .15; }`;
// The crest across the width: u is -1..1. Shared by the sheet and the spray, so the drops leave the lip itself.
const CREST = `
  uniform float uTime, uAge, uRise, uSeed;
  float crest(float u){ return (1. - pow(abs(u), 3.4)) * (.94 + .035 * sin(u * 5.3 + uSeed + uTime * 2.3) + .025 * sin(u * 13. - uTime * 4.)) * uRise; }
  float curl(float u){ return smoothstep(.05, .75, uAge - abs(u) * .22 + .1 * sin(u * 5. + uSeed)) * (.92 + .08 * sin(uTime * 5. + u * 4.)); }
  float bow(float u){ return -.75 * u * u; }`;
const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

export function createBossWaves(T, scene, { quality = 'balanced' } = {}) {
  const fast = quality === 'fast';
  const sheetGeo = sheet(T, fast ? 24 : 44, fast ? 30 : 48);
  const foamGeo = new T.PlaneGeometry(8.6, 8).rotateX(-Math.PI / 2);
  const sprayGeo = spray(T, fast ? 200 : 560);
  const pool = [];

  function make() {
    const u = { uTime: { value: 0 }, uAge: { value: 0 }, uRise: { value: 0 }, uFade: { value: 1 }, uSeed: { value: pool.length * 2.4 }, uView: { value: 720 } };
    const mat = (vertexShader, fragmentShader, more) => new T.ShaderMaterial({ uniforms: u, vertexShader, fragmentShader, transparent: true, ...more });
    const water = new T.Mesh(sheetGeo, mat(`
      attribute vec3 breaker; attribute vec2 nSwell, nBreaker; ${CREST}
      varying vec2 vUv; varying vec3 vN, vP; varying float vUp;
      void main(){
        float u = position.x, h = crest(u), c = curl(u);
        vec2 side = mix(position.zy, breaker.zy, c), n = normalize(mix(nSwell, nBreaker, c));
        float near = smoothstep(.2, 0., abs(uv.y - ${(TIP / (SWELL.length - 1)).toFixed(4)}));         // the lip is torn, not cut
        side += near * vec2(-.16, .12) * (sin(u * 19. + uTime * 5.) + sin(u * 43. - uTime * 8.) * .7) * c;
        vec3 p = vec3(u * ${WAVE_HALF_WIDTH.toFixed(2)}, side.y * h - .08, side.x * mix(.7, 1., h) + bow(u));
        vN = normalMatrix * vec3(u * abs(u) * .55, n.y, n.x);
        vec4 m = modelViewMatrix * vec4(p, 1.); vP = m.xyz; vUv = uv; vUp = side.y / 2.6;
        gl_Position = projectionMatrix * m;
      }`, `
      uniform float uTime, uFade, uSeed; varying vec2 vUv; varying vec3 vN, vP; varying float vUp; ${NOISE}
      void main(){
        float x = vUv.x * 6.8 + uSeed, tip = ${(TIP / (SWELL.length - 1)).toFixed(4)}, run = vUv.y * 9.;
        float n1 = fbm(vec2(x * 2.6, run * .8 - uTime * 3.4)), n2 = fbm(vec2(x * 1.1 + 9., run * 1.6 - uTime * 2.));
        vec3 N = normalize(vN + vec3(n1 - .5, n2 - .5, 0.) * .9), V = normalize(-vP);
        if (dot(N, V) < 0.) N = -N;
        vec3 L = normalize((viewMatrix * vec4(.35, .85, .3, 0.)).xyz);
        float lip = smoothstep(.17, .0, abs(vUv.y - tip)), thin = smoothstep(.25, 1., vUp);
        vec3 col = mix(vec3(.006, .062, .1), vec3(.03, .3, .37), thin) * (.55 + .6 * max(0., dot(N, L)));
        col += vec3(.05, .4, .42) * thin * lip * .55;                                   // light through the thin lip
        col += vec3(.3, .5, .58) * pow(1. - max(0., dot(N, V)), 4.) * .5;
        col += vec3(.9, 1., 1.) * pow(max(0., dot(reflect(-L, N), V)), 42.) * .55;
        float streak = smoothstep(.56, .74, fbm(vec2(x * 4.2, run * .45 - uTime * 2.6))) * (.35 + .4 * thin);
        float lace = fbm(vec2(x * 5.5, run * 2.6 - uTime * 4.2));
        float froth = smoothstep(.5, .68, n1 * .45 + lace * .4 + lip * .3);
        float foot = smoothstep(.2, .0, vUp) * smoothstep(.38, .62, n2 + .12);
        float foam = clamp(max(froth, max(streak, foot * .85)), 0., 1.);
        col = mix(col, vec3(.5, .66, .7) * (.3 + .55 * lace + .5 * max(0., dot(N, L))), foam * .92);
        float torn = mix(1., smoothstep(.3, .46, lace + (1. - lip) * .5), smoothstep(.55, 1., lip));
        float edge = smoothstep(0., .07, vUv.x) * smoothstep(1., .93, vUv.x);
        gl_FragColor = vec4(col * .8, mix(.9, .97, foam) * edge * torn * uFade); ${OUT}
      }`, { side: T.DoubleSide }));
    const foam = new T.Mesh(foamGeo, mat(`
      varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, `
      uniform float uTime, uFade, uRise, uSeed; varying vec2 vUv; ${NOISE}
      void main(){
        float a = abs(vUv.x - .5) * 2., back = vUv.y;                                    // 0 ahead of the wave, 1 behind it
        float n = fbm(vec2(vUv.x * 11. + uSeed, back * 9. - uTime * 4.5));
        float band = smoothstep(.1, .24, 1. - back) * smoothstep(1., .72, 1. - back) * smoothstep(1., .55, a);
        gl_FragColor = vec4(vec3(.55, .72, .77), smoothstep(.45, .7, n * band + band * .16) * .75 * uFade * uRise); ${OUT}
      }`, { depthWrite: false }));
    foam.position.set(0, 0.16, -1.4);
    const drops = new T.Points(sprayGeo, mat(`
      attribute vec4 seed; uniform float uView; varying float vA; ${CREST}
      void main(){
        float u = position.x, span = .45 + .4 * seed.x, t = fract(uTime / span + seed.y) * span, h = crest(u), c = curl(u);
        vec2 tip = mix(vec2(${SWELL[TIP]}), vec2(${BREAKER[TIP - 1]}), c);
        vec3 v = vec3((seed.z - .5) * 2.4 + u, 1.2 + 3.4 * seed.w, 1.6 - 5.5 * seed.x);  // most of it is left behind
        vec3 p = vec3(u * ${WAVE_HALF_WIDTH.toFixed(2)}, tip.y * h, tip.x + bow(u)) + v * t - vec3(0., 6.5 * t * t, 0.);
        vec4 m = modelViewMatrix * vec4(p, 1.);
        vA = smoothstep(0., .06, t) * smoothstep(span, span * .45, t) * step(t, uAge) * step(0., p.y) * h * mix(1., .22, step(.9, seed.w));
        gl_PointSize = min(40., (.03 + .07 * seed.z * seed.z + .3 * step(.9, seed.w)) // one in ten is a puff of mist
           * uView / max(.5, -m.z));
        gl_Position = projectionMatrix * m;
      }`, `
      uniform float uFade; varying float vA;
      void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vec3(.7, .86, .9), smoothstep(.5, .15, d) * vA * .85 * uFade); ${OUT} }`, { depthWrite: false }));
    drops.onBeforeRender = (r, s, camera) => { u.uView.value = r.domElement.height * 0.5 * camera.projectionMatrix.elements[5]; };
    const group = new T.Group();
    foam.renderOrder = 1; water.renderOrder = 2; drops.renderOrder = 3;
    for (const o of [foam, water, drops]) { o.frustumCulled = false; group.add(o); } // the shaders move them
    group.visible = false;
    scene.add(group);
    const wave = {
      group, busy: false,
      set(x, y, z, age, life) {
        group.position.set(x, y, z);
        u.uTime.value = age + 3; u.uAge.value = age; u.uRise.value = waveRise(age, life);
        u.uFade.value = Math.min(1, Math.max(0, life / 0.35));
      },
      release() { wave.busy = false; group.visible = false; }
    };
    pool.push(wave);
    return wave;
  }

  return {
    /** Takes a wave heading along `yaw`; give it back with `release()`. */
    spawn(x, y, z, yaw, life) {
      const wave = pool.find((w) => !w.busy) || make();
      wave.busy = true;
      wave.group.visible = true;
      wave.group.rotation.y = yaw;
      wave.set(x, y, z, 0, life);
      return wave;
    },
    /** Builds the shaders before the fight, so the first wave does not stall a frame. */
    warmup(renderer, camera) {
      const wave = pool[0] || make(), was = wave.group.visible;
      wave.group.visible = true;
      renderer?.compile?.(scene, camera);
      wave.group.visible = was;
    },
    dispose() {
      for (const w of pool.splice(0)) { scene.remove(w.group); for (const o of w.group.children) o.material.dispose(); }
      for (const g of [sheetGeo, foamGeo, sprayGeo]) g.dispose();
    }
  };
}

function sheet(T, across, round) {
  const pos = [], breaker = [], nS = [], nB = [], uv = [], index = [];
  const normal = (pts, k) => {
    const a = along(pts, k - 0.012), b = along(pts, k + 0.012), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(a[1] - b[1]) / l, (b[0] - a[0]) / l];
  };
  for (let j = 0; j <= round; j++) {
    const k = j / round, s = along(SWELL, k), b = along(BREAKER, k), ns = normal(SWELL, k), nb = normal(BREAKER, k);
    for (let i = 0; i <= across; i++) {
      const u = (i / across) * 2 - 1;
      pos.push(u, s[1], s[0]); breaker.push(u, b[1], b[0]); nS.push(...ns); nB.push(...nb); uv.push(i / across, k);
      if (i < across && j < round) { const a = j * (across + 1) + i, c = a + across + 1; index.push(a, c, a + 1, a + 1, c, c + 1); }
    }
  }
  const g = new T.BufferGeometry(), put = (name, a, n) => g.setAttribute(name, new T.Float32BufferAttribute(a, n));
  put('position', pos, 3); put('breaker', breaker, 3); put('nSwell', nS, 2); put('nBreaker', nB, 2); put('uv', uv, 2);
  g.setIndex(index);
  return g;
}

function spray(T, count) {
  const pos = [], seed = [], r = (i, k) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
  for (let i = 0; i < count; i++) { pos.push((r(i, 1) * 2 - 1) * 0.94, 0, 0); seed.push(r(i, 2), r(i, 3), r(i, 4), r(i, 5)); }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('seed', new T.Float32BufferAttribute(seed, 4));
  return g;
}
