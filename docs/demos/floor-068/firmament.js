// The closed sky: steel plates, rows of rivets that pass for stars, and the lamp that passes for a moon · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { roseWindow, canvasMap, randomSource } from './materials.js';
import { air, inCity } from './surface.js';
import { moon, dial } from './level/index.js';

const { sin, cos, PI } = Math;

// A painted moon. Someone copied the real one from memory onto glass, and leaded it together.
function moonFace(size = 1024) {
  return canvasMap(size, (g, n) => {
    const rnd = randomSource(417), c = n / 2;
    g.fillStyle = '#e9ecf2'; g.fillRect(0, 0, n, n);
    const blot = (x, y, r, color, soft = 0.4) => { const f = g.createRadialGradient(x, y, r * soft, x, y, r); f.addColorStop(0, color); f.addColorStop(1, color.replace(/[\d.]+\)$/, '0)')); g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2); };
    for (let i = 0; i < 240; i++) blot(rnd() * n, rnd() * n, 20 + rnd() * 90, rnd() < 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(120,132,160,0.10)');
    // The seas, roughly where they belong.
    for (const [x, y, r] of [[0.36, 0.3, 0.15], [0.27, 0.42, 0.13], [0.3, 0.55, 0.14], [0.44, 0.33, 0.1], [0.58, 0.3, 0.1], [0.66, 0.38, 0.105], [0.72, 0.48, 0.09], [0.62, 0.45, 0.08], [0.42, 0.66, 0.09], [0.34, 0.68, 0.08], [0.8, 0.36, 0.05]]) {
      for (let i = 0; i < 14; i++) blot((x + (rnd() - 0.5) * r * 1.1) * n, (y + (rnd() - 0.5) * r * 1.1) * n, r * n * (0.45 + rnd() * 0.5), 'rgba(92,106,140,0.17)', 0.3);
    }
    for (let i = 0; i < 260; i++) {
      const a = rnd() * 2 * PI, d = Math.sqrt(rnd()) * c * 0.94, x = c + cos(a) * d, y = c + sin(a) * d, r = 1.5 + rnd() ** 4 * 24;
      g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = r * 0.24; g.beginPath(); g.arc(x, y, r, PI * 0.8, PI * 1.9); g.stroke();
      g.strokeStyle = 'rgba(86,98,130,0.42)'; g.beginPath(); g.arc(x, y, r, PI * -0.1, PI * 0.8); g.stroke(); blot(x, y, r, 'rgba(140,150,178,0.25)');
    }
    for (const [x, y, s] of [[0.47, 0.82, 1], [0.33, 0.47, 0.6], [0.24, 0.36, 0.45]]) for (let i = 0; i < 26; i++) { const a = rnd() * 2 * PI, l = (0.05 + rnd() * 0.17) * s * n; g.strokeStyle = 'rgba(255,255,255,0.13)'; g.lineWidth = 1 + rnd() * 5; g.beginPath(); g.moveTo(x * n, y * n); g.lineTo(x * n + cos(a) * l, y * n + sin(a) * l); g.stroke(); }
    // Seen from below it is a moon. Seen from close by it is held together with lead.
    g.strokeStyle = 'rgba(34,40,58,0.5)'; g.lineWidth = 2.2;
    for (const r of [0.2, 0.36, 0.49]) { g.beginPath(); g.arc(c, c, r * n, 0, 2 * PI); g.stroke(); }
    for (let i = 0; i < 24; i++) { const a = i * PI / 12 + 0.05, from = i % 2 ? 0.2 : 0.36; g.beginPath(); g.moveTo(c + cos(a) * from * n, c + sin(a) * from * n); g.lineTo(c + cos(a) * 0.49 * n, c + sin(a) * 0.49 * n); g.stroke(); }
  });
}

