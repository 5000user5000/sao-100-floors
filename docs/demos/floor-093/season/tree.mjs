// 廣場的聖誕樹。松樹是全塔共用素材（docs/shared/winter-christmas-pack/，第 90 層層主 Km，CC BY-SA 4.0），燈、吊飾、星星、禮物是這一層做的。
// 城裡禁火，所以沒有蠟燭：掛的是城裡本來就有的花燈（吸過極光的櫻花瓣）與晶石，樹頂是一朵晶石櫻花。
import * as THREE from 'three';
import { at, instances, merge, V } from '../core/build.mjs';
import { atan2, clamp, cos, exp, floor, hash, hypot, lehmer, max, min, mix, PI, sin, smooth } from '../core/math.mjs';
import { twin } from '../core/twin.mjs';
import { TREE } from './show.mjs';

const TALL = TREE.tall;

/* ---------- 讀共用的松樹 ---------- */
// 只拿形狀、底色與法線。貼圖原本是 2048，直接縮著解開；第三張（粗糙度）用不到，不解
async function loadPine(size) {
  const r = await fetch(new URL('../../../shared/winter-christmas-pack/props/f090_alpine_pine_wide_lod1.glb', import.meta.url));
  if (!r.ok) throw new Error(`${r.status} 共用的松樹`);
  const data = await r.arrayBuffer(),
    head = new DataView(data),
    long = head.getUint32(12, true),
    doc = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 20, long))),
    base = 28 + long,
    view = i => {
      const v = doc.bufferViews[i];
      return [base + (v.byteOffset ?? 0), v.byteLength];
    },
    read = (i, Type, n) => {
      const a = doc.accessors[i],
        v = doc.bufferViews[a.bufferView];
      if (v.byteStride && v.byteStride !== n * Type.BYTES_PER_ELEMENT) throw new Error('松樹的格式變了：資料交錯排列');
      const from = base + (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
      return new Type(data.slice(from, from + a.count * n * Type.BYTES_PER_ELEMENT));
    },
    part = doc.meshes[0].primitives[0],
    g = new THREE.BufferGeometry(),
    m = doc.materials[part.material ?? 0];
  for (const [name, key, n] of [
    ['position', 'POSITION', 3],
    ['normal', 'NORMAL', 3],
    ['uv', 'TEXCOORD_0', 2],
  ])
    g.setAttribute(name, new THREE.BufferAttribute(read(part.attributes[key], Float32Array, n), n));
  g.setIndex(
    new THREE.BufferAttribute(
      read(part.indices, doc.accessors[part.indices].componentType === 5125 ? Uint32Array : Uint16Array, 1),
      1,
    ),
  );
  const picture = async (slot, srgb) => {
    const t = doc.textures[slot.index],
      image = doc.images[t.extensions?.EXT_texture_webp?.source ?? t.source],
      [from, len] = view(image.bufferView),
      blob = new Blob([new Uint8Array(data, from, len)], { type: image.mimeType }),
      bitmap = await createImageBitmap(blob, { resizeWidth: size, resizeHeight: size, resizeQuality: 'high' }).catch(() =>
        createImageBitmap(blob),
      ),
      map = new THREE.Texture(bitmap);
    map.flipY = false;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    if (srgb) map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    map.needsUpdate = true;
    return map;
  };
  const [map, normalMap] = await Promise.all([picture(m.pbrMetallicRoughness.baseColorTexture, true), picture(m.normalTexture)]);
  return { g: g.scale(TALL, TALL, TALL), map, normalMap };
}

/* ---------- 樹的外緣 ---------- */
// 每個高度、每個方向，枝條伸到多遠。燈和吊飾照這張表掛在枝條末端，不會浮在半空
const ROWS = 56,
  WAYS = 40;
function outline(g) {
  const p = g.attributes.position,
    far = new Float32Array(ROWS * WAYS);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      row = min(ROWS - 1, floor((p.getY(i) / TALL) * ROWS)),
      way = floor(((atan2(x, z) / PI / 2 + 1) % 1) * WAYS) % WAYS,
      j = max(0, row) * WAYS + way;
    far[j] = max(far[j], hypot(x, z));
  }
  // 沒有頂點的格子向左右借
  return (y, a) => {
    const row = clamp(floor((y / TALL) * ROWS), 0, ROWS - 1),
      way = floor(((a / PI / 2 + 2) % 1) * WAYS);
    let best = 0;
    for (const [r, w, k] of [
      [0, 0, 1],
      [0, 1, 0.97],
      [0, -1, 0.97],
      [1, 0, 0.98],
      [-1, 0, 0.98],
    ]) {
      const q = clamp(row + r, 0, ROWS - 1) * WAYS + ((way + w + WAYS) % WAYS);
      best = max(best, far[q] * k);
    }
    return best;
  };
}

