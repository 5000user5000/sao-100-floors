// Floor 069 · MIT · AI-assisted · @luckystar7810
// 主角霜鈴（Sorin）：模型、上色、描邊、投影、會晃的布和頭髮。動作在 f069_motion.js，布料在 char_rig.js（和檢視頁共用）。
// 上色和描邊的算法來自檢視頁 neon_head_view.html（層主確認過的樣子），改了要兩邊一起改。
import * as THREE from 'three';
import { glb } from './f069_files.js';
import { CharRig } from './char_rig.js';
import { Motion } from './f069_motion.js';
const LOOK = { neon_face: [[.90, .655, .61], [.40, .12, .08], .42, .012, .0006], neon_eye: [[.78, .66, .74], [0, 0, 0], .42, .012, 0] }, KIND = ['neon_face', 'neon_hair', 'neon_cloth', 'neon_eye', 'neon_arm', 'neon_body'], { clamp } = THREE.MathUtils;
const vert = `attribute float _ao; varying vec2 vUv; varying vec3 vN, vP; varying float vAo; uniform float grow, sink;
#include <skinning_pars_vertex>
  void main(){ vUv = uv; vAo = _ao; vec3 objectNormal = normal, transformed = position;
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <skinning_vertex>
    vN = normalize(mat3(modelMatrix) * objectNormal); vec4 p = modelMatrix * vec4(transformed, 1.); p.xyz += vN * grow; vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; if (sink > 0.) { vec4 k = projectionMatrix * viewMatrix * vec4(p.xyz + normalize(p.xyz - cameraPosition) * sink, 1.); gl_Position.z = k.z / k.w * gl_Position.w; } }`;      // sink：描邊往後退幾公尺，布折起來時裡層的描邊才不會透出來
