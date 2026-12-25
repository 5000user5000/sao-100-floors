// SAO 100 Floors — Floor 003：居民與玩家路人（MIT）
// 五個共用 NPC 模型（docs/shared/models，CC BY-SA 4.0）減面後，用全塔共用 rig-loader（S03）自動綁骨。
// 同一個模型靠「依綁定位置限定範圍的換色」＋體型微調＋小配件，做出規格裡的歐文、拉姆、托爾、瑪蒂達等人。
// 載入失敗或尚未載入時，回退本層原本的程序人形，任務照常可玩。
import * as THREE from 'three';
import * as ART from './art.js?v=8';
import { buildAutoSkinnedHumanoid } from '../../shared/models/rig-loader.js?v=1';

const V = (x, y, z) => new THREE.Vector3(x, y, z), C = (h) => new THREE.Color(h);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), hash = (n) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const URLS = { guard: './models/npc_guard_f003.glb', smith: './models/npc_smith_f003.glb', merchant: './models/npc_merchant_f003.glb', ranger: './models/npc_ranger_f003.glb', knight: './models/npc_light_knight_f003.glb' };
export function setPeopleUrls(o) { Object.assign(URLS, o); }

// ------------------------------------------------------------------ 換色：最多 10 條規則、邊界柔化；每條＝來源色（比對色度）→ 目標色，限定綁定姿勢高度範圍
const RULES = 10;
const recolor = (rules) => {
  const from = [], to = [], box = [], side = [];
  for (let i = 0; i < RULES; i++) { const r = rules[i]; if (!r) { from.push(new THREE.Vector4(0, 0, 0, 0)); to.push(new THREE.Vector4()); box.push(new THREE.Vector4(1, -1, 0, 0)); side.push(new THREE.Vector4()); continue; }
    const f = C(r.from), t = C(r.to), L = f.r * 0.3 + f.g * 0.59 + f.b * 0.11; from.push(new THREE.Vector4(f.r, f.g, f.b, Math.max(0.004, L))); to.push(new THREE.Vector4(t.r, t.g, t.b, r.tol ?? 0.35)); box.push(new THREE.Vector4(r.y0 ?? -1, r.y1 ?? 9, r.z0 ?? -9, r.z1 ?? 9)); side.push(new THREE.Vector4(r.x0 ?? -9, r.x1 ?? 9, r.l0 ?? 0, r.l1 ?? 9)); }
  return (sh) => {
    Object.assign(sh.uniforms, { uRf: { value: from }, uRt: { value: to }, uRb: { value: box }, uRs: { value: side } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBind;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vBind = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vBind; uniform vec4 uRf[${RULES}]; uniform vec4 uRt[${RULES}]; uniform vec4 uRb[${RULES}]; uniform vec4 uRs[${RULES}];`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        { vec3 rc = diffuseColor.rgb; float rl = dot( rc, vec3( 0.3, 0.59, 0.11 ) );
          for ( int i = 0; i < ${RULES}; i ++ ) { if ( uRf[ i ].w <= 0.0 || vBind.y < uRb[ i ].x || vBind.y > uRb[ i ].y || vBind.z < uRb[ i ].z || vBind.z > uRb[ i ].w || vBind.x < uRs[ i ].x || vBind.x > uRs[ i ].y ) continue;
            vec3 a = rc / ( rl + 0.012 ), b = uRf[ i ].rgb / ( uRf[ i ].w + 0.012 ); float e = 0.012, bx = smoothstep( uRb[ i ].x, uRb[ i ].x + e, vBind.y ) * ( 1.0 - smoothstep( uRb[ i ].y - e, uRb[ i ].y, vBind.y ) ) * smoothstep( uRs[ i ].x, uRs[ i ].x + e, vBind.x ) * ( 1.0 - smoothstep( uRs[ i ].y - e, uRs[ i ].y, vBind.x ) ) * smoothstep( uRb[ i ].z, uRb[ i ].z + e, vBind.z ) * ( 1.0 - smoothstep( uRb[ i ].w - e, uRb[ i ].w, vBind.z ) );
            float k = bx * ( 1.0 - smoothstep( uRt[ i ].w * 0.7, uRt[ i ].w, distance( a, b ) ) ) * ( 1.0 - smoothstep( uRs[ i ].w * 0.8, uRs[ i ].w, rl ) ) * smoothstep( uRs[ i ].z * 0.8 - 0.001, uRs[ i ].z + 0.001, rl );
            diffuseColor.rgb = mix( diffuseColor.rgb, uRt[ i ].rgb * clamp( rl / uRf[ i ].w, 0.18, 2.4 ), k ); } }`);
  };
};

// 樹冠底下很暗，臉在陰影裡會看不清楚：補一點與底色相同的微光
const fill = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * 0.13;'); };
// ------------------------------------------------------------------ 小配件（頂點色，合併成一個網格掛在骨頭上）
const M4 = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), typeof s === 'number' ? V(s, s, s) : V(...s));
const accMat = (metal = 0.1, rough = 0.75) => ART.patchMat(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: metal, roughness: rough }), 'npcacc', []);
function glasses(b, f) { const dx = 0.034, y = f.y, z = Math.max(f.front(f.x - dx - 0.012, y), f.front(f.x + dx + 0.012, y), f.front(f.x - dx, y - 0.014), f.front(f.x + dx, y - 0.014), f.front(f.x, y - 0.004) - 0.004) + 0.006; // 圓框眼鏡：鏡框、鼻樑、鏡腳；深度取自臉部表面
  for (const s of [-1, 1]) { b.add(new THREE.TorusGeometry(0.0235, 0.0021, 6, 24), 0xa8823e, M4(f.x + s * dx, y, z)); b.add(new THREE.CylinderGeometry(0.0016, 0.0016, 0.1, 5), 0xa8823e, M4(f.x + s * (dx + 0.0275), y + 0.003, z - 0.048, Math.PI / 2, 0, s * 0.12)); }
  b.add(new THREE.TorusGeometry(0.0108, 0.0019, 5, 10, Math.PI), 0xa8823e, M4(f.x, y + 0.004, z + 0.002)); }
