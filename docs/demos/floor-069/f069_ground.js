// Floor 069 · MIT · AI-assisted · @luckystar7810
// 鎮上的鋪面：小方石路、以塔為圓心的石板廣場、路緣石。貼圖和範圍圖由 town_ground.py 產生。
// 雪不是另外一層：鋪面是半透明的，雪蓋住的地方直接露出底下的雪地，所以交界的顏色一定接得上。
import * as THREE from 'three';
const D = './ground/', L = new THREE.TextureLoader(), wait = [];
const tex = (f, srgb, wrap = true) => { const t = new THREE.Texture(); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping; wait.push(L.loadAsync(D + f).then(s => { t.image = s.image; t.needsUpdate = true; })); return t; };
/** 雪地和鋪面共用的貼圖。mask：R 離鋪面邊緣多遠、G 門口踩出來的小徑、B 離廣場邊緣多遠（.5 是邊緣，±6.4 公尺）。 */
export const MAPS = { snow: tex('snow_n.webp'), mask: tex('mask.png', false, false), rock: tex('rock_n.webp') }; MAPS.mask.generateMipmaps = false; MAPS.mask.minFilter = THREE.LinearFilter;
export const maskGlsl = `uniform sampler2D tMask, tSnow; vec3 maskAt(vec2 p){ vec2 u = p/264.+.5; if (max(abs(u.x-.5),abs(u.y-.5)) > .498) return vec3(-6.4,0.,-6.4); vec3 m = texture2D(tMask, vec2(u.x,1.-u.y)).rgb; return vec3(m.r*12.8-6.4, m.g, m.b*12.8-6.4); }`;
export const ready = () => Promise.all(wait);