const toon = `uniform sampler2D map, ctl, sdepth; uniform mat4 lightVP, headFix; uniform float night; uniform vec3 amb; uniform vec3 shade, light, tone[3], cshade, ntint; uniform float off; uniform float edge, soft; uniform int kind; varying vec2 vUv; varying vec3 vN, vP; varying float vAo;
  float shadowAt(vec3 n, float off){ vec3 q = (lightVP * vec4(vP + n * off, 1.)).xyz * .5 + .5; vec2 t = q.xy * 1024. - .5, b0 = floor(t), fr = t - b0; float s = 0., w = 0.; for (int i = -2; i <= 3; i++) for (int j = -2; j <= 3; j++) { vec2 o = vec2(i, j), k2 = max(vec2(0.), 1. - abs(o - fr) / 2.6); float k3 = k2.x * k2.y; w += k3; s += k3 * step(q.z - .0016, texture2D(sdepth, (b0 + o + .5) / 1024.).r); } return smoothstep(.36, .64, s / w); }   // 投影：從光的方向看，前面有沒有東西擋住
  void main(){ vec3 n = normalize(vN), v = normalize(cameraPosition - vP); vec3 c = texture2D(map, vUv).rgb; float k = texture2D(ctl, vUv).r, h = (dot(n, light) * .5 + .5) * vAo;
    float lit = smoothstep(edge - soft, edge + soft, h); if (kind == 0) { vec3 hl = normalize(mat3(headFix) * light); float ph = atan(abs(hl.x), hl.z) / 3.14159265; vec2 fu = hl.x > 0. ? vUv : vec2(1. - vUv.x, vUv.y); float d = 1.5 / 1024.; vec3 fm = (texture2D(ctl, fu).rgb * 2. + texture2D(ctl, fu + vec2(d, d)).rgb + texture2D(ctl, fu + vec2(-d, d)).rgb + texture2D(ctl, fu + vec2(d, -d)).rgb + texture2D(ctl, fu - vec2(d, d)).rgb) / 6.; float own = texture2D(ctl, vUv).b; lit = min(mix(smoothstep(-.03, .03, fm.g - ph), lit, own), 1. - k); }   // 臉照陰影圖判斷明暗
    float sh_ = kind == 1 || kind == 3 ? 1. : shadowAt(n, kind == 5 && texture2D(ctl, vUv).g > .5 ? off : .007);   // 布料往外推 3.5 cm 再查，胸口不會投影到自己
    if (kind == 0) sh_ = max(sh_, smoothstep(1.450, 1.462, (headFix * vec4(vP, 1.)).y)); lit = min(lit, sh_);   // 臉不吃投影（瀏海的影子畫在貼圖裡），脖子以下才吃
    float g = texture2D(ctl, vUv).g, cloth = kind == 5 ? g : 0.; vec3 base = c, sh = mix(shade, (cshade.r > 0. ? cshade : mix(vec3(.44, .60, .40), vec3(.70, .40, .34), smoothstep(.0, .45, c.r - c.g))), cloth); if (kind == 1 || kind == 2 || cloth > .5) sh *= mix(tone[2], vec3(1.), smoothstep(edge - .30, edge - .22, h));                     // 更暗的地方再一層深色
    c *= mix(sh, vec3(1.), lit); c *= mix(vec3(1.), vec3(1.05, .93, .92), (1. - abs(lit * 2. - 1.)) * (kind == 0 || (kind == 5 && cloth < .5) ? .8 : .3));                         // 明暗交界帶一點飽和
    if (kind != 3) c *= mix(kind == 1 ? tone[0] : vec3(.90, .87, .93), vec3(1.), smoothstep(edge, edge + (kind == 1 ? .46 : .34), h) * .7 + .3);                                              // 亮部裡的柔和漸層，不會整片死白
    if (kind == 1) { float w = max(fwidth(k), .13); c = mix(c, tone[1], smoothstep(.5 - w, .5 + w, k) * (.10 + .42 * lit)); }
    if (kind == 2) c = mix(c, vec3(.93, 1., .62), k * lit * smoothstep(.70, .74, dot(n, normalize(light + v))) * .6);
    if (kind == 5) { float w = max(fwidth(k), .02); c = mix(c, vec3(.94, 1., .66), smoothstep(.5 - w, .5 + w, k) * cloth * (.12 + .55 * lit)); }
    if (kind == 4) c += vec3(.30, .36, .42) * (smoothstep(.93, .955, dot(n, normalize(light + v))) + .35 * smoothstep(.35, .9, n.y) * lit) * vAo;
    float f = 1. - abs(dot(n, v)), rim = smoothstep(.66, .74, f) * smoothstep(-.1, .5, n.y + .4 * dot(n, light)) * vAo; c += rim * (kind == 0 || (kind == 5 && cloth < .5) ? .05 : kind == 3 ? 0. : .13) * (.25 + .75 * lit) * vec3(.90, .92, 1.);
    if (kind == 4) c = mix(c, base * 1.12, g);   // 發光的地方不受光影響
    bool sk = kind == 0 || (kind == 5 && cloth < .5); vec3 nc = mix(vec3(dot(c, vec3(.3, .55, .15))), c, sk ? 1.05 : 1.25) * (sk ? vec3(.53, .435, .475) : ntint.r > 0. ? ntint : kind == 1 ? vec3(.36, .20, .40) : vec3(.36, .33, .44)); nc += rim * (sk ? .05 : .16) * vec3(.62, .42, 1.);   // 夜晚的輪廓帶一圈紫光
    c = mix(c, max(nc, 0.) + vec3(.004, .003, .012), night * (kind == 3 ? (vUv.x < .5 ? 0. : .9) : kind == 4 ? 1. - g : 1.));   // 夜晚：整體壓暗偏藍，眼睛和燈保持亮
    gl_FragColor = vec4(c * amb, 1.);
#include <colorspace_fragment>
  }`;
const line = `uniform vec3 c, amb; uniform sampler2D map, ctl; uniform float two, sink; varying vec2 vUv; varying vec3 vN, vP; void main(){ if (sink > 0. && dot(normalize(vN), normalize(cameraPosition - vP)) > .35) discard; vec3 l = c; if (two > .5) l = mix(vec3(.22, .06, .035), texture2D(map, vUv).rgb * vec3(.10, .13, .10), texture2D(ctl, vUv).g); gl_FragColor = vec4(l * amb, 1.);
#include <colorspace_fragment>
  }`;