function beard(b, f, { color = 0xb9b3a8, len = 0.09, full = 1 } = {}) { // 分束鬍鬚：髮根貼在下顎表面
  const alt = C(color).multiplyScalar(0.84).getHex();
  for (let row = 0; row < 3; row++) for (let k = 0; k < 15; k++) { const u = (k - 7 + row * 0.5) / 7.5, x = f.x + u * 0.052, y = f.chin + 0.006 + row * 0.009 + u * u * 0.036 + hash(k + row * 9) * 0.003, z = f.front(x, y); if (z < -0.5) continue; const L = len * (1 - u * u * 0.55) * (0.8 + hash(k * 2.3 + row) * 0.3) * [1, 0.85, 0.6][row];
    b.add(ART.organicTube([V(x, y, z - 0.004), V(x, y - L * 0.32, z + 0.009 + row * 0.003), V(f.x + (x - f.x) * 0.6 + (hash(k + 5) - 0.5) * 0.008, y - L, z - 0.004)], (t) => 0.0105 * full * Math.sin(Math.min(1, 0.32 + t * 0.95) * Math.PI) ** 0.7 + 0.0012, { radial: 6, seg: 6, bump: 0 }), (k + row) % 2 ? color : alt); }
  for (const s of [-1, 1]) { const P = [[0.004, 0.05], [0.02, 0.047], [0.038, 0.034]].map(([x, y]) => V(f.x + s * x, f.chin + y - 0.004, f.front(f.x + s * x, f.chin + y - 0.004) + 0.005)); b.add(ART.organicTube(P, (t) => 0.0085 * full * (1 - t * 0.75), { radial: 6, seg: 6, bump: 0 }), color); } }
