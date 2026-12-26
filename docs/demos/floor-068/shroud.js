// The body of the Last Mourner: a warden's armour under three hundred and sixty names · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { arm, hours } from './arms.js';
import { inCity } from './surface.js';
import { canvasMap, randomSource } from './materials.js';

const { sin, cos, min, max, hypot, abs, sqrt, PI } = Math, { smoothstep, lerp, clamp } = T.MathUtils;
export const SIZE = 1.62;
const C = 27, R = 15, OPEN = 2.52;      // columns, rows, and how far round from the back the cloak reaches on either side
const PAIR = 2;                         // name plates side by side in every square of it
export const WORN = (C - 1) * (R - 1) * PAIR;
const order = [0, 6, 1, 5, 2, 4, 3];    // which candle goes next: from the outside in, so that the last one stands at twelve

// ── What he wears ────────────────────────────────────────────────────────────
// Seven candles stand behind his head. They light nothing in the hall, but they do light him.
const halo = { value: new T.Vector4() };
function candlelit(shader) {
  shader.uniforms.uHalo = halo;
  shader.fragmentShader = shader.fragmentShader.replace('float citySky = 1.0;', 'uniform vec4 uHalo; float citySky = 1.0;').replace('citySky = open;', `citySky = open;
    #ifdef RE_Direct
      { vec3 toHalo = uHalo.xyz - vCity; float gone = dot(toHalo, toHalo); IncidentLight candle; candle.color = vec3(1.0, 0.56, 0.24) * uHalo.w / (0.5 + gone); candle.direction = normalize((viewMatrix * vec4(toHalo, 0.0)).xyz); candle.visible = true;
        RE_Direct(candle, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight); irradiance += candle.color * 0.22; }
    #endif`);
}
function wool(gone) {
  return inCity(new T.MeshStandardMaterial({ color: 0x3a3330, roughness: 0.97, side: T.DoubleSide }), { reach: '0.5', key: ':wool', body(shader) {
    candlelit(shader); shader.uniforms.uGone = gone;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vWeave;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWeave = uv;');
    shader.fragmentShader = shader.fragmentShader.replace('float citySky = 1.0;', 'float citySky = 1.0; varying vec2 vWeave; uniform float uGone; float wearThin;')
      .replace('#include <map_fragment>', `
        wearThin = cityNoise(vWeave * vec2(5.0, 7.0)) * 0.55 + cityNoise(vWeave * vec2(23.0, 31.0)) * 0.45;
        if (vWeave.y > 0.93 + 0.07 * cityNoise(vec2(vWeave.x * 11.0, 3.0)) || uGone > 0.0 && wearThin < uGone) discard;
        diffuseColor.rgb *= 0.62 + 0.7 * wearThin; float lies = smoothstep(0.1, 0.9, abs(normalize(vCityNormal).y) + (wearThin - 0.5) * 0.9);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.29, 0.30) * (0.7 + 0.5 * wearThin), max(lies * 0.7, smoothstep(0.62, 1.0, vWeave.y) * 0.55));`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (uGone > 0.0) totalEmissiveRadiance += vec3(1.0, 0.42, 0.12) * smoothstep(uGone + 0.07, uGone, wearThin) * 2.6;');
  } });
}
const numerals = '〇一二三四五六七八九';
function names() {
  const random = randomSource(1741);
  return canvasMap(1024, (g, s) => {
    const w = s / 8, h = s / 4; g.fillStyle = '#e2e2e2'; g.fillRect(0, 0, s, s); g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < 32; i++) {
      g.save(); g.translate(i % 8 * w, (i >> 3) * h); g.beginPath(); g.rect(0, 0, w, h); g.clip();
      for (let k = 0; k < 90; k++) { g.fillStyle = random() < 0.5 ? '#ffffff30' : '#00000028'; g.fillRect(random() * w, random() * h, 1 + random() * 26, 1 + random() * 1.6); }
      g.strokeStyle = '#6a6a6a'; g.lineWidth = 4; g.strokeRect(11, 13, w - 22, h - 26); g.fillStyle = '#1c1c1c'; g.beginPath(); g.arc(w / 2, 26, 8, 0, 7); g.fill();
      // Nobody on his back is called four hundred and seventeen.
      const n = String(1 + Math.floor(random() * 415)); g.fillStyle = '#303030'; g.font = '700 50px "Noto Serif TC", "PMingLiU", "Songti TC", serif'; [...n].forEach((d, k) => g.fillText(numerals[d], w / 2, 72 + k * 52));
      g.lineWidth = 3; g.strokeStyle = '#4c4c4c'; for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(24, h - 44 + k * 9); g.lineTo(w - 24 - random() * 34, h - 44 + k * 9); g.stroke(); }
      g.restore();
    }
  });
}
function bronze() {
  const map = { value: names() };
  const material = inCity(new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, metalness: 0.58 }), { reach: '0.45', key: ':names', body(shader) {
    candlelit(shader); shader.uniforms.uNames = map;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aName; varying vec3 vName; varying vec2 vTag;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvName = aName; vTag = vec2(position.x + 0.5, (position.y + 1.56) / 1.7);');
    shader.fragmentShader = shader.fragmentShader.replace('float citySky = 1.0;', 'float citySky = 1.0; varying vec3 vName; varying vec2 vTag; uniform sampler2D uNames; float cutIn;')
      .replace('#include <map_fragment>', `cutIn = texture2D(uNames, (clamp(vTag, 0.02, 0.98) + vName.xy) * vec2(0.125, 0.25)).r;
        { float own = cityHash(vName.xy + 2.3), edge = max(abs(vTag.x - 0.5) * 2.0, abs(vTag.y - 0.5) * 2.0), tarnish = cityNoise(vTag * vec2(3.0, 3.0) + vName.xy * 7.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.27, 0.22), smoothstep(0.55, 0.95, tarnish * 0.7 + own * 0.5) * 0.5); diffuseColor.rgb *= mix(0.12, 1.15, cutIn) * (0.86 + 0.24 * tarnish) * (1.0 + 0.6 * smoothstep(0.84, 0.97, edge)); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness + (1.0 - cutIn) * 0.4;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, 0.46, 0.14) * vName.z * mix(3.2, 0.7, cutIn);');
  } });
  // The nameplate canvas is a custom shader uniform, not a standard map.
  material.addEventListener('dispose', () => map.value.dispose());
  return material;
}
// A hood with nobody in it. The opening is at the front, +Z, and deep enough to lose a helmet in.
function hood() {
  const g = new T.SphereGeometry(1, 34, 26), p = g.attributes.position, shade = [];
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i), dark = 1; const mouth = hypot(x / 0.66, (y + 0.12) / 0.92);
    if (z > 0 && mouth < 1) { const inner = smoothstep(1 - mouth, 0, 0.26); z -= inner * 0.7; dark = 1 - 0.95 * inner; } else if (z > 0) z += 0.16 * smoothstep(1.5 - mouth, 0, 0.5);
    if (y > 0.2) { z -= (y - 0.2) * 0.5; y += (y - 0.2) * 0.24; } if (y < -0.4) { const k = -0.4 - y; x *= 1 + k * 1.15; z *= 1 + k * 0.8; }
    // Heavy cloth does not lie flat.
    const fold = sin(Math.atan2(x, -z) * 7 + y * 2) * 0.022 * smoothstep(-y, -0.6, 0.9); p.setXYZ(i, x * (1 + fold), y * 1.1, z * (1 + fold)); shade.push(dark, dark, dark);
  }
  g.setAttribute('color', new T.Float32BufferAttribute(shade, 3)); g.computeVertexNormals(); return g;
}
// One more name plate, where a face would be. Nobody has written on it.
function blank() {
  const rows = 14, cols = 12, pos = [], index = [], g = new T.BufferGeometry();
  for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) { const v = r / rows, u = c / cols * 2 - 1, wide = 0.5 * (v < 0.14 ? 0.7 + 0.3 * v / 0.14 : v > 0.62 ? 1 - 0.34 * ((v - 0.62) / 0.38) ** 1.7 : 1); pos.push(u * wide, 0.78 - v * 1.56, 0.2 * (1 - u * u * 0.9) - 0.24 * (v - 0.45) ** 2); if (r < rows && c < cols) { const i = r * (cols + 1) + c; index.push(i, i + cols + 1, i + 1, i + 1, i + cols + 1, i + cols + 2); } }
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(index); g.computeVertexNormals(); return g;
}
const polished = () => inCity(new T.MeshStandardMaterial({ color: 0xd8c8a6, roughness: 0.34, metalness: 0.55, side: T.DoubleSide }), { reach: '0.5', key: ':blank', body(shader) {
  candlelit(shader); shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFace;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFace = position;');
  shader.fragmentShader = shader.fragmentShader.replace('float citySky = 1.0;', 'float citySky = 1.0; varying vec3 vFace;').replace('#include <map_fragment>', `
    float edge = max(abs(vFace.x) * 2.0, abs(vFace.y) / 0.78), worn = cityNoise(vFace.xy * vec2(5.0, 4.0)) * 0.75 + cityNoise(vFace.xy * vec2(19.0, 23.0)) * 0.25;
    // The hole it would have hung from, soot where breath should have been, and long scratches that never became a letter.
    if (length((vFace.xy - vec2(0.0, 0.655)) * vec2(1.0, 0.62)) < 0.045) discard;
    diffuseColor.rgb *= (0.78 + 0.3 * worn) * mix(1.0, 0.35, smoothstep(0.35, 0.05, length((vFace.xy - vec2(0.0, -0.36)) * vec2(1.0, 1.5))) * 0.8) * mix(1.0, 0.55, smoothstep(0.8, 1.0, edge));`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = 0.24 + 0.34 * worn;');
} });
const felt = () => inCity(new T.MeshStandardMaterial({ color: 0x35302e, roughness: 0.96, vertexColors: true, side: T.DoubleSide }), { reach: '0.5', key: ':felt', body(shader) {
  candlelit(shader);
  shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    { float n = cityNoise(vCity.xz * 21.0 + vCity.y * 17.0), up = smoothstep(0.15, 0.95, normalize(vCityNormal).y + (n - 0.5) * 0.8) * vColor.r; diffuseColor.rgb = mix(diffuseColor.rgb * (0.75 + 0.5 * n), vec3(0.34, 0.33, 0.34) * (0.75 + 0.45 * n), up * 0.8); }`);
} });
export function wick(count, tone = [7, 2.9, 0.75]) {
  const g = new T.LatheGeometry([[0.001, 0], [0.016, 0.012], [0.024, 0.034], [0.019, 0.064], [0.008, 0.1], [0.001, 0.125]].map(([r, h]) => new T.Vector2(r, h)), 8);
  const mesh = new T.InstancedMesh(g, new T.MeshBasicMaterial({ color: new T.Color(...tone), toneMapped: false, fog: false }), count); mesh.frustumCulled = false; mesh.count = 0; return mesh;
}