/* ---------- 花燈：五片花瓣，花心最亮 ---------- */
function lampShape(r) {
  const P = [0, 0, r * 0.16],
    C = [1, 0.96, 0.98],
    I = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * PI * 2 + PI / 2;
    for (const [b, k, z, c] of [
      [-0.5, 0.7, 0.16, 0.62],
      [-0.17, 1, 0.3, 0.42],
      [0, 0.84, 0.22, 0.55],
      [0.17, 1, 0.3, 0.42],
      [0.5, 0.7, 0.16, 0.62],
    ]) {
      P.push(cos(a + b) * r * k, sin(a + b) * r * k, z * r);
      C.push(1, 0.42 + 0.4 * c, 0.62 + 0.28 * c);
    }
    const o = 1 + i * 5;
    I.push(0, o, o + 1, 0, o + 1, o + 2, 0, o + 2, o + 3, 0, o + 3, o + 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setIndex(I);
  return g;
}
// 發光的東西共用：照高度由下往上亮，亮了之後各自輕輕閃。uLit 是亮到多高（公尺）
const GATE = `uniform float uLit, uT; float on(float y, float seed){ float k = smoothstep(y - .1, y + .35, uLit); return k * (1. + 1.4 * exp(-pow((uLit - y - .5) * 1.6, 2.)) * step(uLit, ${TALL.toFixed(1)} + 1.)) * (.84 + .16 * sin(uT * (1.1 + seed * 1.7) + seed * 40.)); }`;
function glowing(side = THREE.DoubleSide) {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, side });
  return (uLit, uT) => {
    m.onBeforeCompile = q => {
      Object.assign(q.uniforms, { uLit, uT });
      q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying float vOn; ' + GATE).replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
          #ifdef USE_INSTANCING
            vOn = on(instanceMatrix[3].y, fract(instanceMatrix[3].x * 7.31 + instanceMatrix[3].z * 3.17));
          #else
            vOn = on(${TALL.toFixed(1)}, .3);
          #endif`,
      );
      q.fragmentShader = q.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vOn;')
        .replace('#include <opaque_fragment>', 'outgoingLight *= mix(.13, 1.5, vOn);\n#include <opaque_fragment>');
    };
    m.customProgramCacheKey = () => 'xmas-glow';
    return m;
  };
}
// 光暈：一次畫完。list：[x, y, z, 半徑, 顏色, 亮度]
function haloes(list, uLit, uT, name) {
  const g = new THREE.InstancedBufferGeometry(),
    q = new THREE.PlaneGeometry(2, 2),
    c = new THREE.Color();
  g.index = q.index;
  g.attributes.position = q.attributes.position;
  g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(l => l.slice(0, 4))), 4));
  g.setAttribute(
    'aC',
    new THREE.InstancedBufferAttribute(
      new Float32Array(
        list.flatMap(l => {
          c.set(l[4]);
          return [c.r * l[5], c.g * l[5], c.b * l[5]];
        }),
      ),
      3,
    ),
  );
  g.instanceCount = list.length;
  const o = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uLit, uT },
      vertexShader: `attribute vec4 aP; attribute vec3 aC; varying vec3 vC; varying vec2 vP; ${GATE}
        void main(){ vP = position.xy; vC = aC * on(aP.y, fract(aP.x * 7.31 + aP.z * 3.17)); vec4 v = modelViewMatrix * vec4(aP.xyz, 1.); v.z += aP.w * .3 + .12; v.xy += position.xy * aP.w * (vC == vec3(0.) ? 0. : 1.); vC *= smoothstep(260., 40., -v.z); gl_Position = projectionMatrix * v; }`,
      fragmentShader:
        'varying vec3 vC; varying vec2 vP; void main(){ float r = length(vP); if (r > 1.) discard; float k = 1. - r; gl_FragColor = vec4(vC * (k * k * k * .5 + exp(-r * 10.) * .8), 1.); }',
    }),
  );
  o.name = name;
  o.frustumCulled = false;
  o.renderOrder = 3;
  return o;
}