// 衣服：pace 最多當成每秒前進幾公尺；walk／run 走路、跑步時迎面的風；soft 長斗篷比別的布多吃幾倍的風、wave 波浪多大；fall 下墜時往上托的氣流（乘上下墜速度）和上限；rise 上下起伏傳給布的比例和上限；turn 每秒最多轉幾弧度才算「甩」；lost 布離原位幾度算掛住、wait 掛住多久就重新垂好；idle 站著不動時，離垂好的樣子幾度就算掛住
export const CLOTH = { pace: 1.4, walk: 1.1, run: 1.7, soft: 3.4, wave: .0011, fall: .9, fallMax: 2.6, rise: .1, riseMax: .3, turn: 2.5, lost: 100, wait: .25, idle: 40 }, CLOTHES = ['skirt', 'panel', 'tail', 'cape', 'lock', 'braid'];
export async function addHero(renderer, scene, sun) {
  const g = await glb('./models/f069_char_sorin.glb'), root = new THREE.Group(), body = g.scene; root.name = 'hero'; root.add(body); root.updateMatrixWorld(true);
  const rig = new CharRig(body), base = rig.base.getWorldScale(new THREE.Vector3()).x; body.position.y -= new THREE.Vector3(0, rig.data.floor, 0).applyMatrix4(rig.base.matrixWorld).y; root.updateMatrixWorld(true); const motion = new Motion(g, rig), pull = new THREE.Vector3(), wind = new THREE.Vector3();
  // 臉的陰影圖是用檢視頁的大小量的（下巴在 1.455），先把模型換算過去
  let chin = null; body.traverse(o => { if (o.userData.chin) chin = o.userData; }); const view = new THREE.Matrix4(); { const m = new THREE.Matrix4().copy(body.matrixWorld).invert(); if (chin) view.makeScale(1 / chin.scale, 1 / chin.scale, 1 / chin.scale).setPosition(0, 1.455 - chin.chin / chin.scale, 0).multiply(m); } const head0 = view.multiply(rig.B.head.matrixWorld), inv = new THREE.Matrix4();
  const rt = new THREE.WebGLRenderTarget(1024, 1024); rt.depthTexture = new THREE.DepthTexture(1024, 1024, THREE.UnsignedIntType); const eye = new THREE.OrthographicCamera(-1.15, 1.15, 1.15, -1.15, .1, 6), stage = new THREE.Scene(); stage.overrideMaterial = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false }); stage.matrixWorldAutoUpdate = false;
  const U = { light: { value: sun.clone().normalize() }, lightVP: { value: new THREE.Matrix4() }, headFix: { value: new THREE.Matrix4() }, night: { value: 0 }, amb: { value: new THREE.Vector3(.80, .85, .93) }, sdepth: { value: rt.depthTexture } }, black = new THREE.DataTexture(new Uint8Array(4), 1, 1), meshes = [], lines = [], v3 = a => ({ value: new THREE.Vector3(...a) }); black.needsUpdate = true; body.traverse(o => o.isMesh && meshes.push(o));
  const twin = (o, mat) => { const b = new THREE.SkinnedMesh(o.geometry, mat); b.frustumCulled = false; o.parent.add(b); b.position.copy(o.position); b.quaternion.copy(o.quaternion); b.scale.copy(o.scale); b.updateMatrixWorld(true); b.bind(o.skeleton, o.bindMatrix); return b; };
  for (const o of meshes) { const m = o.material, L = m.userData, [shade, ink, edge, soft, w] = L.shade ? [L.shade, L.line, L.edge, L.soft, L.width] : LOOK[m.name]; m.map.anisotropy = 8; if (m.emissiveMap) m.emissiveMap.colorSpace = THREE.NoColorSpace; const tex = { map: { value: m.map }, ctl: { value: m.emissiveMap || black } };
    o.material = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: vert, fragmentShader: toon, uniforms: { ...U, ...tex, grow: { value: 0 }, sink: { value: 0 }, shade: v3(shade), tone: { value: (L.tone || [[.93, .79, .86], [1, .80, .72], [.74, .66, .80]]).map(a => new THREE.Vector3(...a)) }, ntint: v3(L.night || [0, 0, 0]), cshade: v3(L.cshade || [0, 0, 0]), off: { value: L.off || .035 }, edge: { value: edge }, soft: { value: soft }, kind: { value: L.kind ?? KIND.indexOf(m.name) } } }); o.frustumCulled = false;
    if (['neon_skirt', 'neon_cape', 'neon_tail'].includes(o.name)) { o.material.side = THREE.FrontSide; lines.push([twin(o, new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: vert, fragmentShader: toon, uniforms: { ...o.material.uniforms, sink: { value: .008 } } })), 0]); }      // 布的內裡往後退 8 公釐，折起來時才不會透出斑點
    if (w) lines.push([twin(o, new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: vert, fragmentShader: line, uniforms: { ...U, ...tex, grow: { value: w }, sink: { value: o.name === 'neon_skirt' ? .005 : 0 }, c: v3(ink), two: { value: m.name === 'neon_body' ? 1 : 0 } } })), w]); }
  scene.add(root); const virt = new THREE.Vector3(), prev = new THREE.Vector3(), mid = new THREE.Vector3(), side = new THREE.Vector3(); let jumpTo = true, pace = 0, rise = 0, turned = 0, wrong = 0, fade = 0, still = 0;
  const flow = rig.groups.filter(q => q.name === 'tail'), short = rig.groups.filter(q => q.name === 'cape'); let blow = 0, drop = 0, beat = 0; for (const q of rig.groups) if (/lock|Hair|fringe|bell/.test(q.name)) q.air_y ??= .1;      // 下墜的氣流只托斗篷和裙子，不把頭髮吹到頭上
 
  const hang = n => { rig.reset(); for (let i = n; i > 0; i--) { rig.pull(); rig.step(); } rig.push(); }, qa = new THREE.Quaternion(), va = new THREE.Vector3(), vb = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  const cloth = rig.groups.filter(q => CLOTHES.includes(q.name)), chain = cloth.flatMap(q => q.J), held = chain.map(() => new THREE.Quaternion());
  // 所有布點繞著身體轉一個角度：身體轉太快時，布跟著轉，不會被甩出去
  const spinAll = a => { qa.setFromAxisAngle(Y, a); const turn = v => v.sub(virt).applyQuaternion(qa).add(virt); for (const q of rig.groups) { for (const j of q.J) { turn(j.p); turn(j.old); turn(j.head); j.q.premultiply(qa); j.v?.applyQuaternion(qa); } for (const c of q.cols) if (c.at) turn(c.at); for (const S of q.S) for (const k in S.dir || {}) S.dir[k].applyQuaternion(qa); } };
  // 布如果翻到不該去的地方，超過一小段時間就讓它重新垂好，畫面上用半秒平順地過去
  const cols = cloth.flatMap(q => q.cols.map(c => ({ q, c, home: null }))), way = (o, v) => v.subVectors(o.q.J[o.c[o.c.length - 1]].p, o.q.J[o.c[0]].head).applyQuaternion(o.q.parent.getWorldQuaternion(qa).invert()).normalize();
  const lost = () => { let m = 0; for (const o of cols) { const t = o.q.J[o.c[0]]; m = Math.max(m, way(o, va).angleTo(vb.copy(o.q.J[o.c[o.c.length - 1]].rest).sub(t.rh).normalize())); } return m * 57.3; }, seg = (o, i, v) => v.subVectors(o.q.J[i].p, o.q.J[i].head).applyQuaternion(o.q.parent.getWorldQuaternion(qa).invert()).normalize(), astray = () => { let m = 0; for (const o of cols) if (o.home) o.c.forEach((i, k) => m = Math.max(m, seg(o, i, va).angleTo(o.home[k]))); return m * 57.3; };
  // 裙子和長擺每一節最多抬到比大腿高 8 度（膝蓋以下那節更低），超過的部分柔和地壓回來，才不會被腿或手打飛
  const legs = ['L', 'R'].map(k => [rig.B['thigh_' + k], rig.B['shin_' + k]]), tame = () => { let up = 0; for (const [a, b] of legs) { va.setFromMatrixPosition(b.matrixWorld).sub(vb.setFromMatrixPosition(a.matrixWorld)).normalize(); up = Math.max(up, Math.acos(clamp(-va.y, -1, 1))); } let hit = false;
    for (const q of rig.groups) { const T = q.name === 'tail'; if (!T && q.name !== 'skirt' && q.name !== 'panel') continue; let any = false; for (const c of q.cols) { let shift = null; c.forEach((i, k) => { const j = q.J[i]; if (shift) { j.p.add(shift); j.old.add(shift); } const base = i === c[0] ? j.head : q.J[c[k - 1]].p; va.subVectors(j.p, base); const L = va.length(), a = Math.acos(clamp(-va.y / L, -1, 1)), most = T ? 1.05 + .1 * blow : Math.max(k === c.length - 1 ? .7 : .85, up * (k === c.length - 1 ? .55 : 1) + .14), e = a - most; if (e <= 0) return; const to = most + e / (1 + e / .15), h = Math.hypot(va.x, va.z) || 1e-6; vb.set(va.x / h * Math.sin(to) * L, -Math.cos(to) * L, va.z / h * Math.sin(to) * L).sub(va); j.p.add(vb); j.old.add(vb); (shift ||= new THREE.Vector3()).add(vb); any = true; }); } if (any) { rig.orient(q); hit = true; } } if (hit) rig.push(); };
  const untangle = dt => { const S = motion.S; still = S.mode === 'ground' && S.m < .02 && pace < .1 ? still + dt : 0; wrong = lost() > CLOTH.lost || still > .5 && astray() > CLOTH.idle ? wrong + dt : 0; if (wrong > CLOTH.wait && fade <= 0) { chain.forEach((j, i) => held[i].copy(j.bone.quaternion)); hang(8); fade = 1; wrong = 0; api.fixed++; } if (fade > 0) { fade = Math.max(0, fade - dt / .5); const k = fade * fade * (3 - 2 * fade); chain.forEach((j, i) => j.bone.quaternion.slerp(held[i], k)); } };
  const api = { group: root, rig, motion, ms: 0, fixed: 0, lost, reset() { jumpTo = true; fade = wrong = 0; motion.reset(); },
    /** 每個畫面呼叫一次。at 腳下的位置，yaw 面向，inside 在不在屋裡 */
    update(dt, at, yaw, cam, inside) { const t0 = performance.now(); root.rotation.y = yaw; motion.pose(dt);
      // 布料在「原地跑步機」上算：主角一格可能前進七十公分，照實算布會被扯直。所以只告訴布「身體往面向的方向慢慢前進」，再加一點迎面的風。
      // 風和前進都以面向為準：急回頭時如果照實際方向，風會從背後把斗篷掀過頭。上下起伏、轉身也都平滑並設上限，超過的部分布直接跟著身體走
      if (jumpTo) { prev.copy(at); virt.set(0, 0, 0); pace = rise = 0; turned = yaw; } pull.subVectors(at, prev).divideScalar(Math.max(dt, 1e-4)); prev.copy(at); const e = -Math.expm1(-dt * 7), fx = Math.sin(yaw), fz = Math.cos(yaw); pace += (Math.max(0, pull.x * fx + pull.z * fz) - pace) * e; rise += (clamp(pull.y * CLOTH.rise, -CLOTH.riseMax, CLOTH.riseMax) - rise) * -Math.expm1(-dt * 12);
      let spin = Math.atan2(Math.sin(yaw - turned), Math.cos(yaw - turned)); turned = yaw; const most = CLOTH.turn * dt; if (Math.abs(spin) > most) spinAll(spin - Math.sign(spin) * most);
      const go = Math.min(CLOTH.pace, pace) * dt, w = CLOTH.walk * Math.min(1, pace / 3) + CLOTH.run * THREE.MathUtils.smoothstep(pace, 5, 14); virt.x += fx * go; virt.z += fz * go; virt.y += rise * dt; wind.set(-fx * w, 0, -fz * w); drop += (clamp(-pull.y - .4, 0, 9) * (motion.air ? 1 : 0) - drop) * -Math.expm1(-dt * 9); wind.y = Math.min(CLOTH.fallMax, drop * CLOTH.fall); rig.wind = pace > .3 || wind.y > .05 ? wind : null;
      // 長斗篷最軟：跑步和下墜時往後飛，再加一道從上往下傳的波浪
      blow += (Math.max(THREE.MathUtils.smoothstep(pace, 5, 14), Math.min(1, wind.y / CLOTH.fallMax)) - blow) * -Math.expm1(-dt * 5); beat += dt * (7 + 3 * blow); for (const q of flow) { q.air = 1 + (CLOTH.soft - 1) * blow; q.cols.forEach((c, n) => c.forEach((i, k) => { const f = Math.min(dt * 60, 2), a = CLOTH.wave * rig.s * blow * f * (k + 1) * .5, w = beat - k * 1.25 + n * .7 + (q.J[i].n.includes('_R') ? .9 : 0); q.J[i].p.y += a * Math.sin(w); q.J[i].p.addScaledVector(side.set(fz, 0, -fx), a * .45 * Math.sin(w * .63 + 1)); })); } for (const q of short) q.air = .5 + .5 * blow;
      root.position.copy(virt); if (jumpTo) { hang(cols[0].home ? 15 : 90); if (!cols[0].home) for (const o of cols) o.home = o.c.map(i => seg(o, i, new THREE.Vector3())); jumpTo = false; }      // home：第一次開頁時垂好的樣子
       else { rig.update(dt); tame(); } untangle(dt); root.position.copy(at); root.updateMatrixWorld(true);
      U.headFix.value.copy(head0).multiply(inv.copy(rig.B.head.matrixWorld).invert()); const d = cam.position.distanceTo(at), wide = clamp(d / 2.4, 1, 3); for (const [m, w] of lines) if (w) m.material.uniforms.grow.value = w * wide;
      U.amb.value.lerp(side.set(...(inside ? [.74, .69, .64] : [.80, .85, .93])), -Math.expm1(-dt * 4)); this.ms += (performance.now() - t0 - this.ms) * .05; },
    /** 畫主角身上的投影（斗篷落在裙子上的影子） */
    shadow() { mid.copy(root.position); mid.y += .85; eye.position.copy(mid).addScaledVector(U.light.value, 3); eye.lookAt(mid); eye.updateMatrixWorld(true); U.lightVP.value.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse); for (const [m] of lines) m.visible = false; stage.children[0] = root; const old = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(stage, eye); renderer.setRenderTarget(old); for (const [m] of lines) m.visible = true; stage.children.length = 0; } };
  return api;
}