export function createShroud({ scene, cast, fx, audio, touch }, body) {
  const random = randomSource(68), gone = { value: 0 }, out = { ready: false, away: false, worn: WORN, lit: 7, dim: 0, floor: 0 };
  const cloth = new T.BufferGeometry(), P = new Float32Array(C * R * 3), O = new Float32Array(C * R * 3), N = new Float32Array(C * R * 3), span = new Float32Array(C * R), drop = new Float32Array(C);
  {
    const uv = new Float32Array(C * R * 2), index = [];
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) { const i = r * C + c; uv[i * 2] = c * 0.16; uv[i * 2 + 1] = r / (R - 1); if (r < R - 1 && c < C - 1) index.push(i, i + C, i + 1, i + 1, i + C, i + C + 1); }
    cloth.setAttribute('position', new T.BufferAttribute(P, 3).setUsage(T.DynamicDrawUsage)); cloth.setAttribute('normal', new T.BufferAttribute(N, 3).setUsage(T.DynamicDrawUsage)); cloth.setAttribute('uv', new T.BufferAttribute(uv, 2)); cloth.setIndex(index);
  }
  const mantle = new T.Mesh(cloth, wool(gone)); mantle.frustumCulled = false; mantle.castShadow = mantle.receiveShadow = true;
  const tags = new T.InstancedMesh(arm('tag').geometry, bronze(), WORN); tags.frustumCulled = false; tags.castShadow = tags.receiveShadow = true; tags.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const aName = new T.InstancedBufferAttribute(new Float32Array(WORN * 3), 3).setUsage(T.DynamicDrawUsage); tags.geometry = tags.geometry.clone(); tags.geometry.setAttribute('aName', aName);
  const toller = arm('toller'), flames = wick(8), parts = [mantle, tags, toller, flames]; toller.scale.setScalar(1.35);
  for (const m of parts) { m.visible = false; scene.add(m); }

  // One name each: where it hangs, or where it has got to.
  const plates = Array.from({ length: WORN }, (_, i) => ({ i, r: Math.floor(i / PAIR / (C - 1)), c: Math.floor(i / PAIR) % (C - 1), half: i % PAIR, mode: 'worn', p: new T.Vector3(), q: new T.Quaternion(), v: new T.Vector3(), spin: new T.Vector3(), age: 0, hot: 0, late: 0, rest: 0, size: new T.Vector3(1, 1, 1) }));
  { const tone = new T.Color(), other = new T.Color(); plates.forEach((q, i) => { aName.setXYZ(i, Math.floor(random() * 8), Math.floor(random() * 4), 0); const k = random(); tone.set(0xd9bb80).lerp(other.set(k < 0.4 ? 0xe9e4d6 : k < 0.6 ? 0x9c8a68 : 0xc79d52), random()); tags.setColorAt(i, tone.multiplyScalar(0.75 + random() * 0.45)); q.skew = (random() - 0.5) * 0.12; q.long = 0.86 + random() * 0.3; }); }

  const ring = Array.from({ length: C }, () => new T.Vector3()), actor = cast.spawn('knight', { scale: SIZE, ash: 0.5, dust: 0x86827f, holds: 'crook', grip: 1.75, onReady: fit });
  body.add(actor.root); let dial, head;
  const a = new T.Vector3(), b = new T.Vector3(), n = new T.Vector3(), d = new T.Vector3(), m4 = new T.Matrix4(), turn = new T.Quaternion(), axis = new T.Vector3();
  const bob = new T.Vector3(), swung = new T.Vector3(), anchor = new T.Vector3(), down = new T.Vector3(0, -1, 0); let time = 0, left = 0, ting = 0;

  // The cloak hangs from his back, over the shoulders, and is open in front. Measured once, on him standing.
  function fit() {
    actor.show(null, { rate: 99 }); actor.root.updateMatrixWorld(true); const { spine } = actor.bones, inverse = spine.matrixWorld.clone().invert().multiply(actor.root.matrixWorld);
    for (let c = 0; c < C; c++) { const h = (c / (C - 1) * 2 - 1) * OPEN; ring[c].set(sin(h) * 0.68, 2.74 + 0.13 * abs(sin(h)) - 0.1 * smoothstep(abs(h), 1.8, OPEN), cos(h) * 0.45 + 0.02).applyMatrix4(inverse); drop[c] = 2.56 + 1.25 * ((cos(h) + 1) / 2) ** 1.4; }
    for (let r = 0; r < R; r++) for (let c = 0; c < C - 1; c++) { const h = ((c + 0.5) / (C - 1) * 2 - 1) * OPEN; span[r * C + c] = 2 * OPEN / (C - 1) * hypot(cos(h) * 0.68, sin(h) * 0.45) * (1 + 1.25 * r / (R - 1)) + 0.016 * r / R; }
    head = new T.Mesh(hood(), felt()); head.scale.set(0.198, 0.215, 0.215); head.position.set(0, 0.17, 0.045); head.castShadow = head.receiveShadow = true; actor.bones.head.add(head);
    const face = new T.Mesh(blank(), polished()); face.scale.set(0.182, 0.18, 0.2); face.position.set(0, 0.155, 0.212); actor.bones.head.add(face);
    dial = arm('dial'); dial.scale.setScalar(1 / SIZE); dial.position.set(0, 0.5, -0.31); dial.rotation.y = PI; spine.add(dial); out.dial = dial;
    out.ready = true; hang();
  }
  const at = i => i * 3;
  function pin() { actor.root.updateMatrixWorld(true); const m = actor.bones.spine.matrixWorld; for (let c = 0; c < C; c++) { a.copy(ring[c]).applyMatrix4(m).toArray(P, c * 3); } }
  // Straight down from the shoulders, for when he has just arrived somewhere.
  function hang() {
    if (!out.ready) return; pin(); body.getWorldPosition(b);
    for (let r = 1; r < R; r++) for (let c = 0; c < C; c++) { const i = at(r * C + c), t = c * 3, k = r / (R - 1), wide = 1 + k * 0.7; P[i] = b.x + (P[t] - b.x) * wide; P[i + 1] = max(out.floor + 0.03, P[t + 1] - drop[c] * k); P[i + 2] = b.z + (P[t + 2] - b.z) * wide; }
    O.set(P); for (let k = 0; k < 30; k++) step(1 / 60); hook(); bob.copy(anchor).y -= 0.62; swung.copy(bob);
  }

  // ── Cloth ──────────────────────────────────────────────────────────────────
  const capsules = Array.from({ length: 7 }, () => ({ a: new T.Vector3(), b: new T.Vector3(), ra: 0, rb: 0 }));
  function bodies() {
    const q = actor.bones, w = (bone, v) => bone.getWorldPosition(v); let k = 0;
    const cap = (from, to, ra, rb) => { const c = capsules[k++]; from(c.a); to(c.b); c.ra = ra; c.rb = rb; };
    cap(v => w(q.hips, v), v => w(q.head, v), 0.5, 0.36); cap(v => { w(q.hips, v); }, v => { w(q.hips, v); v.y = out.floor; }, 0.5, 0.56);
    for (const s of ['left', 'right']) { cap(v => w(q[s + 'Arm'], v), v => w(q[s + 'ForeArm'], v), 0.32, 0.24); cap(v => w(q[s + 'ForeArm'], v), v => (s === 'right' ? actor.hand : actor.offhand).getWorldPosition(v), 0.23, 0.2); }
    capsules.length = k;
  }
  function step(dt) {
    const g = 14.5 * dt * dt, windX = sin(time * 0.7) * 0.0002, windZ = cos(time * 0.9) * 0.0002, hold = 0.984;
    for (let i = C * 3; i < P.length; i += 3) {
      // It may stream out behind him. It may not stand up on its own.
      const vx = (P[i] - O[i]) * hold, vy = min(0.032, (P[i + 1] - O[i + 1]) * hold), vz = (P[i + 2] - O[i + 2]) * hold; O[i] = P[i]; O[i + 1] = P[i + 1]; O[i + 2] = P[i + 2];
      const v = hypot(vx, vy, vz), k = v > 0.34 ? 0.34 / v : 1; P[i] += vx * k + windX; P[i + 1] += vy * k - g; P[i + 2] += vz * k + windZ;
    }
    const pull = (i, j, rest, wi, wj) => {
      const x = P[j] - P[i], y = P[j + 1] - P[i + 1], z = P[j + 2] - P[i + 2], far = sqrt(x * x + y * y + z * z) || 1e-6, k = (far - rest) / far / (wi + wj);
      P[i] += x * k * wi; P[i + 1] += y * k * wi; P[i + 2] += z * k * wi; P[j] -= x * k * wj; P[j + 1] -= y * k * wj; P[j + 2] -= z * k * wj;
    };
    for (let it = 0; it < 4; it++) {
      for (let r = 1; r < R; r++) for (let c = 0; c < C; c++) { const i = r * C + c; pull(at(i - C), at(i), drop[c] / (R - 1), r > 1 ? 0.8 : 0, 1); if (c < C - 1) pull(at(i), at(i + 1), span[i], 1, 1); }
      for (let i = C * 3; i < P.length; i += 3) {
        for (const q of capsules) {
          const ex = q.b.x - q.a.x, ey = q.b.y - q.a.y, ez = q.b.z - q.a.z, x = P[i] - q.a.x, y = P[i + 1] - q.a.y, z = P[i + 2] - q.a.z, t = clamp((x * ex + y * ey + z * ez) / (ex * ex + ey * ey + ez * ez || 1), 0, 1);
          const dx = x - ex * t, dy = y - ey * t, dz = z - ez * t, r = q.ra + (q.rb - q.ra) * t, dd = dx * dx + dy * dy + dz * dz; if (dd >= r * r || dd < 1e-9) continue; const k = r / sqrt(dd) - 1; P[i] += dx * k; P[i + 1] += dy * k; P[i + 2] += dz * k;
        }
        if (P[i + 1] < out.floor + 0.025) { P[i + 1] = out.floor + 0.025; O[i] += (P[i] - O[i]) * 0.3; O[i + 2] += (P[i + 2] - O[i + 2]) * 0.3; }
      }
    }
    // Nothing stretches, however fast he goes.
    for (let r = 1; r < R; r++) for (let c = 0; c < C; c++) { const i = at(r * C + c), j = i - C * 3, x = P[i] - P[j], y = P[i + 1] - P[j + 1], z = P[i + 2] - P[j + 2], far = sqrt(x * x + y * y + z * z), most = drop[c] / (R - 1) * 1.08; if (far > most) { const k = most / far; P[i] = P[j] + x * k; P[i + 1] = P[j + 1] + y * k; P[i + 2] = P[j + 2] + z * k; } }
  }
  function sew() {
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
      const i = at(r * C + c), l = at(r * C + max(0, c - 1)), q = at(r * C + min(C - 1, c + 1)), u = at(max(0, r - 1) * C + c), o = at(min(R - 1, r + 1) * C + c), ax = P[q] - P[l], ay = P[q + 1] - P[l + 1], az = P[q + 2] - P[l + 2], bx = P[o] - P[u], by = P[o + 1] - P[u + 1], bz = P[o + 2] - P[u + 2];
      const x = by * az - bz * ay, y = bz * ax - bx * az, z = bx * ay - by * ax, k = 1 / (hypot(x, y, z) || 1); N[i] = x * k; N[i + 1] = y * k; N[i + 2] = z * k;
    }
    cloth.attributes.position.needsUpdate = cloth.attributes.normal.needsUpdate = true;
  }

  // ── Names ──────────────────────────────────────────────────────────────────
  // Where a plate belongs: hung from the top of its square, laid over the one below.
  function berth(q, p, quat, size) {
    const i = q.r * C + q.c, e = q.r & 1 ? 0.12 : -0.12, A = at(i), B = at(i + 1), D = at(i + C), E = at(i + C + 1), mix = (o, k) => (P[A + o] * (1 - k) + P[B + o] * k), low = (o, k) => (P[D + o] * (1 - k) + P[E + o] * k), k = 0.27 + q.half * 0.5 + e * 0.9;
    p.set(mix(0, k), mix(1, k), mix(2, k)); a.set(low(0, k), low(1, k), low(2, k)).sub(p); b.set(P[B] - P[A], P[B + 1] - P[A + 1], P[B + 2] - P[A + 2]); const tall = a.length() || 0.1, wide = b.length() || 0.1;
    n.set(N[A], N[A + 1], N[A + 2]); a.divideScalar(tall).addScaledVector(n, 0.13 + q.half * 0.04).addScaledVector(b, q.skew / wide).normalize().negate(); d.crossVectors(a, n).normalize(); n.crossVectors(d, a);
    m4.makeBasis(d, a, n); quat.setFromRotationMatrix(m4); p.addScaledVector(n, 0.02 + q.half * 0.008); size.set(min(0.14, wide * 0.56), min(0.25, tall * 0.94 * q.long), 0.13);
  }
  const place = (q, i) => { m4.compose(q.p, q.q, q.size); tags.setMatrixAt(i, m4); };
  function fly(dt, target, touchMe) {
    let worn = 0; const { floor } = out;
    for (const q of plates) {
      const { i } = q; q.hot = max(0, q.hot - dt * 1.6);
      if (q.mode === 'worn') { worn++; berth(q, q.p, q.q, q.size); }
      else if (q.mode === 'fall') {
        q.v.y -= 10.5 * dt; q.p.addScaledVector(q.v, dt); q.p.x = clamp(q.p.x, -20.6, 20.6); q.p.z = clamp(q.p.z, -183.6, -137.2); axis.copy(q.spin); const w = axis.length(); if (w > 1e-3) q.q.premultiply(turn.setFromAxisAngle(axis.divideScalar(w), w * dt));
        if (q.p.y < floor + 0.05) {
          q.p.y = floor + 0.05; if (abs(q.v.y) > 1.7) { q.v.y *= -0.34; q.v.x *= 0.6; q.v.z *= 0.6; q.spin.multiplyScalar(0.6); if (random() < 0.12) audio.at(q.p, 'plate'); }
          else { q.mode = 'lie'; q.age = 0; q.rest = random() * 6.28; }
        }
      } else if (q.mode === 'lie') { if (q.age < 0.4) { q.age += dt; q.q.slerp(turn.setFromEuler(new T.Euler(-PI / 2, 0, q.rest)), min(1, dt * 14)); q.p.y = lerp(q.p.y, floor + 0.012 + i % 9 * 0.003, min(1, dt * 14)); } }
      else if (q.mode === 'rise') { // Called.
        q.age += dt; const up = smoothstep(q.age, 0, 0.7); q.hot = max(q.hot, up); q.p.y = lerp(floor + 0.02, floor + q.late, up) + sin(time * 9 + i) * 0.02 * up; q.q.slerp(turn.setFromEuler(new T.Euler(0, time * 2 + i, 0.1)), min(1, dt * 5));
        if (q.age > q.rest) { q.mode = 'home'; q.age = 0; if (random() < 0.16) audio.at(q.p, 'plate'); }
      } else if (q.mode === 'home') {
        q.age += dt; q.hot = 1; berth(q, axis, turn, q.size); d.copy(axis).sub(q.p); const far = d.length(), pace = min(21, 4 + q.age * 34) * dt; q.q.slerp(turn, min(1, dt * 8)); if (far <= pace + 0.1) { q.mode = 'worn'; q.hot = 1; continue; } q.p.addScaledVector(d, pace / far); if (target && touchMe && hypot(q.p.x - target.x, q.p.z - target.z) < 0.5 && q.p.y - target.y > 0.1 && q.p.y - target.y < 1.9) touchMe(q);
      }
      if (q.mode === 'lie' && q.age >= 0.4 && !q.hot && q.still) continue; q.still = q.mode === 'lie' && q.age >= 0.4 && !q.hot;
      if (out.away && q.mode === 'worn') { m4.makeScale(0, 0, 0); tags.setMatrixAt(i, m4); continue; }
      place(q, i); aName.array[i * 3 + 2] = q.hot;
    }
    tags.instanceMatrix.needsUpdate = aName.needsUpdate = true; out.worn = worn;
  }

  // ── The bell on the staff, and seven candles ───────────────────────────────
  function hook() { if (actor.held) actor.held.localToWorld(anchor.set(0, 1.42, 0.36)); else body.getWorldPosition(anchor).y += 3; }
  function dangle(dt) {
    hook(); const v = d.copy(bob).sub(swung).multiplyScalar(0.985); swung.copy(bob); bob.add(v); bob.y -= 11 * dt * dt; d.copy(bob).sub(anchor); const far = d.length() || 1; bob.copy(anchor).addScaledVector(d, 0.62 / far); d.copy(bob).sub(anchor).normalize();
    toller.position.copy(anchor); toller.quaternion.setFromUnitVectors(down, d); const swing = hypot(bob.x - swung.x, bob.z - swung.z) / max(dt, 1e-3); if ((ting -= dt) < 0 && swing > 2.4 && !out.hush) { ting = 0.45; audio.at(bob, 'handbell', min(0.4, swing * 0.05)); }
  }
  const o = new T.Object3D();
  function burn() {
    let k = 0; const flame = (x, y, z, size) => { o.position.set(x, y, z); o.rotation.set(0, time * 3 + k, 0); o.scale.set(size, size * (1 + 0.16 * sin(time * 13 + k * 2.1) + 0.1 * sin(time * 29 + k)), size); o.updateMatrix(); flames.setMatrixAt(k++, o.matrix); }, lit = 1 - out.dim;
    if (lit > 0.03) { hours.forEach((h, i) => { if (order.indexOf(i) < 7 - out.lit) return; a.set(sin(h) * 0.82, cos(h) * 0.82 + 0.2, 0); dial.localToWorld(a); flame(a.x, a.y, a.z, 1.1 * lit); }); flame(anchor.x + (bob.x - anchor.x) * 1.12, anchor.y + (bob.y - anchor.y) * 1.12 - 0.07, anchor.z + (bob.z - anchor.z) * 1.12, 2 * lit); }
    flames.count = k; flames.instanceMatrix.needsUpdate = true;
  }

  return Object.assign(out, {
    actor, plates, hang, light: bob,
    // `away`: only what has already been cut off him is left lying about.
    show(on) { const here = on && out.ready; actor.root.visible = here && !out.away; for (const m of parts) m.visible = here && !out.away; tags.visible = here; toller.visible &&= gone.value < 0.9; },
    // Wood and bronze at the end of his arm. `lean` is the angle between them.
    lean(v) { if (actor.held) actor.held.rotation.x = v; },
    get gone() { return gone.value; }, set gone(v) { gone.value = v; if (head) head.visible = v < 0.62; if (dial) dial.visible = v < 0.9; },
    // Names shaken loose, the nearest to the blow first.
    shed(count, from, push = 2.4) {
      const loose = plates.filter(q => q.mode === 'worn'); if (from) { for (const q of loose) q.age = q.p.distanceToSquared(from) + random() * 0.7; loose.sort((x, y) => x.age - y.age); } else loose.sort(() => random() - 0.5);
      body.getWorldPosition(b); for (const q of loose.slice(0, count)) { q.mode = 'fall'; q.still = false; q.v.set(q.p.x - b.x, 0, q.p.z - b.z).normalize().multiplyScalar(push * (0.4 + random() * 0.9)).add(d.set(random() - 0.5, 1 + random() * 2.2, random() - 0.5)); q.spin.set(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(26); q.hot = max(q.hot, 0.5); }
      if (count > 3) audio.plates(min(3, count / 6));
    },
    get fallen() { return plates.reduce((k, q) => k + (q.mode === 'lie' || q.mode === 'fall'), 0); },
    // Every one that has fallen gets up and goes back to him. The nearest first.
    call(hold = 1.1) { for (const q of plates) if (q.mode === 'lie' || q.mode === 'fall') { q.mode = 'rise'; q.age = 0; q.still = false; q.late = 0.7 + random() * 0.8; q.rest = hold + hypot(q.p.x - body.position.x, q.p.z - body.position.z) * 0.035 + random() * 0.2; } },
    sweep() { for (const q of plates) { q.mode = 'worn'; q.hot = 0; } },
    update(dt, target, touchMe) {
      if (!out.ready || !dt) return; time += dt; actor.root.updateMatrixWorld(true); capsules.length = 0; for (let i = 0; i < 6; i++) capsules.push(spare[i]); bodies(); pin();
      left = min(left + dt, 0.05); while (left > 1 / 62) { step(1 / 60); left -= 1 / 60; } sew(); fly(dt, target, touchMe); dangle(dt); burn();
      if (dial) { dial.localToWorld(a.set(0, 0.62, -0.05)); halo.value.set(a.x, a.y, a.z, 1.15 * out.lit * (1 - out.dim) * (0.95 + 0.05 * sin(time * 17))); }
      if (dial && out.dim < 0.5 && !touch && random() < dt * 2.4) { a.set(0.3 * (random() - 0.5), 1, 0); dial.localToWorld(a); fx.spark(a, 'ember', 1); }
    },
  });
}
const spare = Array.from({ length: 6 }, () => ({ a: new T.Vector3(), b: new T.Vector3(), ra: 0, rb: 0 }));