function compass(b) { b.add(new THREE.CylinderGeometry(0.004, 0.0015, 0.15, 6), 0xc8a24c, M4(0.022, 0, 0, 0, 0, 0.28)); b.add(new THREE.CylinderGeometry(0.004, 0.0015, 0.15, 6), 0xc8a24c, M4(-0.022, 0, 0, 0, 0, -0.28)); b.add(new THREE.SphereGeometry(0.009, 8, 6), 0xe0c06c, M4(0, 0.074, 0)); b.add(new THREE.CylinderGeometry(0.004, 0.004, 0.025, 6), 0xe0c06c, M4(0, 0.09, 0)); }
function mapRoll(b, m) { b.add(new THREE.CylinderGeometry(0.036, 0.036, 0.52, 12), 0x5d5946, m); for (const y of [-0.17, 0.17]) b.add(new THREE.CylinderGeometry(0.0375, 0.0375, 0.022, 12), 0x3a2a1c, m.clone().multiply(M4(0, y, 0))); for (const y of [-0.262, 0.262]) b.add(new THREE.CylinderGeometry(0.026, 0.026, 0.01, 12), 0xd9ccb0, m.clone().multiply(M4(0, y, 0))); }
function hammer(b) { b.add(new THREE.CylinderGeometry(0.013, 0.016, 0.36, 8), 0x7a5a3a, M4(0, 0.06, 0)); b.add(new THREE.BoxGeometry(0.06, 0.062, 0.13), 0x5c6066, M4(0, 0.25, 0.005)); b.add(new THREE.BoxGeometry(0.066, 0.03, 0.03), 0x8a9098, M4(0, 0.25, 0.075)); }
function ropeCoil(b, m, n = 5, r = 0.15) { for (let i = 0; i < n; i++) b.add(new THREE.TorusGeometry(r + (i % 2) * 0.012, 0.0135, 6, 26), i % 2 ? 0xb99f72 : 0xa88d61, m.clone().multiply(M4(0, 0, (i - n / 2) * 0.021, 0, 0, i * 0.7))); }
function elfEars(b, f, skin) { const z = f.front(f.x, f.y); for (const s of [-1, 1]) b.add(ART.organicTube([V(f.x + s * 0.066, f.y - 0.008, z - 0.082), V(f.x + s * 0.092, f.y + 0.01, z - 0.092), V(f.x + s * 0.134, f.y + 0.046, z - 0.112)], (t) => 0.0185 * (1 - t * 0.9), { radial: 6, seg: 8, bump: 0 }).scale(1, 1, 0.8), skin); }

// ------------------------------------------------------------------ 角色表。face＝相對頭骨的臉部位置（公尺，1.0 比例）；role 對應 rig-loader 的體型參數
const HAIR_BROWN = 0x6e4524, MAROON = 0x5e1a28, TEAL = 0x1f4a52;
const CAST = {
  clerk: { base: 'guard', h: 1.8, role: 'npc_male' },
  ram: { base: 'guard', h: 1.82, role: 'npc_male', wide: 1.2, arms: 1.42, noFeather: true, hunch: 0.05, tint: [{ from: MAROON, to: 0x43352a, tol: 0.95 }, { from: 0x8c654b, to: 0x57524c, tol: 0.62, y0: 0.855, l1: 0.34 }, { from: 0xe9c6af, to: 0xb39d8f, tol: 0.5, y0: 0.81, y1: 0.864, z0: 0.02, l0: 0.24 }], wrap: true, rope: true },
  tor: { base: 'guard', h: 1.74, role: 'npc_male', wide: 0.95, noFeather: true, tint: [{ from: MAROON, to: 0x34463f, tol: 0.95 }, { from: 0x8c654b, to: 0x5d3a24, tol: 0.62, y0: 0.855, l1: 0.34 }], sketch: true },
  owen: { base: 'merchant', h: 1.68, role: 'npc_male', hunch: 0.22, tint: [{ from: TEAL, to: 0x57503f, tol: 0.8 }, { from: 0x4d3f2a, to: 0x8d887e, tol: 0.8, y0: 0.86, z0: 0.02, l1: 0.3 }, { from: 0x4b3a1c, to: 0x4a4438, tol: 0.5 }], glasses: true, beard: { color: 0xb5afa4, len: 0.1 }, compass: true, roll: true },
  crystal: { base: 'merchant', h: 1.72, role: 'npc_male' },
  smith: { base: 'smith', h: 1.66, role: 'npc_blacksmith', tint: [{ from: 0xe8dfcf, to: 0x7a5233, tol: 0.5, y0: 0.27, y1: 0.635, x0: -0.17, x1: 0.17, z0: 0.02 }], hammer: true },
  matilda: { base: 'smith', h: 1.67, role: 'npc_blacksmith', noBun: true, tint: [{ from: 0x2f5a3c, to: 0x3a4450, tol: 0.75 }, { from: 0x9a846d, to: 0x6d4338, tol: 0.5, y0: 0.776, y1: 0.87, x0: 0.034, l1: 0.72 }, { from: 0x9a846d, to: 0x6d4338, tol: 0.5, y0: 0.776, y1: 0.87, x1: -0.034, l1: 0.72 }, { from: 0x9a846d, to: 0x6d4338, tol: 0.5, y0: 0.782, y1: 0.812, x0: -0.045, x1: 0.045, z0: 0, l1: 0.42 }, { from: 0x9a846d, to: 0x6d4338, tol: 0.5, y0: 0.694, y1: 0.788, x0: 0.05, x1: 0.135, l1: 0.42 }, { from: 0x9a846d, to: 0x6d4338, tol: 0.5, y0: 0.694, y1: 0.788, x0: -0.135, x1: -0.05, l1: 0.42 }, { from: 0x9a846d, to: 0x6d4338, tol: 0.5, y0: 0.6, y1: 0.87, z1: -0.008, x0: -0.135, x1: 0.135, l1: 0.72 }, { from: 0x7c533c, to: 0x3d2a20, tol: 0.8, y0: 0.86, l1: 0.3 }, { from: 0x5e3322, to: 0x4a4338, tol: 0.55, y0: 0.14, y1: 0.6 }], freckles: true, pencil: true },
  scout: { base: 'ranger', h: 1.7, role: 'ally' },
  blade: { base: 'knight', h: 1.77, role: 'ally' },                                                         // 藍披風：龍騎士旅團路人
  squad: { base: 'knight', h: 1.75, role: 'ally', tint: [{ from: 0x1f2536, to: 0x363e26, tol: 0.62, l1: 0.2 }, { from: 0x4f3b2e, to: 0x2c2620, tol: 0.6, y0: 0.88, l1: 0.3 }] }, // 苔綠披風：解放隊路人
  forest: { base: 'knight', h: 1.86, role: 'ally', tint: [{ from: 0x1f2536, to: 0x2a4030, tol: 0.62, l1: 0.2 }, { from: 0x4f3b2e, to: 0xa89468, tol: 0.6, y0: 0.911, l1: 0.42 }, { from: 0x4f3b2e, to: 0xa89468, tol: 0.6, y0: 0.862, y1: 0.911, x0: 0.03, l1: 0.42 }, { from: 0x4f3b2e, to: 0xa89468, tol: 0.6, y0: 0.862, y1: 0.911, x1: -0.03, l1: 0.42 }, { from: 0x9e9d9a, to: 0xcdc6a6, tol: 0.2, y0: 0.4, y1: 0.84 }], ears: 0xf0dcc8, sword: [0xe6e2cf, 0xcaa24e] },
};
const buffers = {}, pending = {};
const fetchBase = (k) => (buffers[k] ? Promise.resolve(buffers[k]) : (pending[k] ||= ART.bufferFrom(URLS[k]).then(b => (buffers[k] = b)).catch(() => null)));
export const peopleReady = () => Object.fromEntries(Object.keys(URLS).map(k => [k, !!buffers[k]]));
export function preloadPeople(list = Object.keys(URLS)) { return Promise.all(list.map(fetchBase)).then(() => peopleReady()); }