/* ---------- 樹頂的晶石櫻花 ---------- */
function crown(r) {
  const P = [],
    C = [],
    face = (a, b, c, k) => {
      P.push(...a, ...b, ...c);
      for (let i = 0; i < 3; i++) C.push(k, k * mix(0.74, 0.95, k), k * mix(0.86, 1, k));
    };
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * PI * 2 + PI / 2,
      pt = (b, k, z = 0) => [cos(a + b) * r * k, sin(a + b) * r * k, z];
    for (const z of [r * 0.24, -r * 0.24]) {
      const mid = pt(0, 0.52, z * 0.9),
        o = [0, 0, z],
        rim = [pt(-0.63, 0.42), pt(-0.36, 0.86), pt(-0.13, 1.02), pt(0, 0.84), pt(0.13, 1.02), pt(0.36, 0.86), pt(0.63, 0.42)];
      face(o, rim[0], mid, 0.92);
      face(o, mid, rim[6], 1);
      for (let j = 0; j < 6; j++) face(mid, rim[j], rim[j + 1], [0.7, 0.86, 0.62, 0.74, 0.95, 0.8][j]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  return g;
}

/* ---------- 禮物盒 ---------- */
// 貼圖 atlas.webp：左下四格是包裝紙，右下留白給緞帶。做成一件一件的形狀，樹下那堆與從雪橇落下的共用
const SILK = ['#d9c48a', '#e9eefc', '#a3203c', '#f0a9c4'];
export function giftShape(wrap, { w = 1, h = 0.8, d = 1 } = {}) {
  const box = new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0),
    uv = box.attributes.uv,
    u0 = (wrap % 2) * 0.25,
    v0 = wrap < 2 ? 0.25 : 0;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + 0.004 + uv.getX(i) * 0.242, v0 + 0.004 + uv.getY(i) * 0.242);
  const parts = [
      { g: new THREE.BoxGeometry(w * 1.02, h * 1.015, d * 0.15).translate(0, h / 2, 0) },
      { g: new THREE.BoxGeometry(w * 0.15, h * 1.02, d * 1.02).translate(0, h / 2, 0) },
    ],
    loop = new THREE.TorusGeometry(0.17 * w, 0.04 * w, 4, 9).scale(1.25, 0.85, 1);
  for (const s of [-1, 1]) parts.push({ g: loop.clone(), m: at(s * 0.17 * w, h + 0.09 * w, 0, 0, 0, s * 0.42) });
  parts.push({ g: new THREE.IcosahedronGeometry(0.07 * w, 0).translate(0, h + 0.06 * w, 0) });
  for (const p of parts) {
    const q = p.g.attributes.uv;
    for (let i = 0; i < q.count; i++) q.setXY(i, 0.75, 0.25);
    p.c = SILK[wrap];
  }
  return merge([{ g: box, c: '#ffffff' }, ...parts]);
}

