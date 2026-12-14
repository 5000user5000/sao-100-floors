// 地形：高度場（碰撞與擺放共用）、地形網格、河道水面、樹林
// 座標換算：map.yaml (x 東, y 北, z 上) → three.js (X = x, Y = z, Z = -y)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const v3 = (x, y, z) => new THREE.Vector3(x, z, -y);
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

export function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- river query

export function makeRiverQuery(map) {
  const pts = map.river.polyline;
  return function query(x, y) {
    let best = Infinity, z = 0, w = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const dx = b.x - a.x, dy = b.y - a.y;
      const t = clamp(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy), 0, 1);
      const d = Math.hypot(x - (a.x + t * dx), y - (a.y + t * dy));
      if (d < best) { best = d; z = lerp(a.z, b.z, t); w = lerp(a.width_m, b.width_m, t); }
    }
    return { d: best, z, w };
  };
}

export function makeValleyFloor(map) {
  const prof = [...map.terrain.valley_profile].sort((a, b) => a.x - b.x);
  return function floorAt(x) {
    if (x <= prof[0].x) return prof[0].valley_floor_z;
    for (let i = 0; i < prof.length - 1; i++) {
      const a = prof[i], b = prof[i + 1];
      if (x <= b.x) return lerp(a.valley_floor_z, b.valley_floor_z, (x - a.x) / (b.x - a.x));
    }
    return prof[prof.length - 1].valley_floor_z;
  };
}

// ---------------------------------------------------------------- height field

export function buildHeightField(png, map, G = 513) {
  const R = map.dimensions.radius_m;
  const hm = map.terrain.heightmap;
  const zMin = hm.z_min_m, zMax = hm.z_max_m;
  const N = png.width;
  const cellSrc = (2 * R) / N;
  const src = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) src[i] = zMin + (png.data[i] / 65535) * (zMax - zMin);

  function sampleSrc(x, y) {
    const fx = (x + R) / cellSrc - 0.5, fy = (R - y) / cellSrc - 0.5;
    const c0 = clamp(Math.floor(fx), 0, N - 2), r0 = clamp(Math.floor(fy), 0, N - 2);
    const tx = clamp(fx - c0, 0, 1), ty = clamp(fy - r0, 0, 1);
    const a = src[r0 * N + c0], b = src[r0 * N + c0 + 1];
    const c = src[(r0 + 1) * N + c0], d = src[(r0 + 1) * N + c0 + 1];
    return lerp(lerp(a, b, tx), lerp(c, d, tx), ty);
  }

  const s = (2 * R) / (G - 1);
  const h = new Float32Array(G * G);
  for (let j = 0; j < G; j++) {
    for (let i = 0; i < G; i++) {
      let x = -R + i * s, y = R - j * s;
      const r = Math.hypot(x, y);
      if (r > R - 10) { x *= (R - 10) / r; y *= (R - 10) / r; } // 圓盤外的像素是虛空，取邊緣內側的值
      h[j * G + i] = sampleSrc(x, y);
    }
  }

  // 與網格三角形切法一致的高度查詢（角色腳底不會浮空或陷入）
  function heightAt(x, y) {
    const fx = clamp((x + R) / s, 0, G - 1.0001), fy = clamp((R - y) / s, 0, G - 1.0001);
    const i = Math.floor(fx), j = Math.floor(fy), tx = fx - i, ty = fy - j;
    const a = h[j * G + i], b = h[j * G + i + 1], c = h[(j + 1) * G + i], d = h[(j + 1) * G + i + 1];
    return tx + ty <= 1 ? a + (b - a) * tx + (c - a) * ty : d + (c - d) * (1 - tx) + (b - d) * (1 - ty);
  }

  // 沿折線把地形整平成可走的路面（寬度至少 1.5 格，否則 12 m 網格表現不出來）
  function carveRibbon(points, halfWidth) {
    const hw = Math.max(halfWidth, s * 0.75), blend = s * 1.5;
    for (let k = 0; k < points.length - 1; k++) {
      const a = points[k], b = points[k + 1];
      const dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy;
      const pad = hw + blend;
      const i0 = Math.max(0, Math.floor((Math.min(a.x, b.x) - pad + R) / s));
      const i1 = Math.min(G - 1, Math.ceil((Math.max(a.x, b.x) + pad + R) / s));
      const j0 = Math.max(0, Math.floor((R - Math.max(a.y, b.y) - pad) / s));
      const j1 = Math.min(G - 1, Math.ceil((R - Math.min(a.y, b.y) + pad) / s));
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          const x = -R + i * s, y = R - j * s;
          const t = clamp(((x - a.x) * dx + (y - a.y) * dy) / L2, 0, 1);
          const d = Math.hypot(x - (a.x + t * dx), y - (a.y + t * dy));
          if (d > pad) continue;
          const zr = lerp(a.floor_z, b.floor_z, t);
          const idx = j * G + i;
          h[idx] = d <= hw ? zr : lerp(zr, h[idx], smooth((d - hw) / blend));
        }
      }
    }
  }

  // 河床：保證水面在 12 m 網格上也看得到（窄峽谷段尤其需要）
  function carveRiver(rq) {
    for (let j = 0; j < G; j++) {
      for (let i = 0; i < G; i++) {
        const x = -R + i * s, y = R - j * s;
        const q = rq(x, y);
        const half = Math.max(q.w / 2, s * 0.75);
        const idx = j * G + i;
        if (q.d < half) h[idx] = Math.min(h[idx], q.z - 1.2);
        else if (q.d < half + s) h[idx] = Math.min(h[idx], lerp(q.z + 0.5, h[idx], smooth((q.d - half) / s)));
      }
    }
  }

  return { G, s, R, h, heightAt, carveRibbon, carveRiver };
}