// 體型微調：在綁骨前直接改幾何（寬肩、粗臂、收掉羽毛或髮髻）
function sculpt(geo, S, H, box) {
  const p = geo.attributes.position, n = p.count, sy = box.max.y - box.min.y, yn = (y) => (y - box.min.y) / sy;
  for (let i = 0; i < n; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const h = yn(y), ax = Math.abs(x) / sy;
    if (S.noFeather && h > 0.925 && x > 0.035 * sy) { const k = 0.034 * sy; if (h > 0.948 || x > 0.075 * sy) { x = k; y = box.min.y + 0.945 * sy; z = 0; } }
    if (S.noBun && h > 0.84 && z < -0.052 * sy) z = -0.052 * sy + (z + 0.052 * sy) * 0.22;
    if (S.wide && h > 0.42 && h < 0.86) { const k = Math.min(1, Math.max(0, (h - 0.42) / 0.2)) * Math.min(1, (0.86 - h) / 0.05); x *= 1 + (S.wide - 1) * k; }
    if (S.arms) { const line = 0.115 + Math.max(0, 0.76 - h) * 0.24; if (ax > line && h > 0.42 && h < 0.8) { const cx = (0.135 + Math.max(0, 0.76 - h) * 0.33) * sy * Math.sign(x) * (S.wide || 1), k = 1 + (S.arms - 1) * (h < 0.62 ? 1 : 0.65); x = cx + (x - cx) * k; z *= k; } }
    p.setXYZ(i, x, y, z); }
  p.needsUpdate = true;
}
function floatify(geo) { for (const [k, at] of Object.entries(geo.attributes)) { if (at.array instanceof Float32Array && !at.isInterleavedBufferAttribute) continue; const f = new Float32Array(at.count * at.itemSize); for (let i = 0; i < at.count; i++) for (let c = 0; c < at.itemSize; c++) f[i * at.itemSize + c] = at.getComponent(i, c); geo.setAttribute(k, new THREE.BufferAttribute(f, at.itemSize)); } return geo; }