// 包裝紙與漆面。glow：自己亮幾成，乘上本來的顏色：夜裡才看得出花色
export function paperOf(atlas, env, glow, o = {}) {
  const m = new THREE.MeshStandardMaterial({
    map: atlas, vertexColors: true, roughness: 0.55, metalness: 0.05, envMap: env, ...o,
  });
  m.onBeforeCompile = q => {
    q.fragmentShader = q.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * ${glow.toFixed(3)};`,
    );
  };
  m.customProgramCacheKey = () => 'xmas-paper' + glow;
  return m;
}

/* ---------- 組起來 ---------- */
export async function createTree({ mats, env, atlas, low = false }) {
  const pine = await loadPine(1024),
    root = new THREE.Group(),
    uLit = { value: -1 },
    { uT } = mats,
    reach = outline(pine.g),
    rnd = lehmer(931224),
    lamps = [],
    halo = [],
    balls = [],
    gems = [],
    lift = 0.94;
  root.name = 'xmas-tree';
  root.position.set(TREE.x, 0, TREE.z);
  // 花燈繞著樹往上排九圈，越往上越小；燈面朝外、微微朝下，站在樹下看得到
  const N = 168;
  for (let i = 0; i < N; i++) {
    const k = i / N,
      y = mix(2.05, TALL * 0.945, 1 - (1 - k) ** 1.45) + (hash(i, 2) - 0.5) * 0.3,
      a = i * 2.39996 + (hash(i, 5) - 0.5) * 0.2,
      r = reach(y, a) * lift;
    if (r < 0.16) continue;
    const s = mix(1.2, 0.62, y / TALL) * (0.86 + 0.28 * hash(i, 7)),
      x = sin(a) * r,
      z = cos(a) * r;
    lamps.push(at(x, y, z, 0.24, a, hash(i, 9) * 1.2, V(s, s, s)));
    halo.push([x, y, z, 0.62 * s, i % 6 === 0 ? '#ffd9ea' : '#ff8fbe', 0.62]);
  }
  // 串燈：細小的光點順著一條往上繞的線，冰青、淡粉、白輪流
  const M = low ? 300 : 460;
  for (let i = 0; i < M; i++) {
    const k = i / M,
      y = mix(1.7, TALL * 0.96, 1 - (1 - k) ** 1.6),
      a = k * PI * 2 * 11,
      r = reach(y, a) * 0.9 + 0.05;
    halo.push([sin(a) * r, y - 0.1 * sin(k * 300), cos(a) * r, 0.17, ['#bfe6ff', '#ffd3e6', '#ffffff'][i % 3], 0.95]);
  }
  for (let i = 0; i < 64; i++) {
    const y = mix(1.9, TALL * 0.9, 1 - (1 - rnd()) ** 1.4),
      a = rnd() * PI * 2,
      r = reach(y, a) * 0.93,
      s = mix(0.19, 0.1, y / TALL);
    balls.push([at(sin(a) * r, y - 0.2, cos(a) * r, 0, 0, 0, s), ['#a01a38', '#c8d4ea', '#22479c', '#a01a38'][i % 4]]);
  }
  for (let i = 0; i < 46; i++) {
    const y = mix(1.9, TALL * 0.92, 1 - (1 - rnd()) ** 1.3),
      a = rnd() * PI * 2,
      r = reach(y, a) * 0.95,
      s = mix(0.17, 0.09, y / TALL);
    gems.push(at(sin(a) * r, y - 0.26, cos(a) * r, 0, a, 0, V(s, s * 2.1, s)));
    halo.push([sin(a) * r, y - 0.26, cos(a) * r, 0.42, '#7fd4ff', 0.42]);
  }
  // 樹頂
  const top = TALL + 0.42;
  halo.push([0, top, 0, 3.4, '#ff9fcb', 0.62], [0, top, 0, 1.5, '#fff0f7', 0.9]);

  // 燈光映在枝葉與雪上：先算好存在點上。每一點只看附近的燈
  {
    const p = pine.g.attributes.position,
      glow = new Float32Array(p.count * 3),
      spots = halo.slice(0, lamps.length);
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
      let k = 0;
      for (const [a, b, c] of spots) {
        const dy = b - y;
        if (dy > 1.4 || dy < -1.4) continue;
        const d2 = (a - x) ** 2 + dy * dy + (c - z) ** 2;
        if (d2 < 2) k += exp(-d2 * 3.2);
      }
      const t = min(1.5, k);
      glow.set([t, t * 0.4, t * 0.62], i * 3);
    }
    pine.g.setAttribute('aGlow', new THREE.BufferAttribute(glow, 3));
  }
  const bark = new THREE.MeshStandardMaterial({
    map: pine.map, normalMap: pine.normalMap, roughness: 0.92, metalness: 0, envMap: env, envMapIntensity: 0.7,
  });
  bark.onBeforeCompile = q => {
    Object.assign(q.uniforms, { uLit, uT });
    q.vertexShader = q.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aGlow; varying vec3 vGlow; ' + GATE)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow * on(position.y, .5);');
    q.fragmentShader = q.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGlow;')
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vGlow * (.05 + diffuseColor.rgb) * .62;',
      );
  };
  bark.customProgramCacheKey = () => 'xmas-pine';
  const fir = new THREE.Mesh(pine.g, mats.seeThrough(bark));
  fir.name = 'xmas-pine';
  root.add(fir);

  const lit = glowing()(uLit, uT);
  root.add(instances(lampShape(0.27), lit, lamps, 'xmas-lamps'));
  {
    const o = instances(
      new THREE.IcosahedronGeometry(1, 1),
      new THREE.MeshStandardMaterial({ metalness: 0.9, roughness: 0.22, envMap: env, envMapIntensity: 2.4 }),
      balls.map(b => b[0]),
      'xmas-balls',
    );
    balls.forEach((b, i) => o.setColorAt(i, new THREE.Color(b[1])));
    root.add(o);
  }
  {
    const g = new THREE.OctahedronGeometry(1),
      n = g.attributes.position.count,
      c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.set(floor(i / 3) % 2 ? [0.5, 0.86, 1] : [0.26, 0.66, 0.95], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    root.add(instances(g, lit, gems, 'xmas-gems'));
  }
  const star = new THREE.Mesh(crown(0.95), twin(lit)); // 燈與吊飾是實例網格
  star.name = 'xmas-star';
  star.position.y = top;
  root.add(star, haloes(halo, uLit, uT, 'xmas-haloes'));

  // 樹腳的雪堆與一開始就在的禮物
  {
    const rows = 6,
      around = 40,
      P = [0, 0.5, 0],
      I = [];
    for (let j = 1; j <= rows; j++)
      for (let i = 0; i < around; i++) {
        const a = (i / around) * PI * 2,
          k = j / rows,
          r = k * (3.5 + 0.55 * sin(a * 3 + 1) + 0.3 * sin(a * 7));
        P.push(sin(a) * r, 0.03 + 0.46 * (1 - smooth(k)) * (0.8 + 0.4 * hash(i % 9, j)), cos(a) * r);
      }
    for (let i = 0; i < around; i++) I.push(0, 1 + i, 1 + ((i + 1) % around));
    for (let j = 0; j < rows - 1; j++)
      for (let i = 0; i < around; i++) {
        const a = 1 + j * around + i,
          b = 1 + j * around + ((i + 1) % around);
        I.push(a, a + around, b, b, a + around, b + around);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setIndex(I);
    g.computeVertexNormals();
    const o = new THREE.Mesh(g, mats.std('#aebbdc', { roughness: 0.95, emissive: '#3a2036', emissiveIntensity: 0 }));
    o.name = 'xmas-snow';
    root.add(o);
    root.userData.snow = o.material;
  }
  const pile = [
      [1.25, 2.15, 1.05, 0],
      [-1.35, 2.05, 0.9, 1],
      [0.1, 2.65, 0.8, 2],
      [-0.55, 2.9, 0.5, 3],
      [2.25, 1.35, 0.72, 3],
      [-2.3, 1.2, 0.8, 0],
      [0.95, 2.95, 0.46, 1],
      [-2.0, 2.0, 0.5, 2],
      [2.6, 0.35, 0.6, 1],
      [-2.75, 0.1, 0.62, 3],
      [1.9, 2.3, 0.44, 2],
    ].map(([x, z, s, wrap], i) => ({
      g: giftShape(wrap, { w: 1, h: 0.62 + 0.34 * hash(i, 4), d: 0.8 + 0.3 * hash(i, 6) }),
      m: at(x, 0.08 + 0.2 * exp(-hypot(x, z) * 0.6), z, 0, hash(i, 8) * 3, 0, s),
    })),
    paper = paperOf(atlas, env, 0.1),
    gifts = new THREE.Mesh(merge(pile), paper);
  gifts.name = 'xmas-gifts';
  root.add(gifts);

  // 地上的光：樹腳一圈粉光，加上冰面映出來的一道倒影，永遠朝著鏡頭
  const sheen = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2).translate(0, 0, 0.5),
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3,
      polygonOffsetUnits: -6, uniforms: { uLit, uT },
      vertexShader:
        'varying vec2 vP; varying vec3 vW; void main(){ vP = vec2(position.x * 2., position.z); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `uniform float uLit, uT; varying vec2 vP; varying vec3 vW; float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1.)), f.x), f.y); }
        void main(){ float side = abs(vP.x) / (1. - .55 * vP.y), body = smoothstep(1., .1, side) * smoothstep(1., .1, vP.y) * smoothstep(0., .1, vP.y);
          float ripple = n(vec2(vP.x * 7., vP.y * 26. - uT * .22)) * .6 + n(vW.xz * 2.6) * .7; vec3 c = mix(vec3(1., .42, .68), vec3(.45, .72, 1.), smoothstep(.45, .9, n(vec2(vP.x * 4., vP.y * 9.))));
          gl_FragColor = vec4(c * body * ripple * ripple * .34 * smoothstep(0., 14., uLit), 1.); }`,
    }),
  );
  sheen.name = 'xmas-sheen';
  sheen.position.y = 0.06;
  sheen.scale.set(7.4, 1, 19);
  root.add(sheen);
  const pool = new THREE.Mesh(
    new THREE.CircleGeometry(11, 40).rotateX(-PI / 2),
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2,
      polygonOffsetUnits: -4, uniforms: { uLit },
      vertexShader:
        'varying vec2 vP; void main(){ vP = position.xz / 11.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader:
        'uniform float uLit; varying vec2 vP; void main(){ float k = 1. - length(vP); gl_FragColor = vec4(vec3(1., .46, .72) * k * k * .34 * smoothstep(0., 9., uLit), 1.); }',
    }),
  );
  pool.position.y = 0.05;
  pool.name = 'xmas-pool';
  root.add(pool);

  return {
    root,
    paper,
    // k：燈亮到樹的幾成，1 是整棵加星星
    light(k) {
      uLit.value = k <= 0 ? -1 : k * (TALL + 1.6);
      root.userData.snow.emissiveIntensity = 0.55 * smooth(k * 1.6);
    },
    update(clock, camera) {
      star.rotation.y = clock * 0.5;
      const dx = camera.position.x - TREE.x,
        dz = camera.position.z - TREE.z;
      sheen.rotation.y = atan2(dx, dz);
    },
  };
}