// ---------------------------------------------------------------- terrain mesh

const TERRAIN_COLORS = {
  grass: new THREE.Color('#5b7034'),
  jungle: new THREE.Color('#34502a'),
  highland: new THREE.Color('#7d7356'),
  rock: new THREE.Color('#77726a'),
  sand: new THREE.Color('#9a8e72'),
  plateau: new THREE.Color('#8a8268'),
};

export function buildTerrainMesh(hf, map) {
  const { G, s, R, h } = hf;
  const rq = makeRiverQuery(map);
  const floorAt = makeValleyFloor(map);
  const pos = new Float32Array(G * G * 3);
  for (let j = 0; j < G; j++) {
    for (let i = 0; i < G; i++) {
      let x = -R + i * s, y = R - j * s;
      const r = Math.hypot(x, y);
      if (r > R) { x *= R / r; y *= R / r; }
      const k = (j * G + i) * 3;
      pos[k] = x; pos[k + 1] = h[j * G + i]; pos[k + 2] = -y;
    }
  }
  const idx = [];
  const inside = (i, j) => Math.hypot(-R + i * s, R - j * s) < R;
  for (let j = 0; j < G - 1; j++) {
    for (let i = 0; i < G - 1; i++) {
      if (!(inside(i, j) || inside(i + 1, j) || inside(i, j + 1) || inside(i + 1, j + 1))) continue;
      const a = j * G + i, b = a + 1, c = a + G, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();

  const nrm = geo.attributes.normal.array;
  const col = new Float32Array(G * G * 3);
  const rng = mulberry32(3838);
  const c = new THREE.Color();
  for (let v = 0; v < G * G; v++) {
    const x = pos[v * 3], z = pos[v * 3 + 1], y = -pos[v * 3 + 2];
    const slope = 1 - nrm[v * 3 + 1];
    const valleyRise = z - floorAt(x);
    c.copy(x > -900 && x < 700 && valleyRise < 30 ? TERRAIN_COLORS.jungle : TERRAIN_COLORS.grass);
    c.lerp(TERRAIN_COLORS.highland, smooth((valleyRise - 40) / 120));
    if (Math.hypot(x + 2415, y + 647) < 230 && z > 240) c.copy(TERRAIN_COLORS.plateau);
    const q = rq(x, y);
    if (q.d < q.w / 2 + 14 && z < q.z + 3) c.lerp(TERRAIN_COLORS.sand, 0.85);
    c.lerp(TERRAIN_COLORS.rock, smooth((slope - 0.18) / 0.25));
    const n = 0.9 + rng() * 0.2;
    col[v * 3] = c.r * n; col[v * 3 + 1] = c.g * n; col[v * 3 + 2] = c.b * n;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));

  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0 });
  // 世界座標細部雜訊：白盒近看時打破大面積純色
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vWPos;
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float dn = vn(vWPos.xz * 0.11) * 0.55 + vn(vWPos.xz * 0.6) * 0.3 + vn(vWPos.xz * 0.025) * 0.45;
diffuseColor.rgb *= 0.78 + 0.32 * dn;`);
  };
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  return mesh;
}

// ---------------------------------------------------------------- river surface

export function buildRiver(map) {
  const pts = map.river.polyline;
  const samples = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 15));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      samples.push({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: lerp(a.z, b.z, t), w: lerp(a.width_m, b.width_m, t) });
    }
  }
  const last = pts[pts.length - 1];
  samples.push({ x: last.x, y: last.y, z: last.z, w: last.width_m });
  const pos = [], idx = [];
  samples.forEach((p, i) => {
    const a = samples[Math.max(0, i - 1)], b = samples[Math.min(samples.length - 1, i + 1)];
    let tx = b.x - a.x, ty = b.y - a.y;
    const L = Math.hypot(tx, ty) || 1; tx /= L; ty /= L;
    const half = Math.max(p.w / 2, 9) * 1.1;
    const l = v3(p.x - ty * half, p.y + tx * half, p.z + 0.1);
    const r = v3(p.x + ty * half, p.y - tx * half, p.z + 0.1);
    pos.push(l.x, l.y, l.z, r.x, r.y, r.z);
    if (i > 0) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({
    color: '#3f6f86', roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.88,
    polygonOffset: true, polygonOffsetFactor: -2, side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

// ---------------------------------------------------------------- trees

function colored(geo, color) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const c = new THREE.Color(color);
  const arr = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < arr.length; i += 3) { arr[i] = c.r; arr[i + 1] = c.g; arr[i + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

function broadleafGeometry() {
  const trunk = new THREE.CylinderGeometry(0.014, 0.024, 0.6, 6).translate(0, 0.3, 0);
  const crown = new THREE.IcosahedronGeometry(0.2, 1).scale(1, 0.72, 1).translate(0, 0.72, 0);
  const crown2 = new THREE.IcosahedronGeometry(0.13, 1).scale(1, 0.8, 1).translate(0.09, 0.58, 0.05);
  return mergeGeometries([colored(trunk, '#5a4634'), colored(crown, '#3f5e2c'), colored(crown2, '#4a6a33')]);
}

function coniferGeometry() {
  const trunk = new THREE.CylinderGeometry(0.02, 0.03, 0.3, 6).translate(0, 0.15, 0);
  const cone = new THREE.ConeGeometry(0.2, 0.78, 8).translate(0, 0.6, 0);
  return mergeGeometries([colored(trunk, '#4d3c2c'), colored(cone, '#35482e')]);
}

export function buildTrees(map, hf) {
  const rng = mulberry32(38);
  const rq = makeRiverQuery(map);
  const floorAt = makeValleyFloor(map);
  const R = hf.R;
  const zones = Object.fromEntries(map.zones.map((z) => [z.id, z]));
  const keepOut = ['corycion', 'poros-village', 'hlidskjalf-plateau', 'temple-aeolus', 'temple-narcissus',
    'temple-arachne', 'temple-hephaestus', 'atlas-summit']
    .map((id) => zones[id]).filter((z) => z && z.center)
    .map((z) => ({ x: z.center.x, y: z.center.y, r: (z.radius_m || 60) + 30 }));

  const slopeAt = (x, y) => {
    const dx = hf.heightAt(x + 4, y) - hf.heightAt(x - 4, y);
    const dy = hf.heightAt(x, y + 4) - hf.heightAt(x, y - 4);
    return Math.hypot(dx, dy) / 8;
  };
  const broad = [], conifer = [];
  const scatter = (x0, x1, step, list, opts) => {
    for (let x = x0; x <= x1; x += step) {
      for (let y = -R; y <= R; y += step) {
        if (rng() < opts.skip) continue;
        const px = x + (rng() - 0.5) * step * 0.9, py = y + (rng() - 0.5) * step * 0.9;
        if (Math.hypot(px, py) > R - 40) continue;
        const z = hf.heightAt(px, py);
        const rise = z - floorAt(px);
        if (rise < opts.minRise || rise > opts.maxRise) continue;
        if (slopeAt(px, py) > opts.maxSlope) continue;
        const q = rq(px, py);
        if (q.d < q.w / 2 + 10) continue;
        if (keepOut.some((k) => Math.hypot(px - k.x, py - k.y) < k.r)) continue;
        if (opts.avoidPath && Math.abs(py) < 60 && px > 2150) continue;
        list.push({ x: px, y: py, z, H: opts.hMin + rng() * (opts.hMax - opts.hMin), k: 0.8 + rng() * 0.45, rot: rng() * Math.PI * 2, tint: 0.8 + rng() * 0.35 });
      }
    }
  };
  // 中段叢林：樹冠 40–60 m 的原始林
  scatter(-900, 700, 26, broad, { skip: 0.2, minRise: -5, maxRise: 30, maxSlope: 0.45, hMin: 38, hMax: 60 });
  // 河岸平原：稀疏小樹
  scatter(-2000, -900, 60, broad, { skip: 0.55, minRise: -5, maxRise: 25, maxSlope: 0.35, hMin: 9, hMax: 15 });
  // 東段峽谷：耐陡坡的樹
  scatter(700, 2250, 40, broad, { skip: 0.5, minRise: -5, maxRise: 40, maxSlope: 0.5, hMin: 12, hMax: 20, avoidPath: true });
  // 南北高地：針葉林
  scatter(-3100, 3100, 70, conifer, { skip: 0.45, minRise: 70, maxRise: 400, maxSlope: 0.4, hMin: 10, hMax: 18 });

  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true });
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), sc = new THREE.Vector3(), col = new THREE.Color();
  for (const [list, geo] of [[broad, broadleafGeometry()], [conifer, coniferGeometry()]]) {
    if (!list.length) continue;
    const inst = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((t, i) => {
      q4.setFromAxisAngle(new THREE.Vector3(0, 1, 0), t.rot);
      sc.set(t.H * t.k, t.H, t.H * t.k);
      m4.compose(v3(t.x, t.y, t.z - 0.5), q4, sc);
      inst.setMatrixAt(i, m4);
      inst.setColorAt(i, col.setScalar(t.tint));
    });
    inst.castShadow = true;
    inst.receiveShadow = true;
    group.add(inst);
  }
  group.userData.count = broad.length + conifer.length;
  return group;
}