// 同一個底模只解析一次：幾何各自複製、貼圖共用（少佔顯示記憶體）
const tplCache = {};
function template(base) { return (tplCache[base] ||= fetchBase(base).then(async (buf) => { if (!buf) return null; const gl = await ART.parseGlb(buf); let m = null; gl.scene.updateMatrixWorld(true); gl.scene.traverse(o => { if (o.isMesh && !m) m = o; }); const geo = floatify(m.geometry.clone()); geo.applyMatrix4(m.matrixWorld); return { geo, mat: m.material }; }).catch(() => null)); }
const FALLBACK = { ram: 'darkKnight', tor: 'swordsman', forest: 'forestKnight', squad: 'forestKnight', blade: 'darkKnight' };
export async function createPerson(id, extra = null) {
  if (!CAST[id]) throw new Error(`unknown person ${id}`); const S = extra ? { ...CAST[id], ...extra } : CAST[id];
  const tpl = await template(S.base); if (!tpl) return fallbackPerson(id);
  const H = S.h, src = new THREE.Mesh(tpl.geo.clone(), tpl.mat), root = new THREE.Group(); root.add(src);
  src.geometry.computeBoundingBox(); const h0 = src.geometry.boundingBox.max.y - src.geometry.boundingBox.min.y; if (S.wide || S.arms || S.noFeather || S.noBun) { sculpt(src.geometry, S, H, src.geometry.boundingBox.clone()); }
  ART.smoothNormals(src.geometry); // 減面後 UV 接縫兩側法線不同，合併同位置法線消掉臉上的硬邊
  root.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(root), size = box.getSize(V(0, 0, 0)), center = box.getCenter(V(0, 0, 0));
  const rig = buildAutoSkinnedHumanoid(root, box, size, center, H, S.role, { frustumCulled: true });
  let body = null; rig.group.traverse(o => { if (o.isSkinnedMesh && !body) body = o; });
  const U = ART.charUniforms(), rules = (S.tint || []).map(r => ({ ...r, y0: r.y0 === undefined ? undefined : r.y0 * H, y1: r.y1 === undefined ? undefined : r.y1 * H, z0: r.z0 === undefined ? undefined : r.z0 * H, z1: r.z1 === undefined ? undefined : r.z1 * H, x0: r.x0 === undefined ? undefined : r.x0 * H, x1: r.x1 === undefined ? undefined : r.x1 * H }));
  body.material = ART.patchMat(body.material.clone(), rules.length ? 'personrc' : 'person', [...(rules.length ? [recolor(rules)] : []), fill, ART.PATCH.char(U)]); body.castShadow = true;
  body.material.envMapIntensity = 1; if (body.material.color) body.material.color.setScalar(0.92);
  const B = rig.bones, g = new THREE.Group(); g.add(rig.group);
  // 臉的位置：掃描頭部高度帶最前方的頂點，讓眼鏡與鬍鬚貼在臉上
  const face = faceOf(body.geometry, H, V(0, 0, 0).setFromMatrixPosition(rig.skeleton.boneInverses[rig.skeleton.bones.indexOf(B.head)].clone().invert()), FACE[S.base], h0 / size.y);
  const headAcc = new ART.Batch(), handAcc = new ART.Batch(), lhAcc = new ART.Batch(), backAcc = new ART.Batch(), wristAcc = new ART.Batch(); let metal = 0.1;
  if (S.glasses) glasses(headAcc, face); if (S.beard) beard(headAcc, face, S.beard); if (S.ears) elfEars(headAcc, face, S.ears);
  if (S.freckles) for (let i = 0; i < 34; i++) { const sd = i % 2 ? 1 : -1, a = hash(i * 3.1), q = hash(i * 7.7 + 2), x = face.x + sd * (0.012 + a * 0.034), y = face.y - 0.016 - q * 0.02 + a * 0.006, z = face.front(x, y), e = 0.004, nx = -(face.front(x + e, y) - face.front(x - e, y)) / (2 * e); if (z < -0.5) continue; headAcc.add(new THREE.CircleGeometry(0.0009 + ((i * 0.71) % 1) * 0.0008, 6), i % 3 ? 0xb98468 : 0xa06a4e, M4(x, y, z + 0.0012, 0, Math.atan(clamp(nx, -2, 2)), 0)); }
  if (S.pencil) headAcc.add(new THREE.CylinderGeometry(0.0035, 0.0035, 0.12, 6), 0x2a2622, M4(face.x + 0.074, face.y + 0.012, face.front(face.x, face.y) - 0.075, 1.35, 0, 0.12));
  if (S.compass) compass(handAcc); if (S.hammer) { hammer(handAcc); metal = 0.35; }
  if (S.sketch) mapRoll(lhAcc, M4(0, 0, 0.02, 0, 0, 1.35, 0.72)); if (S.roll) mapRoll(backAcc, M4(0, 0.02, -0.07, 0, 0, 0.75));
  if (S.rope) ropeCoil(backAcc, M4(-0.05, 0.06, 0.02, 0.1, 0.25, 0.5, [1.35, 1.9, 1]), 5, 0.17);
  if (S.wrap) for (let i = 0; i < 4; i++) wristAcc.add(new THREE.TorusGeometry(0.052 + (i % 2) * 0.003, 0.011, 5, 16), i % 2 ? 0xcbbfa6 : 0xbbae93, M4(0.052, -0.098 + i * 0.016, 0.02, Math.PI / 2, 0.35, 0));
  const hang = (batch, parent, pos, rot) => { const m = batch.build(accMat(metal, metal > 0.2 ? 0.5 : 0.75)); if (!m) return null; m.matrixAutoUpdate = true; const h = new THREE.Group(); if (pos) h.position.set(...pos); if (rot) h.rotation.set(...rot); h.add(m); parent.add(h); return h; };
  hang(headAcc, B.head); hang(handAcc, rig.rightHandSocket, S.hammer ? [0, -0.02, 0.02] : [0, -0.03, 0.03], S.hammer ? [1.45, 0, 0] : [2.6, 0, 0]); hang(lhAcc, rig.leftHandSocket); hang(backAcc, B.spine, [0, 0.02, 0]); hang(wristAcc, B.leftForeArm);
  let sword = null; if (S.sword) { sword = new THREE.Group(); sword.add(ART.swordMesh(...S.sword)); rig.rightHandSocket.add(sword); sword.rotation.x = Math.PI / 2; }
  return wrap(id, { g, body, U, rig, B, H, S, sword, glb: true });
}
const FACE = { guard: [0.886, 0.834], smith: [0.906, 0.855], merchant: [0.9, 0.846], ranger: [0.893, 0.846], knight: [0.897, 0.846] }; // 眼睛與下巴在原模型的高度比例（由臉部中線剖面量得）
// 回傳相對頭骨的臉部座標：x＝鼻尖中線、y＝眼高、chin＝下巴；front(x,y)＝該點臉部最前方表面的深度
function faceOf(geo, H, hw, [eye, ch], k) {
  const p = geo.attributes.position, ix = geo.index, tris = [], y0 = (ch * k - 0.03) * H, y1 = (eye * k + 0.04) * H, cnt = ix ? ix.count : p.count, id = (i) => (ix ? ix.getX(i) : i); let nx = 0, nz = -9;
  for (let i = 0; i < cnt; i += 3) { const a = id(i), b = id(i + 1), c = id(i + 2), ya = p.getY(a), yb = p.getY(b), yc = p.getY(c); if (Math.max(ya, yb, yc) < y0 || Math.min(ya, yb, yc) > y1) continue; if (Math.max(p.getZ(a), p.getZ(b), p.getZ(c)) < 0) continue; tris.push([p.getX(a), ya, p.getZ(a), p.getX(b), yb, p.getZ(b), p.getX(c), yc, p.getZ(c)]); }
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / H; if (y > (ch + 0.03) * k && y < (eye - 0.008) * k && Math.abs(p.getX(i)) < 0.04 && p.getZ(i) > nz) { nz = p.getZ(i); nx = p.getX(i); } }
  const front = (x, y) => { x += hw.x; y += hw.y; let best = -9; for (const T of tris) { const [ax, ay, az, bx, by, bz, cx, cy, cz] = T, d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(d) < 1e-12) continue; const u = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / d, v = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / d, w = 1 - u - v; if (u < 0 || v < 0 || w < 0) continue; const z = u * az + v * bz + w * cz; if (z > best) best = z; } return best - hw.z; };
  return { x: nx - hw.x, y: eye * k * H - hw.y, chin: ch * k * H - hw.y, front };
}
// 戰鬥用角色：和 art.js 的精靈騎士同一組介面（g／body／U／glbRig），可以直接進對決、隊友與碎裂流程
export async function createFighter(id) {
  const p = await createPerson(id, { sword: CAST[id]?.sword || [0xb4bac2, 0x6a7078] }); if (!p.glb) { p.dispose(); return null; } p.rig.group.traverse(o => { if (o.isSkinnedMesh) o.frustumCulled = false; });
  return { g: p.g, body: p.body, U: p.U, glbRig: p.rig, sword: p.sword, person: id, _wp: 0, _lt: 0,
    setGlow(k) { p.sword.traverse(o => { if (o.isMesh && o.material.emissive) o.material.emissive.setRGB(1.6 * k, 1.0 * k, 0.25 * k); }); },
    swordTip(out) { p.sword.updateWorldMatrix(true, false); return out.set(0, 1.0, 0).applyMatrix4(p.sword.matrixWorld); }, swordBase(out) { return out.set(0, 0.2, 0).applyMatrix4(p.sword.matrixWorld); } };
}
function fallbackPerson(id) { const h = ART.makeHumanoid(FALLBACK[id] || 'swordsman'); h.sword.visible = false; return wrap(id, { ...h, H: 1.75, S: CAST[id], glb: false }); }

