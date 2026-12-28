// The eye of the floor: light standing in the air, contact shade, bloom and the grade · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { air, glowChunk } from './surface.js';

const vertex = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }';
const depthChunk = /* glsl */`
  uniform sampler2D tDepth; uniform vec2 uNearFar;
  float eyeDepth(vec2 uv) { float z = texture2D(tDepth, uv).r; return uNearFar.x * uNearFar.y / (uNearFar.y - z * (uNearFar.y - uNearFar.x)); }
`;

// How thick the air is, and what colour it returns where no lamp reaches. One set per quarter.
export const airs = {
  old: { density: 0.0052, floor: -10, fall: 0.03, tint: [0.03, 0.05, 0.11], lamp: 0.05, moon: 0.02, far: 0.0034, exposure: 1.42, sat: 1.08 },
  open: { density: 0.0085, floor: -10, fall: 0.05, tint: [0.032, 0.062, 0.15], lamp: 0.06, moon: 0.02, far: 0.0036, exposure: 1.3, sat: 1.06 },
  under: { density: 0.013, floor: -40, fall: 0.012, tint: [0.018, 0.03, 0.05], lamp: 0.05, moon: 0.04, far: 0.004, exposure: 1.4, sat: 1 },
  dark: { density: 0.02, floor: -60, fall: 0.0, tint: [0.006, 0.008, 0.012], lamp: 0.045, moon: 0.03, far: 0.012, exposure: 1.6, sat: 0.92 },
  house: { density: 0.0065, floor: -40, fall: 0.0, tint: [0.06, 0.05, 0.035], lamp: 0.03, moon: 0.05, far: 0.002, exposure: 1.5, sat: 1.06 },
  hall: { density: 0.017, floor: -40, fall: 0.006, tint: [0.03, 0.045, 0.085], lamp: 0.05, moon: 0.06, far: 0.006, exposure: 1.2, sat: 1.02 },
  rim: { density: 0.011, floor: -60, fall: 0.0, tint: [0.03, 0.028, 0.03], lamp: 0.05, moon: 0.05, far: 0.0008, exposure: 1.5, sat: 1.06 },
  high: { density: 0.006, floor: -6, fall: 0.03, tint: [0.045, 0.08, 0.17], lamp: 0.05, moon: 0.02, far: 0.0042, exposure: 1.15, sat: 1.04 },
};
// The same quarters once there is a day outside. What the open air takes from the sky comes from `light`, see daybreak.js.
function byDay(name, from, light, out = 0) {
  // Eyes that come up out of the dark need a moment.
  if (name === 'rim') {
    const k = (a, b) => a + (b - a) * out;
    return { ...from, density: k(0.012, 0.0016), tint: [k(0.035, light.tint.x), k(0.028, light.tint.y), k(0.026, light.tint.z)], moon: k(0.07, 0.03), far: 0.0007, exposure: k(1.42, light.exposure), sat: light.sat };
  }
  const { tint: sky } = light, some = k => [0, 1, 2].map(i => from.tint[i] * (1 - k) + sky.getComponent(i) * k);
  if (name === 'under' || name === 'dark') return from;
  if (name === 'hall') return { ...from, density: 0.0115, tint: [0.075, 0.06, 0.05], lamp: 0.035, moon: 0, exposure: 1.16, sat: 1.1 };
  if (name === 'house') return { ...from, tint: some(0.25), exposure: 1.36 };
  return { ...from, density: 0.0034 + from.density * 0.12, tint: some(1), lamp: 0.02, moon: 0.034, far: 0.0021, exposure: light.exposure * (name === 'high' ? 0.95 : 1), sat: light.sat };
}