export function addPaving(scene, plan, std, haze) {
  const maps = n => ({ map: tex(n + '_c.webp', true), normalMap: tex(n + '_n.webp') }), sett = maps('sett'), flag = maps('flag');
  const pave = (set, kind, order) => { const m = std({ ...set, normalScale: new THREE.Vector2(1.25, 1.25), roughness: .86, envMapIntensity: 1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }, { key: 'pave' + kind, edit(s) { haze.edit(s); s.uniforms.tMask = { value: MAPS.mask }; s.uniforms.tSnow = { value: MAPS.snow };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vP;').replace('#include <project_vertex>', '#include <project_vertex>\n vP = (modelMatrix*vec4(transformed,1.)).xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vP; ${maskGlsl}`).replace('#include <normal_fragment_maps>', `
      vec3 pt = texture2D(normalMap, vNormalMapUv).xyz; float stone = pt.z; vec2 nq = (pt.xy*2.-1.)*normalScale; vec3 ms = maskAt(vP);
      float r = length(vP), warm = 1.-smoothstep(19., 58., r), n1 = texture2D(tSnow, vP/5.3).z-.5, n2 = texture2D(tSnow, vP.yx/23.+.3).z-.5, n3 = texture2D(tSnow, vP/61.+.6).z-.5;
      // 積雪高度和石頭高度比：低的石縫先被填滿，靠近路邊越積越高，塔邊的熱氣讓石板保持乾淨
      float side = 1.-smoothstep(-.15, 1.75, ms.x + n1*1.5 + n2*1.3), level = .16 + .52*(1.-warm)*smoothstep(-.30,.42,n2+n3*.9+n1*.3) - .22*warm + side*1.35, cover = smoothstep(-.10,.13, level-stone);
      cover = max(cover, smoothstep(123., 131., r+n1*6.)); ${kind === 'plaza' ? 'diffuseColor.a *= smoothstep(-.03,.05,ms.z);' : ''}
      if (abs(r-120.8) < 3.2) discard;  // 城門底下是門檻的石板
      diffuseColor.a *= 1.-cover; if (diffuseColor.a < .004) discard;
      float wet = warm*smoothstep(-.35,.15,n2-n1*.6), rime = (1.-warm)*(.10+.22*smoothstep(-.2,.4,n1+n2)); diffuseColor.rgb *= 1.+.5*n3; diffuseColor.rgb *= 1.-.34*wet; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.40,.46,.54), rime*(.4+.6*stone)); roughnessFactor = mix(roughnessFactor, .40, wet*(1.-.5*stone));
      normal = normalize(tbn*vec3(nq*(1.-.5*cover), sqrt(max(.05, 1.-dot(nq,nq)))));`); } }); m.userData.order = order; return m; };
  const add = (pos, uv, ix, mat) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(ix); const m = new THREE.Mesh(g, mat); m.renderOrder = mat.userData.order; m.name = 'paving'; scene.add(m); };
  const strip = (rows, mat) => { const pos = [], uv = [], ix = []; rows.forEach(([a, b, v, ua, ub], i) => { pos.push(...a, ...b); uv.push(ua, v, ub, v); if (i) { const k = i * 2; ix.push(k - 2, k - 1, k, k - 1, k + 1, k); } }); add(pos, uv, ix, mat); };
  // 路：石排和路的方向垂直，跟著彎
  const road = pave(sett, 'road', -9), W = plan.roadWidth / 2 + .5;
  for (const pts of Object.values(plan.roads)) { let s = 0; strip(pts.map(([x, y], i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l * W, ny = (b[0] - a[0]) / l * W; if (i) s += Math.hypot(x - pts[i - 1][0], y - pts[i - 1][1]); return [[x + nx, .02, -y - ny], [x - nx, .02, -y + ny], s / 6, -W / 3, W / 3]; }), road); }
  // 廣場：三圈石板，中間隔兩道小方石。每圈重複整數次，接縫才會密合
  const slab = pave(flag, 'plaza', -8.6), band = pave(sett, 'plaza', -8.2), ring = (r0, r1, len, wide, mat, y) => { const n = Math.round((r0 + r1) * Math.PI / len); strip(Array.from({ length: 145 }, (_, i) => { const a = i / 144 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); return [[c * r1, y, s * r1], [c * r0, y, s * r0], i / 144 * n, r1 / wide, r0 / wide]; }), mat); };
  ring(15, 24.2, 7, 7, slab, .03); ring(25.2, 32.6, 7, 7, slab, .03); ring(33.6, 48, 7, 7, slab, .03); ring(24.1, 25.3, 6, 3, band, .035); ring(32.5, 33.7, 6, 3, band, .035);
  // 路緣石：一塊一塊的長條石，高低不一，半埋在雪裡
  return fetch(D + 'kerb.json').then(r => r.json()).then(list => { const box = (hx, y, hz) => [[-hx, y, -hz], [hx, y, -hz], [hx, y, hz], [-hx, y, hz]], loop = [box(.5, -.1, .15), box(.5, .085, .145), box(.475, .12, .115)], pos = [], uv = [], face = (...q) => { for (const k of [0, 2, 1, 0, 3, 2]) { pos.push(...q[k]); uv.push(q[k][0], q[k][2] + q[k][1]); } };
    for (let k = 0; k < 2; k++) for (let i = 0; i < 4; i++) face(loop[k][i], loop[k][(i + 1) % 4], loop[k + 1][(i + 1) % 4], loop[k + 1][i]); face(...loop[2]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
    const mat = std({ map: flag.map, color: new THREE.Color(1.25, 1.28, 1.34), roughness: .9, envMapIntensity: .9 }, { key: 'kerb', edit(s) { haze.edit(s); s.uniforms.tSnow = { value: MAPS.snow }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vK, vKn;').replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv = uv*vec2(.8,1.)/7. + instanceMatrix[3].xz*.37;').replace('#include <project_vertex>', '#include <project_vertex>\n vK = (instanceMatrix*vec4(transformed,1.)).xyz; vKn = mat3(instanceMatrix)*objectNormal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vK, vKn; uniform sampler2D tSnow;').replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n float kn = texture2D(tSnow, vK.xz/3.1+vK.y*.9).z-.5 + texture2D(tSnow, vK.zx/17.).z-.5; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.54,.61,.69), .92*smoothstep(-.22,.20, kn + .20*normalize(vKn).y - .10 + .10*smoothstep(30.,70.,length(vK.xz))));`); } });
    const O = new THREE.Object3D(), parts = Array.from({ length: 6 }, () => []); for (const k of list) parts[Math.min(5, Math.floor((Math.atan2(k[1], k[0]) + Math.PI) / Math.PI * 3))].push(k);
    for (const p of parts) { const m = new THREE.InstancedMesh(g, mat, p.length); p.forEach(([x, z, a, w], i) => { const h = Math.sin(x * 12.9 + z * 78.2) * 43758.5, q = h - Math.floor(h); O.position.set(x, q * .035 - .02, z); O.rotation.set((q - .5) * .10, a + (q * 7 % 1 - .5) * .07, ((q * 13) % 1 - .5) * .05); O.scale.set(w, 1, .85 + .35 * (q * 5 % 1)); O.updateMatrix(); m.setMatrixAt(i, O.matrix); }); m.computeBoundingSphere(); m.name = 'kerb'; scene.add(m); } return ready(); });
}