// ------------------------------------------------------------------ 動作：待機、說話、看向玩家、走路，以及各自的工作
function wrap(id, P) {
  const st = { yaw: 0, look: 0, pitch: 0, wp: Math.random() * 6, seed: Math.random() * 10, talk: 0, work: 0, act: null, strike: null };
  const api = { id, ...P, st, talkT: 0, work: null, onStrike: null,
    // mode: { speed, look:Vector3|null, talking, work:'hammer'|'haul'|'draw'|'count'|null }
    update(dt, now, { speed = 0, look = null, talking = false, work = null } = {}) {
      if (!P.glb) { ART.animateHumanoid(api, speed * 4, now + st.seed); return; }
      const B = P.B, t = now + st.seed, mv = clamp(speed, 0, 1); st.wp += dt * (speed > 0.05 ? 5.2 + speed * 3.4 : 0);
      P.rig.updatePose({ speed: mv * 0.55, walkPhase: st.wp, time: t, combatReady: false });
      const k = 1 - Math.exp(-dt * 6); st.talk += ((talking ? 1 : 0) - st.talk) * k; st.work += ((work && !talking ? 1 : 0) - st.work) * k; if (work) st.act = work;
      const hu = P.S.hunch || 0, W = st.work, idle = 1 - mv;
      B.spine.rotation.x += hu * 0.75; B.head.rotation.x += -hu * 0.55; B.hips.position.x += Math.sin(t * 0.55) * 0.012 * idle; B.hips.rotation.z += Math.sin(t * 0.55) * 0.018 * idle;
      if (st.talk > 0.01) { const q = st.talk, a = Math.sin(t * 2.3) * 0.5 + 0.5, b = Math.sin(t * 1.7 + 1.2) * 0.5 + 0.5; // 說話：右手比劃、偶爾抬左手
        B.rightArm.rotation.x += (-0.42 - a * 0.2) * q; B.rightForeArm.rotation.x += (-0.95 - a * 0.45) * q; B.rightForeArm.rotation.z += (0.18 - a * 0.36) * q; B.leftForeArm.rotation.x += -0.35 * b * q; B.head.rotation.x += Math.sin(t * 3.1) * 0.035 * q; }
      if (W > 0.01) work_(st.act, B, t, W, api, now);
      // 頭（與上身一點點）轉向玩家
      let yaw = 0, pitch = 0; if (look) { const dx = look.x - P.g.position.x, dz = look.z - P.g.position.z, d = Math.hypot(dx, dz) || 1; let a = Math.atan2(dx, dz) - P.g.rotation.y; while (a > Math.PI) a -= 6.2832; while (a < -Math.PI) a += 6.2832; if (Math.abs(a) < 1.9) { yaw = clamp(a, -1.05, 1.05); pitch = clamp(-(1.6 - P.H * 0.93) / d, -0.3, 0.3); } }
      const kl = 1 - Math.exp(-dt * 4.5); st.yaw += (yaw - st.yaw) * kl; st.pitch += (pitch - st.pitch) * kl;
      B.head.rotation.y += st.yaw * 0.72; B.spine.rotation.y += st.yaw * 0.22; B.head.rotation.x += st.pitch + hu * -0.2 * Math.min(1, Math.abs(st.yaw) + (look ? 0.6 : 0));
    },
    dispose() { P.g.removeFromParent(); } };
  return api;
}
function work_(act, B, t, W, api, now) {
  if (act === 'hammer') { const c = (t * 0.95) % 1, up = c < 0.62 ? Math.sin(c / 0.62 * Math.PI / 2) : Math.max(0, 1 - (c - 0.62) / 0.1), hit = c >= 0.72 && c < 0.8; // 舉錘 → 落錘
    B.rightArm.rotation.x += (-0.85 - up * 1.15) * W; B.rightForeArm.rotation.x += (-0.75 - up * 0.55) * W; B.spine.rotation.x += (0.24 - up * 0.16) * W; B.leftArm.rotation.x += -0.72 * W; B.leftForeArm.rotation.x += -0.62 * W; B.head.rotation.x += 0.16 * W;
    if (hit && !api.st.hit) api.onStrike?.(now); api.st.hit = hit; }
  else if (act === 'haul') { const s = Math.sin(t * 2.1), a = 0.5 + 0.5 * s, b = 1 - a; // 兩手交替拉繩
    B.rightArm.rotation.x += (-2.25 + a * 1.35) * W; B.rightForeArm.rotation.x += (-0.45 - a * 0.7) * W; B.leftArm.rotation.x += (-2.25 + b * 1.35) * W; B.leftForeArm.rotation.x += (-0.45 - b * 0.7) * W; B.leftArm.rotation.z += 0.3 * W; B.rightArm.rotation.z += -0.3 * W; B.spine.rotation.x += (0.1 + Math.abs(s) * 0.12) * W; B.hips.position.y -= Math.abs(s) * 0.03 * W; }
  else if (act === 'draw') { const s = Math.sin(t * 1.3), tap = Math.max(0, Math.sin(t * 6.3)) * (Math.sin(t * 0.5) > 0.6 ? 1 : 0); // 伏案製圖，偶爾用圓規敲兩下
    B.spine.rotation.x += 0.2 * W; B.rightArm.rotation.x += (-0.78 + s * 0.07) * W; B.rightForeArm.rotation.x += (-0.78 + tap * 0.22) * W; B.rightForeArm.rotation.z += s * 0.16 * W; B.leftArm.rotation.x += -0.62 * W; B.leftForeArm.rotation.x += -0.7 * W; B.head.rotation.x += 0.16 * W; }
  else if (act === 'count') { const s = Math.sin(t * 1.1); B.rightArm.rotation.x += -0.5 * W; B.rightForeArm.rotation.x += (-1.2 + Math.sin(t * 7) * 0.05) * W; B.leftArm.rotation.x += -0.55 * W; B.leftForeArm.rotation.x += -1.15 * W; B.leftForeArm.rotation.z += -0.35 * W; B.head.rotation.x += (0.2 + s * 0.05) * W; }
  else if (act === 'hips') { B.leftArm.rotation.z += 0.62 * W; B.rightArm.rotation.z += -0.62 * W; B.leftForeArm.rotation.x += -0.35 * W; B.rightForeArm.rotation.x += -0.35 * W; B.leftForeArm.rotation.z += -1.35 * W; B.rightForeArm.rotation.z += 1.35 * W; }
  else if (act === 'fold') { B.leftArm.rotation.x += -0.55 * W; B.rightArm.rotation.x += -0.55 * W; B.leftForeArm.rotation.x += -1.05 * W; B.rightForeArm.rotation.x += -1.05 * W; B.leftForeArm.rotation.z += -1.0 * W; B.rightForeArm.rotation.z += 1.0 * W; }
}

// ------------------------------------------------------------------ 頭頂游標（第一層 NPC 同款八面體；金＝任務、青綠＝商店與夥伴）
const curGeo = new THREE.OctahedronGeometry(0.105, 0), curMat = {};
export function npcCursor(kind = 'quest') { curMat[kind] ||= new THREE.MeshStandardMaterial(kind === 'quest' ? { color: 0xf6c85f, emissive: 0xa46a22, metalness: 0.3, roughness: 0.35 } : { color: 0x42b7aa, emissive: 0x167066, metalness: 0.3, roughness: 0.35 }); const m = new THREE.Mesh(curGeo, curMat[kind]); m.scale.y = 1.35; return m; }