export function createLens(renderer, { samples = 4, steps = 20 } = {}) {
  const size = new T.Vector2(1, 1), triangle = new T.BufferGeometry();
  triangle.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); triangle.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
  const quad = new T.Mesh(triangle), stage = new T.Scene(), flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  quad.frustumCulled = false; stage.add(quad);
  const target = (w, h, o = {}) => new T.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false, ...o });
  const full = target(2, 2, { depthBuffer: true, samples });
  full.depthTexture = new T.DepthTexture(2, 2, T.UnsignedIntType); full.depthTexture.minFilter = full.depthTexture.magFilter = T.NearestFilter;
  const mist = target(2, 2), mist2 = target(2, 2), shade = target(2, 2, { type: T.UnsignedByteType }), chain = [], rise = [];
  for (let i = 0; i < 6; i++) { chain.push(target(2, 2)); rise.push(target(2, 2)); }

  const pass = (fragmentShader, uniforms, extra) => new T.ShaderMaterial({ vertexShader: vertex, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra });
  const lensU = { tDepth: { value: full.depthTexture }, uNearFar: { value: new T.Vector2(0.1, 900) }, uEye: { value: new T.Vector3() }, uCorner: { value: new T.Matrix3() }, uPixel: { value: new T.Vector2() } };
  const now = { density: 0, floor: 0, fall: 0, lamp: 0, moon: 0, far: 0, exposure: 1, sat: 1 }, tint = { value: new T.Vector3() };
  const U = Object.fromEntries(Object.keys(now).map(k => ['u' + k[0].toUpperCase() + k.slice(1), { value: airs.open[k] }]));
  tint.value.fromArray(airs.open.tint);
  const moonAt = { value: new T.Vector3(0, 75, -150) }, moonColor = { value: new T.Color(0.62, 0.78, 1) }, halo = { value: 1 }, slit = { value: 0 }, haze = { value: new T.Color(0, 0, 0) };

  const mistPass = pass(/* glsl */`
    precision highp float; varying vec2 vUv;
    ${depthChunk} ${glowChunk}
    uniform vec3 uEye, uTint, uMoonAt, uMoonColor, uHaze; uniform vec4 uCarry[3]; uniform vec3 uCarryColor[3]; uniform mat3 uCorner; uniform float uDensity, uFloor, uFall, uLamp, uMoon, uFar, uHalo, uSlit;
    // Where two leaves of the last gate have never met: a blade of day, sixteen metres high.
    float slit(vec3 p) { if (p.x > 53.0) return 1.0; float k = (53.0 - p.x) / max(uSunWay.x, 0.05), soft = 0.05 + k * 0.008; vec3 at = p + uSunWay * k; return smoothstep(-soft, soft, 0.95 - abs(at.z - 23.0)) * smoothstep(-29.0, -30.0, at.y) * step(-46.2, at.y); }
    float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
    float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float puff(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
    void main() {
      float depth = eyeDepth(vUv); vec3 ray = uCorner * vec3(vUv * 2.0 - 1.0, 1.0); float slant = length(ray); vec3 way = ray / slant;
      float reach = depth * slant, near = min(reach, 78.0), jitter = grain(gl_FragCoord.xy), through = 1.0; vec3 sum = vec3(0.0);
      float cosMoon = dot(way, normalize(uMoonAt - uEye)), phase = 0.35 + 1.5 * pow(max(cosMoon, 0.0), 6.0);
      // By day the air is bright on the side of the sun, and nearly clear on the other.
      vec3 glare = uHaze * (0.16 + 0.5 * pow(max(cosMoon * 0.5 + 0.5, 0.0), 4.0) + 1.1 * pow(max(cosMoon, 0.0), 14.0)); bool sky = depth > uNearFar.y * 0.97, inHall = uSunPane.r > 0.0 && uEye.z < -109.0 && abs(uEye.x) < 21.4;
      float before = 0.0;
      for (int i = 0; i < ${steps}; i++) {
        float t = (float(i) + jitter) / float(${steps}); float at = near * t * (0.35 + 0.65 * t), dt = max(at - before, 0.0); before = at;
        vec3 p = uEye + way * at, s = glowSpot(p); float inside = glowInside(s);
        vec4 glow = mix(vec4(0, 0, 0, 1), texture(uGlow, s), inside); float moon = mix(1.0, texture(uAim, s).a, inside);
        float body = uDensity * exp(-max(p.y - uFloor, 0.0) * uFall) * (0.55 + 0.9 * puff(p * vec3(0.11, 0.2, 0.11) + vec3(uTime * 0.05, -uTime * 0.02, uTime * 0.03)));
        float bar = blinds(p); if (uBaked < 1.0) moon = mix(smoothstep(0.3, 0.85, glow.a), moon, uBaked);
        vec3 light = dayward(glow.rgb * glow.rgb) * uGlowRange * uLamps * uLamp / max(uDensity, 0.004) * 0.06 + uTint * (0.12 + 0.88 * glow.a) + uMoonColor * moon * bar * phase * uMoon / max(uDensity, 0.004) * 0.22 + glare * glow.a * (0.25 + 0.75 * moon) * bar;
        if (uSlit > 0.0) light += uMoonColor * uSlit * slit(p) * phase * (p.x > 53.0 ? 0.0 : 0.42);
        if (inHall) light += paneLight(p, 0.6) * (0.05 + 0.16 * pow(max(cosMoon, 0.0), 5.0));
        float pass = exp(-body * dt); sum += light * through * (1.0 - pass); through *= pass;
      }
      // Beyond the reach of the marched air, a plain far haze that thins with height.
      float rest = max(reach - near, 0.0);
      if (rest > 0.0) { float y = uEye.y + way.y * (near + min(rest, 160.0) * 0.5), body = uFar * exp(-max(y - uFloor - 20.0, 0.0) * 0.018), pass = exp(-body * min(rest, 420.0)); if (sky) pass = mix(pass, 1.0, uDay * 0.72); sum += (uTint * 1.25 + glare) * through * (1.0 - pass); through *= pass; }
      // The lamp in the sky lights the air around itself.
      vec3 to = uMoonAt - uEye; float b = dot(to, way), h = sqrt(max(dot(to, to) - b * b, 0.0)) + 5.0;
      sum += uMoonColor * uHalo * (atan((min(reach, 900.0) - b) / h) + atan(b / h)) / h;
      for (int i = 0; i < 3; i++) if (uCarry[i].w > 0.0) { vec3 c = uCarry[i].xyz - uEye; float q = dot(c, way), r = sqrt(max(dot(c, c) - q * q, 0.0)) + 0.5; sum += uCarryColor[i] * uCarry[i].w * (0.0009 + uDensity * 0.045) * (atan((min(reach, 200.0) - q) / r) + atan(q / r)) / r * exp(-r * 0.22); }
      gl_FragColor = vec4(sum, through);
    }`, { ...lensU, uCarry: air.uCarry, uCarryColor: air.uCarryColor, uTint: tint, uMoonAt: moonAt, uMoonColor: moonColor, uHalo: halo, uHaze: haze, uSlit: slit, uDensity: U.uDensity, uFloor: U.uFloor, uFall: U.uFall, uLamp: U.uLamp, uMoon: U.uMoon, uFar: U.uFar,
      uGlow: air.uGlow, uAim: air.uAim, uGlowLow: air.uGlowLow, uGlowSpan: air.uGlowSpan, uGlowRange: air.uGlowRange, uTime: air.uTime, uLamps: air.uLamps, uDay: air.uDay, uDayTint: air.uDayTint, uCold: air.uCold, uSunWay: air.uSunWay, uSunPane: air.uSunPane, uBlinds: air.uBlinds, uBaked: air.uBaked });
  const mistSmooth = pass(/* glsl */`
    varying vec2 vUv; uniform sampler2D tMist; uniform vec2 uStep; ${depthChunk}
    void main() {
      float mid = eyeDepth(vUv), whole = 0.0; vec4 sum = vec4(0.0);
      for (int x = -2; x <= 2; x++) for (int y = -2; y <= 2; y++) {
        vec2 at = vUv + vec2(x, y) * uStep; float d = eyeDepth(at), w = exp(-abs(d - mid) / (0.12 * mid + 0.1)) * exp(-float(x * x + y * y) * 0.22);
        sum += texture2D(tMist, at) * w; whole += w;
      }
      gl_FragColor = sum / whole;
    }`, { ...lensU, tMist: { value: mist.texture }, uStep: { value: new T.Vector2() } });
  const shadePass = pass(/* glsl */`
    varying vec2 vUv; ${depthChunk} uniform mat3 uCorner; uniform vec2 uPixel; uniform float uRound;
    vec3 spot(vec2 uv) { float d = eyeDepth(uv); return vec3((uv * 2.0 - 1.0) * uRound * vec2(uPixel.y / uPixel.x, 1.0), 1.0) * d; }
    float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
    void main() {
      vec3 p = spot(vUv); if (p.z > 140.0) { gl_FragColor = vec4(1.0); return; }
      vec2 e = uPixel * 1.5; vec3 r = spot(vUv + vec2(e.x, 0)) - p, l = p - spot(vUv - vec2(e.x, 0)), u = spot(vUv + vec2(0, e.y)) - p, d = p - spot(vUv - vec2(0, e.y));
      vec3 n = normalize(cross(abs(u.z) < abs(d.z) ? u : d, abs(r.z) < abs(l.z) ? r : l));
      float turn = grain(gl_FragCoord.xy) * 6.2832, sum = 0.0;
      for (int i = 0; i < 14; i++) {
        float k = (float(i) + 0.5) / 14.0, a = turn + float(i) * 2.399963, radius = mix(0.16, 1.5, k * k) / (uRound * p.z);
        vec3 q = spot(vUv + vec2(cos(a) * uPixel.x / uPixel.y, sin(a)) * radius * 0.5) - p; float len = length(q) + 1e-4;
        sum += max(dot(n, q / len) - 0.09, 0.0) * smoothstep(1.9, 0.25, len);
      }
      float shade = clamp(1.0 - sum / 14.0 * 2.5, 0.0, 1.0);
      gl_FragColor = vec4(mix(shade, 1.0, smoothstep(60.0, 140.0, p.z)), 0.0, 0.0, 1.0);
    }`, { ...lensU, uRound: { value: 1 } });
  const pick = pass(/* glsl */`
    varying vec2 vUv; uniform sampler2D tFrom; uniform vec2 uStep; uniform float uFirst;
    vec3 get(vec2 o) { vec3 c = min(texture2D(tFrom, vUv + o * uStep).rgb, vec3(26.0)); if (uFirst > 0.5) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(0.75, 2.4, l) / (1.0 + l * 0.05); } return c; }
    void main() {
      vec3 c = get(vec2(0)) * 0.125 + (get(vec2(-1, -1)) + get(vec2(1, -1)) + get(vec2(-1, 1)) + get(vec2(1, 1))) * 0.125;
      c += (get(vec2(-2, 0)) + get(vec2(2, 0)) + get(vec2(0, -2)) + get(vec2(0, 2))) * 0.0625 + (get(vec2(-2, -2)) + get(vec2(2, -2)) + get(vec2(-2, 2)) + get(vec2(2, 2))) * 0.03125;
      gl_FragColor = vec4(c, 1.0);
    }`, { tFrom: { value: null }, uStep: { value: new T.Vector2() }, uFirst: { value: 0 } });
  const lift = pass(/* glsl */`
    varying vec2 vUv; uniform sampler2D tFrom, tOver; uniform vec2 uStep; uniform float uMix;
    void main() {
      vec3 c = texture2D(tFrom, vUv).rgb * 4.0;
      for (int i = 0; i < 4; i++) { vec2 o = vec2(i < 2 ? -1.0 : 1.0, i % 2 == 0 ? -1.0 : 1.0); c += texture2D(tFrom, vUv + o * uStep).rgb; c += texture2D(tFrom, vUv + vec2(i < 2 ? o.x : 0.0, i < 2 ? 0.0 : o.y) * uStep * vec2(i == 0 ? -1.0 : 1.0, i == 2 ? -1.0 : 1.0)).rgb * 2.0; }
      gl_FragColor = vec4(texture2D(tOver, vUv).rgb + c / 16.0 * uMix, 1.0);
    }`, { tFrom: { value: null }, tOver: { value: null }, uStep: { value: new T.Vector2() }, uMix: { value: 1 } });
  const finish = pass(/* glsl */`
    varying vec2 vUv; uniform sampler2D tFull, tMist, tShade, tBloom; ${depthChunk}
    uniform vec2 uPixel, uHalf; uniform float uExposure, uSat, uTime, uHurt, uFade, uShade, uBloom, uWarm, uAspect; uniform vec3 uFadeColor;
    vec3 film(vec3 x) { // ACES fit, kept a little softer in the shoulder
      const mat3 a = mat3(0.59719, 0.076, 0.0284, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777), b = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
      x = a * x; x = (x * (x + 0.0245786) - 0.000090537) / (x * (0.983729 * x + 0.432951) + 0.238081); return clamp(b * x, 0.0, 1.0); }
    void main() {
      float mid = eyeDepth(vUv); vec4 mist = vec4(0.0); float whole = 0.0, shade = 0.0;
      vec2 cell = fract(vUv / uHalf - 0.5), base = (floor(vUv / uHalf - 0.5) + 0.5) * uHalf;
      for (int i = 0; i < 4; i++) {
        vec2 o = vec2(i % 2, i / 2), at = base + o * uHalf; float d = eyeDepth(at), w = (i % 2 == 0 ? 1.0 - cell.x : cell.x) * (i < 2 ? 1.0 - cell.y : cell.y) * exp(-abs(d - mid) / (0.06 * mid + 0.05)) + 1e-4;
        mist += texture2D(tMist, at) * w; shade += (texture2D(tShade, at).r + texture2D(tShade, at + uHalf * vec2(1.0, 1.0)).r + texture2D(tShade, at - uHalf * vec2(1.0, 0.0)).r + texture2D(tShade, at + uHalf * vec2(0.0, -1.0)).r) * 0.25 * w; whole += w;
      }
      mist /= whole; shade = mix(1.0, shade / whole, uShade);
      vec3 c = texture2D(tFull, vUv).rgb; float bright = max(c.r, max(c.g, c.b));
      c *= mix(shade, 1.0, smoothstep(1.2, 4.0, bright));
      c = c * mist.a + mist.rgb;
      c += texture2D(tBloom, vUv).rgb * uBloom;
      vec2 off = (vUv - 0.5) * vec2(min(uAspect, 1.9) / 1.6, 1.0); float edge = dot(off, off);
      c *= 1.0 - smoothstep(0.12, 0.62, edge) * 0.58;
      c = film(c * uExposure * 1.28);
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      // Moonlight is nearly without colour. Lamps bring it back.
      float warm = smoothstep(-0.02, 0.16, c.r - c.b);
      c = mix(vec3(l), c, uSat * mix(0.92, 1.1, warm));
      c = mix(c, c * mix(vec3(0.86, 0.97, 1.16), vec3(1.05, 1.0, 0.93), smoothstep(0.08, 0.62, l)), 0.6 * uWarm);
      c = mix(c, c * c * (3.0 - 2.0 * c), 0.22);
      c = mix(c, vec3(0.2, 0.012, 0.008) * (0.25 + l * 1.4), uHurt * smoothstep(0.15, 0.62, edge) * 0.8);
      c = mix(c, uFadeColor, uFade);
      c = pow(max(c, 0.0), vec3(1.0 / 2.2));
      c += (fract(sin(dot(gl_FragCoord.xy + fract(uTime) * 61.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * (0.022 - 0.012 * l);
      gl_FragColor = vec4(c, 1.0);
    }`, { ...lensU, tFull: { value: full.texture }, tMist: { value: mist2.texture }, tShade: { value: shade.texture }, tBloom: { value: rise[0].texture }, uHalf: { value: new T.Vector2() }, uExposure: U.uExposure, uSat: U.uSat,
      uTime: air.uTime, uHurt: { value: 0 }, uFade: { value: 0 }, uFadeColor: { value: new T.Color(0, 0, 0) }, uShade: { value: 1 }, uBloom: { value: 0.16 }, uWarm: { value: 1 }, uAspect: { value: 1.7 } });

  let width = 0, height = 0;
  function fit() {
    renderer.getDrawingBufferSize(size);
    if (size.x === width && size.y === height) return;
    width = size.x; height = size.y;
    const hw = Math.ceil(width / 2), hh = Math.ceil(height / 2);
    full.setSize(width, height); mist.setSize(hw, hh); mist2.setSize(hw, hh); shade.setSize(hw, hh);
    chain.forEach((c, i) => { c.setSize(Math.max(2, hw >> i), Math.max(2, hh >> i)); rise[i].setSize(Math.max(2, hw >> i), Math.max(2, hh >> i)); });
    lensU.uPixel.value.set(1 / width, 1 / height); finish.uniforms.uHalf.value.set(1 / hw, 1 / hh); finish.uniforms.uAspect.value = width / height; mistSmooth.uniforms.uStep.value.set(1 / hw, 1 / hh); air.uScreen.value.set(width, height);
  }
  const draw = (material, to) => { quad.material = material; renderer.setRenderTarget(to); renderer.render(stage, flat); };
  return {
    full, finish: finish.uniforms, halo, haze, slit, moonAt, moonColor, air: U, tint,
    // Move the air towards another quarter's.
    breathe(name, dt, day = 0, light, out) {
      let to = airs[name] ?? airs.open; const k = dt == null ? 1 : 1 - Math.exp(-dt * 1.5);
      if (day > 0) { const from = to, by = byDay(name, from, light, out); to = { tint: from.tint.map((v, i) => v + (by.tint[i] - v) * day) }; for (const key of Object.keys(now)) to[key] = from[key] + (by[key] - from[key]) * day; }
      finish.uniforms.uWarm.value = 1 - 0.55 * day;
      for (const key of Object.keys(now)) { const u = U['u' + key[0].toUpperCase() + key.slice(1)]; u.value += (to[key] - u.value) * k; }
      for (let i = 0; i < 3; i++) tint.value.setComponent(i, tint.value.getComponent(i) + (to.tint[i] - tint.value.getComponent(i)) * k);
    },
    render(scene, camera, reflect) {
      fit();
      const auto = renderer.autoClear, tone = renderer.toneMapping;
      renderer.toneMapping = T.NoToneMapping;
      reflect?.(renderer, scene, camera);
      renderer.setRenderTarget(full); renderer.autoClear = true; renderer.render(scene, camera);
      renderer.autoClear = false;
      const h = Math.tan(camera.fov * Math.PI / 360) / camera.zoom, e = camera.matrixWorld.elements;
      lensU.uNearFar.value.set(camera.near, camera.far); lensU.uEye.value.setFromMatrixPosition(camera.matrixWorld); shadePass.uniforms.uRound.value = h;
      lensU.uCorner.value.set(e[0] * h * camera.aspect, e[4] * h, -e[8], e[1] * h * camera.aspect, e[5] * h, -e[9], e[2] * h * camera.aspect, e[6] * h, -e[10]);
      draw(mistPass, mist); draw(mistSmooth, mist2); draw(shadePass, shade);
      let from = full.texture, w = width, hgt = height;
      chain.forEach((c, i) => { pick.uniforms.tFrom.value = from; pick.uniforms.uStep.value.set(1 / w, 1 / hgt); pick.uniforms.uFirst.value = i ? 0 : 1; draw(pick, c); from = c.texture; w = c.width; hgt = c.height; });
      let low = chain.at(-1);
      for (let i = chain.length - 2; i >= 0; i--) { lift.uniforms.tFrom.value = low.texture; lift.uniforms.tOver.value = chain[i].texture; lift.uniforms.uStep.value.set(1 / low.width, 1 / low.height); lift.uniforms.uMix.value = 1.05; draw(lift, rise[i]); low = rise[i]; }
      draw(finish, null);
      renderer.autoClear = auto; renderer.toneMapping = tone;
    },
    dispose() {
      for (const t of [full, mist, mist2, shade, ...chain, ...rise]) t.dispose();
      for (const m of [mistPass, mistSmooth, shadePass, pick, lift, finish]) m.dispose();
      triangle.dispose();
    },
  };
}