export function createFirmament(scene, { still } = {}) {
  const root = new T.Group(); scene.add(root);
  const open = { value: 0 }, glow = { value: 1 }, dawn = { uSunWay: air.uSunWay, uSunTone: { value: new T.Color(1, 0.6, 0.3) }, uAirTone: { value: new T.Color(0.4, 0.4, 0.5) }, uFarTone: { value: new T.Color(0.8, 0.6, 0.45) } };
  const rimDay = { value: 0 };
  const dome = new T.Mesh(new T.SphereGeometry(820, 48, 32), new T.ShaderMaterial({
    side: T.BackSide, transparent: true, depthWrite: false, toneMapped: false,
    uniforms: { uTime: air.uTime, uOpen: open, uGlow: glow, uRimDay: rimDay, uMoonAt: { value: new T.Vector3(...moon.at) }, ...dawn },
    vertexShader: 'varying vec3 vAt; void main() { vAt = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); gl_Position.z = gl_Position.w * 0.99999; }',
    fragmentShader: /* glsl */`
      varying vec3 vAt; uniform float uTime, uOpen, uGlow, uRimDay; uniform vec3 uMoonAt, uSunWay, uSunTone, uAirTone, uFarTone;
      float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = mat2(1.62, 1.18, -1.18, 1.62) * p; a *= 0.5; } return s; }
      void main() {
        vec3 d = normalize(vAt - cameraPosition), m = normalize(uMoonAt - cameraPosition);
        float up = d.y, near = max(dot(d, m), 0.0);
        vec3 c = mix(vec3(0.036, 0.066, 0.135), vec3(0.0065, 0.0115, 0.031), smoothstep(-0.05, 0.62, up));
        // Overhead: a ceiling of plates 120 m up. Its rivets catch the lamp.
        if (up > 0.03) {
          vec2 roof = cameraPosition.xz + d.xz / up * (128.0 - cameraPosition.y); float far = length(roof - vec2(0.0, -60.0));
          vec2 plate = roof / 26.0, id = floor(plate), in1 = fract(plate); vec2 e = min(in1, 1.0 - in1) * 26.0; float w = fwidth(roof.x) + fwidth(roof.y);
          float seam = 1.0 - smoothstep(0.35, 0.5 + w, min(e.x, e.y)); float seen = smoothstep(420.0, 60.0, far);
          float catchLight = 1.0 / (1.0 + pow(length(roof - uMoonAt.xz) / 58.0, 2.0));
          c += vec3(0.1, 0.13, 0.2) * catchLight * (0.55 + 0.45 * hash(id)) * seen * 0.5 * uGlow;
          c *= 1.0 - seam * 0.6 * seen;
          // Every other seam hangs from a girder.
          vec2 cross = abs(fract(roof / 52.0) - 0.5) * 52.0; float girder = smoothstep(1.7 + w, 1.2, 26.0 - max(cross.x, cross.y));
          c = mix(c, vec3(0.007, 0.01, 0.019) + vec3(0.06, 0.08, 0.125) * catchLight * uGlow, girder * seen * 0.85);
          vec2 row = roof / 5.2, star = floor(row), at = fract(row) - 0.5; float lit = hash(star + 11.0);
          float point = smoothstep(0.16 + w * 0.16, 0.0, length(at) + 0.02) / (1.0 + w * 0.4);
          c += vec3(0.75, 0.85, 1.0) * point * step(0.42, lit) * (0.12 + 1.1 * pow(lit, 9.0)) * seen * (0.3 + 1.5 * catchLight) * (0.8 + 0.2 * sin(uTime * (0.6 + lit) + lit * 40.0)) * uGlow;
        }
        // Smoke from a century of lamps, drifting under the plates.
        vec2 flow = d.xz / (up + 0.24); float cloud = fbm(flow * 1.7 + uTime * vec2(0.004, 0.002)), thin = fbm(flow * 4.1 - uTime * vec2(0.006, 0.0)); float veil = smoothstep(0.42, 0.86, cloud * 0.75 + thin * 0.3) * smoothstep(-0.02, 0.16, up);
        c = mix(c, vec3(0.032, 0.052, 0.1) + vec3(0.34, 0.42, 0.56) * pow(near, 7.0) * uGlow, veil * 0.72);
        c += vec3(0.4, 0.55, 0.85) * (pow(near, 60.0) * 0.2 + pow(near, 9.0) * 0.045) * uGlow;
        // Around the rim stand the shutters, shut.
        // Sixty leaves of steel, as tall as the floor itself.
        float flat1 = max(length(d.xz), 1e-3), out1 = 430.0 / flat1, high = cameraPosition.y + d.y * out1, ring = atan(d.x, d.z) * 9.5493, tier = high / 24.0;
        float leaf = floor(ring), across = abs(fract(ring) - 0.5) * 2.0, rib = abs(fract(tier) - 0.5) * 2.0, w1 = length(fwidth(d.xz)) * 19.0, w2 = fwidth(d.y) * out1 / 12.0;
        float wall = smoothstep(132.0, 122.0, high) * smoothstep(-90.0, -30.0, high);
        vec3 stand = vec3(d.x * out1, high, d.z * out1); float lit1 = 1.0 / (1.0 + pow(length(stand - uMoonAt) / 210.0, 2.0));
        vec3 steel = (vec3(0.011, 0.017, 0.034) + vec3(0.085, 0.115, 0.18) * lit1 * uGlow) * (0.72 + 0.5 * hash(vec2(leaf, 3.0))) * (0.86 + 0.28 * hash(vec2(leaf, floor(tier))));
        steel *= 1.0 - 0.62 * smoothstep(0.955 - w1, 0.985, across); steel += vec3(0.014, 0.02, 0.036) * smoothstep(0.9 - w2, 0.97, rib);
        c = mix(c, mix(steel, vec3(0.03, 0.05, 0.1), 0.35 * smoothstep(60.0, -20.0, high)), wall * 0.85);
        // The same light that comes through the gap on the outer ledge.
        vec3 outside = mix(vec3(0.06, 0.1, 0.21), vec3(1.0, 0.7, 0.4), uRimDay);
        float crack = abs(d.z / max(d.x, 1e-3) - 0.028); if (d.x > 0.3) c += outside * smoothstep(-34.0, 20.0, high) * smoothstep(112.0, 40.0, high) * (smoothstep(0.0011 + w1 * 0.05, 0.0004, crack) * 1.5 + exp(-crack * 46.0) * 0.075);
        // Morning: the shutters fold away, from the horizon upwards, and leave their frames standing against the day.
        float stay = 1.0;
        if (uOpen > 0.0) {
          float turn = clamp(uOpen * 2.2 - max(up, 0.0) * 1.1 - hash(vec2(leaf, floor(tier))) * 0.1, 0.0, 1.0) * 1.12, bright = pow(max(dot(d, uSunWay), 0.0), 5.0), over = smoothstep(122.0, 126.0, high);
          float slat = abs(fract(high / 6.0) - 0.5) * 2.0, thick = fwidth(high) / 3.0 + 0.02; vec2 roof = cameraPosition.xz + d.xz / max(up, 0.02) * (128.0 - cameraPosition.y); float away = length(roof - vec2(0.0, -60.0)), blur = fwidth(roof.x) + fwidth(roof.y);
          float lid = abs(fract(roof.x / 13.0 + hash(floor(roof / 26.0)) * 0.3) - 0.5) * 2.0, part = mix(slat, lid, over); thick = mix(thick, blur / 6.5 + 0.02, over);
          stay = smoothstep(turn - thick, turn + thick, part);
          // The edge of every slat takes the light first.
          c = mix(c, uFarTone * 0.16, turn * 0.5); c += uSunTone * smoothstep(turn + 0.34, turn, part) * step(0.004, turn) * (0.2 + 2.2 * bright);
          float w3 = w1 * 1.6, posts = smoothstep(0.945 - w3, 0.965, across) * smoothstep(-90.0, -40.0, high), rails = smoothstep(0.955 - w2 * 1.6, 0.975, rib); vec2 cross = abs(fract(roof / 52.0) - 0.5) * 52.0; float beams = smoothstep(1.1 + blur, 0.7, 26.0 - max(cross.x, cross.y)) * smoothstep(520.0, 240.0, away) * smoothstep(9.0, 2.0, blur);
          float frame = mix(max(posts, rails * 0.8), beams, over); vec3 iron = mix(uAirTone * 0.17, uFarTone * 0.38, mix(smoothstep(40.0, 1.0, max(high, 1.0)) * 0.6 + 0.34, smoothstep(60.0, 420.0, away), over)) + uSunTone * bright * 0.22;
          float open = smoothstep(0.3, 1.0, turn); c = mix(c, iron, open); stay = max(stay, frame * mix(1.0, 0.86, open));
          if (up < 0.0) stay *= mix(1.0, smoothstep(-0.16, -0.03, up), smoothstep(0.1, 0.35, uOpen));
        }
        gl_FragColor = vec4(c, stay);
      }`,
  }));
  dome.frustumCulled = false; dome.renderOrder = -10; root.add(dome);

  // The chasm is full of slow fog. Lamplight from both banks soaks into it.
  const mist = new T.Mesh(new T.PlaneGeometry(700, 190, 1, 1).rotateX(-PI / 2), new T.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime: air.uTime, uOpen: open, uGlow: glow, uMoonAt: { value: new T.Vector3(...moon.at) }, uLayer: { value: 0 } },
    vertexShader: 'varying vec3 vAt; void main() { vAt = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }',
    fragmentShader: /* glsl */`
      varying vec3 vAt; uniform float uTime, uOpen, uGlow, uLayer; uniform vec3 uMoonAt;
      float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = mat2(1.62, 1.18, -1.18, 1.62) * p; a *= 0.5; } return s; }
      void main() {
        vec2 p = vAt.xz * 0.021 + uLayer * 7.3; float slow = uTime * 0.012;
        float bend = fbm(p * 0.7 + slow), puff = fbm(p + bend * 1.6 + vec2(slow * 2.0, 0.0)), fine = fbm(p * 3.1 - bend + vec2(-slow, slow));
        float top = smoothstep(0.3, 0.75, puff * 0.8 + fine * 0.26);
        float slope = fbm(p + bend * 1.6 + vec2(slow * 2.0 + 0.05, -0.06)) - puff;
        float near = 1.0 / (1.0 + pow(length(vAt.xz - uMoonAt.xz) / 105.0, 2.0));
        vec3 c = mix(vec3(0.012, 0.022, 0.055), vec3(0.075, 0.115, 0.2), top) + vec3(0.42, 0.52, 0.74) * near * (0.1 + 0.5 * top + slope * 2.4) * 0.62 * uGlow;
        c = mix(c, vec3(0.62, 0.45, 0.34) * (0.45 + top * 0.75 + slope * 1.5), clamp(uOpen, 0.0, 1.0) * 0.9);
        float rim = smoothstep(95.0, 52.0, abs(vAt.z + 58.0)) * smoothstep(350.0, 190.0, abs(vAt.x));
        gl_FragColor = vec4(c, rim * mix(0.5, 1.0, uLayer < 0.5 ? 1.0 : smoothstep(0.42, 0.72, puff)) * (uLayer < 0.5 ? 1.0 : 0.6 * top));
      }` }));
  mist.position.set(0, -47, -58); mist.renderOrder = -4; root.add(mist);
  const veil = new T.Mesh(mist.geometry, mist.material.clone()); veil.material.uniforms = { ...mist.material.uniforms, uLayer: { value: 1 } }; veil.position.set(0, -37, -58); veil.renderOrder = -3; root.add(veil);

  // Under the edge of the floor lies the cloud the tower stands in. Nobody here had seen it by day.
  const sea = new T.Mesh(new T.CircleGeometry(90000, 64).rotateX(-PI / 2), new T.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false, uniforms: { uTime: air.uTime, uOpen: open, uHeaps: { value: null }, uTop: { value: -104 }, ...dawn },
    vertexShader: 'varying vec3 vAt; void main() { vAt = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); gl_Position.z = gl_Position.w * 0.99998; }',
    fragmentShader: /* glsl */`
      varying vec3 vAt; uniform float uTime, uOpen, uTop; uniform sampler2D uHeaps; uniform vec3 uSunWay, uSunTone, uAirTone, uFarTone;
      // How high the cloud is heaped here, 0 to 1. Three sizes of heap, none of which come round again together.
      float heap(vec2 p, float lod) { vec2 w = uTime * vec2(1.1, 0.5); return textureLod(uHeaps, (p + w) / 2300.0, lod - 1.6).r * 0.62 + textureLod(uHeaps, (p + w * 1.7).yx / 610.0 + 0.37, lod).r * 0.27 + textureLod(uHeaps, (p + w * 2.4) / 171.0 + 0.71, lod + 1.8).r * 0.11; }
      float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
      const float DEEP = 74.0;
      void main() {
        vec3 d = normalize(vAt - cameraPosition), o = cameraPosition; float down = max(-d.y, 1e-4), t0 = max(0.0, (o.y - uTop) / down), t1 = (o.y - uTop + DEEP) / down;
        // Walk into the cloud until it closes over.
        float t = t0, last = t0, high = 0.0, under = 0.0, was = 1.0, span = t1 - t0, jitter = grain(gl_FragCoord.xy);
        for (int i = 0; i < 18; i++) {
          float k = (float(i) + jitter) / 18.0; t = t0 + span * k; vec3 p = o + d * t; float lod = log2(1.0 + t * 0.0012);
          high = heap(p.xz, lod); under = (p.y - uTop + DEEP) / DEEP - high; if (under < 0.0) { t = mix(last, t, was / max(was - under, 1e-4)); break; } was = under; last = t;
        }
        vec3 p = o + d * t; float lod = log2(1.0 + t * 0.0012), e = 7.0 + t * 0.004; high = heap(p.xz, lod);
        vec3 n = normalize(vec3((heap(p.xz - vec2(e, 0.0), lod) - heap(p.xz + vec2(e, 0.0), lod)) * DEEP, 2.0 * e, (heap(p.xz - vec2(0.0, e), lod) - heap(p.xz + vec2(0.0, e), lod)) * DEEP));
        // The next heap over stands in the light of this one.
        float shade = 1.0; vec2 s = uSunWay.xz; float rise = max(uSunWay.y, 0.05); for (int i = 1; i < 5; i++) { float q = float(i * i) * 15.0; shade = min(shade, 1.0 - smoothstep(-0.03, 0.16, heap(p.xz + s * q, lod + 0.6) - high - q * rise / DEEP) * (1.0 - float(i) * 0.12)); }
        float glance = max(dot(d, uSunWay), 0.0), lit = max(dot(n, uSunWay) * 0.72 + 0.28, 0.0) * shade, thin = smoothstep(0.45, 0.85, high);
        vec3 c = uAirTone * mix(0.2, 0.74, smoothstep(0.15, 0.85, high)) * (0.62 + 0.38 * n.y) + uSunTone * lit * lit * 0.92 + uSunTone * thin * pow(glance, 5.0) * (0.2 + 0.5 * shade);
        float far = 1.0 - exp(-t / 5200.0); c = mix(c, uFarTone * 0.95 + uSunTone * (0.12 * pow(glance, 4.0) + 0.5 * pow(glance, 30.0)), far);
        gl_FragColor = vec4(c, smoothstep(0.02, 0.3, uOpen));
      }` }));
  sea.position.y = -104; sea.renderOrder = -12; sea.frustumCulled = false; sea.visible = false; root.add(sea);
  // Drawn once, the first time there is a day to see it by.
  function heaps(size = 256) {
    const rnd = randomSource(6803), data = new Uint8Array(size * size), sum = new Float32Array(size * size); let most = 0, least = 9;
    for (let cells = 4, power = 1, o = 0; o < 6; o++, cells *= 2, power *= 0.52) {
      const at = Float32Array.from({ length: cells * cells * 2 }, () => rnd());
      // Round heaps: how near the nearest of a scatter of points is, wrapped at the edges.
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const u = x / size * cells, v = y / size * cells, i = Math.floor(u), j = Math.floor(v); let best = 4;
        for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const p = (((j + b + cells) % cells) * cells + (i + a + cells) % cells) * 2, dx = i + a + at[p] - u, dy = j + b + at[p + 1] - v, d = dx * dx + dy * dy; if (d < best) best = d; }
        sum[y * size + x] += Math.max(0, 1 - best * 0.92) * power;
      }
    }
    for (const v of sum) { most = Math.max(most, v); least = Math.min(least, v); }
    for (let i = 0; i < data.length; i++) data[i] = Math.round((sum[i] - least) / (most - least) * 255);
    const t = new T.DataTexture(data, size, size, T.RedFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
  }

  // The lamp: painted glass in an iron rim, lit from behind.
  const lamp = new T.Group(); root.add(lamp);
  const face = moonFace(), lens = new T.SphereGeometry(moon.r, 64, 24, 0, PI * 2, 0, PI / 2).rotateX(PI / 2).scale(1, 1, 0.34), uv = lens.attributes.uv, p = lens.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / moon.r / 2 + 0.5, p.getY(i) / moon.r / 2 + 0.5);
  const lensMaterial = new T.MeshBasicMaterial({ map: face, toneMapped: false }); lensMaterial.color.setRGB(0.92, 1.06, 1.26);
  const front = new T.Mesh(lens, lensMaterial); lamp.add(front);
  const iron = inCity(new T.MeshStandardMaterial({ color: 0x3f3b38, roughness: 0.55, metalness: 0.8, emissive: 0x18130c }), { key: ':rim' });
  const rim = new T.Mesh(new T.TorusGeometry(moon.r + 0.25, 0.5, 8, 72), iron); lamp.add(rim);
  const studs = new T.InstancedMesh(new T.SphereGeometry(0.3, 8, 6), iron, 48), spot = new T.Matrix4();
  for (let i = 0; i < 48; i++) studs.setMatrixAt(i, spot.makeTranslation(cos(i * PI / 24) * (moon.r + 0.3), sin(i * PI / 24) * (moon.r + 0.3), 0.55)); lamp.add(studs);
  const cables = [];
  for (const x of [-1, 1]) for (const z of [-0.5, 0.5]) {
    const from = new T.Vector3(x * 7.4, Math.sqrt(moon.r ** 2 - 7.4 ** 2) + 0.2, z), to = new T.Vector3(x * 1.7, dial.hub[1] - 1 - moon.at[1], z), len = from.distanceTo(to), c = new T.Mesh(new T.CylinderGeometry(0.14, 0.14, len, 6), iron);
    c.position.lerpVectors(from, to, 0.5); c.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), to.clone().sub(from).normalize()); lamp.add(c); cables.push(c);
  }
  lamp.position.fromArray(moon.at);

  // Painted wheels of glass: the rose over the west door, and the window in the plaza floor.
  const paint = roseWindow(); paint.anisotropy = 8;
  // Wind scours the middle where people cross. Ash stays in the sheltered edges.
  const dusty = canvasMap(paint.image.width, (g, size) => {
    g.drawImage(paint.image, 0, 0);
    const rnd = randomSource(6841), mid = size / 2;
    for (let i = 0; i < 160; i++) {
      const a = rnd() * PI * 2, k = Math.abs(Math.sin(a)), r = mid * (0.88 + rnd() * 0.19);
      const x = mid + r * Math.sin(a), y = mid + r * Math.cos(a), w = (0.06 + rnd() * 0.29) * mid;
      const dust = g.createRadialGradient(x, y, 0, x, y, w);
      dust.addColorStop(0, 'rgba(151,148,143,' + (0.08 + 0.24 * k) + ')');
      dust.addColorStop(1, 'rgba(151,148,143,0)');
      g.fillStyle = dust; g.fillRect(x - w, y - w, 2 * w, 2 * w);
    }
  });
  const wheel = (r, at, flat, power) => {
    const m = new T.MeshStandardMaterial({ map: flat ? dusty : paint, emissiveMap: flat ? dusty : paint, emissive: 0xffffff, emissiveIntensity: power, roughness: 0.16, metalness: 0 });
    inCity(m, { key: ':wheel' });
    const mesh = new T.Mesh(new T.CircleGeometry(r, 64), m); mesh.position.fromArray(at); if (flat) mesh.rotation.x = -PI / 2; mesh.receiveShadow = true; root.add(mesh); return mesh;
  };
  const rose = wheel(6.2, [0, 24.3, -107.72], false, 2.6), floorGlass = wheel(6.15, [0, 0.012, -2], true, 0.62);
  // The same window from underneath, with the lamp behind it.
  const under = new T.Mesh(new T.CircleGeometry(6.2, 64).rotateX(PI / 2), new T.MeshBasicMaterial({ map: dusty, transparent: true, opacity: 0.86, depthWrite: false, toneMapped: false })); under.scale.z = -1; under.position.set(0, -0.05, -2); under.material.color.setRGB(1.5, 1.7, 2); root.add(under);

  const color = new T.Color(1, 1, 1), glass = new T.Color(0, 0, 0), toLamp = new T.Vector3(); let covered = false;
  return {
    // By day the painted moon is only glass, until the real sun stands behind it.
    day(light, k, eye) {
      sea.visible = !covered && k > 0; if (sea.visible) sea.material.uniforms.uHeaps.value ??= heaps(); dawn.uSunTone.value.copy(light.key).multiplyScalar(light.power * 0.16); dawn.uAirTone.value.copy(light.sky); dawn.uFarTone.value.copy(light.far).lerp(light.horizon, 0.35);
      const behind = Math.max(0, toLamp.copy(lamp.position).sub(eye).normalize().dot(light.way)); glass.copy(light.sky).multiplyScalar(0.55).lerp(color.copy(light.key).multiplyScalar(light.power * 0.42), Math.min(1, 0.1 + 0.9 * behind ** 90)).multiplyScalar(k);
    },
    // Under a roof there is no sky, only what is let in.
    shelter(on, beyond = false) { covered = on; dome.visible = lamp.visible = rose.visible = mist.visible = veil.visible = !on && !beyond; },
    root, dome, lamp, sea, mist: [mist, veil], lens: lensMaterial, rose, floorGlass, open, glow, rimDay,
    update(time, sway = 0) {
      dome.position.set(0, 0, 0);
      // It never crosses the sky. It only turns a little on its chains.
      lamp.rotation.set((still ? 0 : sin(time * 0.13) * 0.012) + sway * 0.6, still ? 0 : sin(time * 0.09) * 0.02, (still ? 0 : sin(time * 0.17) * 0.008) + sway);
      lensMaterial.color.setRGB(0.92, 1.06, 1.26).multiplyScalar(glow.value * (still ? 1 : 1 + 0.02 * sin(time * 0.7))).add(glass);
      floorGlass.material.emissiveIntensity = 0.62 * (0.35 + 0.65 * glow.value); under.material.color.setRGB(1.5, 1.7, 2).multiplyScalar(0.25 + 0.75 * glow.value);
    },
  };
}
