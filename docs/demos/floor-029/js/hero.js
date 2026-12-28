// 主角：計畫共用的 hero_kirito（docs/shared/models/players，CC BY-SA 4.0）。檔案不改，載入後把關節轉正，46 根骨全部保留
// 17 根由動作片段驅動，鎖骨、手指、拇指、腳趾由 body.js 的 extra 驅動，大衣的 18 根交給 avatar.js 擺動
import * as THREE from 'three';
import { B, PAR } from './motion.js';
import { createExpression, paintExpression, findFaces } from '../../../shared/avatar/expression.js';
const TO = { Pelvis: 'Hips' }; for (const s of ['L', 'R']) Object.assign(TO, { ['Arm' + s]: 'UpperArm' + s, ['Forearm' + s]: 'LowerArm' + s, ['Thigh' + s]: 'UpperLeg' + s, ['Calf' + s]: 'LowerLeg' + s });
const FROM = Object.fromEntries(Object.entries(TO).map(([k, v]) => [v, k]));
const COAT = /^(Front|Side|Back)([123])([LR])$/, FACING = { Front: [.42, .91], Side: [1, 0], Back: [.36, -.93] };
export function adaptHero(gltf) {
  const src = gltf.scene; src.updateMatrixWorld(true); let mesh; src.traverse(o => { if (o.isSkinnedMesh) mesh = o; });
  const old = mesh.skeleton.bones, at = {}; for (const b of old) at[b.name] = b.getWorldPosition(new THREE.Vector3());
  // 新骨架：每根都不帶旋轉，位置取原本關節的位置
  const human = new THREE.Group(); human.name = 'Human'; const by = {}, bones = [], add = (n, p, par) => { const b = new THREE.Bone(); b.name = n; b.position.copy(p); if (par) b.position.sub(par.userData.w); b.userData.w = p.clone(); (par || human).add(b); by[n] = b; bones.push(b); return b; };
  add('Root', new THREE.Vector3(), null); // 腳下的定位骨
  B.forEach((n, i) => { const s = n.slice(-1); if (/^UpperArm/.test(n)) add('Clavicle' + s, at['Clavicle' + s], by.Chest); add(n, at[FROM[n] || n], PAR[i] < 0 ? by.Root : /^UpperArm/.test(n) ? by['Clavicle' + s] : by[B[PAR[i]]]); });
  // 手指、拇指往掌心彎的轉軸；腳趾繞左右軸
  for (const s of ['L', 'R']) {
    const h = at['Hand' + s], along = at['Fingers' + s].clone().sub(h).normalize(), sx = s === 'L' ? -1 : 1, inward = new THREE.Vector3(sx, 0, 0).addScaledVector(along, -along.x * sx).normalize(), ax = along.clone().cross(inward).normalize();
    add('Fingers' + s, at['Fingers' + s], by['Hand' + s]).userData.ax = ax.toArray(); add('Tips' + s, at['Tips' + s], by['Fingers' + s]).userData.ax = ax.toArray();
    add('Thumb' + s, at['Thumb' + s], by['Hand' + s]).userData.ax = new THREE.Vector3(0, 0, 1).cross(inward).normalize().toArray(); add('Toe' + s, at['Toe' + s], by['Foot' + s]);
  }
  for (const s of ['L', 'R']) for (const k in FACING) for (let j = 1; j < 4; j++) {
    const n = k + j + s, p = at[n], q = j < 3 ? at[k + (j + 1) + s] : p.clone().add(p.clone().sub(at[k + 2 + s])), [x, z] = FACING[k], b = add(n, p, j === 1 ? by.Hips : by[k + (j - 1) + s]);
    b.userData.sw = { a: 'Hips', t: q.sub(p).toArray(), n: [s === 'L' ? x : -x, 0, z], g: .11 + .11 * j, k: .258 - .036 * j, d: .31, s: .010 + .008 * j, l: .34 + .046 * j };
  }
  const g = mesh.geometry.clone(), P = g.attributes.position, N = g.attributes.normal, J = g.attributes.skinIndex, W = g.attributes.skinWeight, n = P.count, map = old.map(b => bones.indexOf(by[TO[b.name] || b.name])), bind = mesh.matrixWorld, nm = new THREE.Matrix3().getNormalMatrix(bind);
  const p = new THREE.Vector3(), a = new THREE.Vector3(), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), ji = new Uint8Array(n * 4), jw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    p.fromBufferAttribute(P, i).applyMatrix4(bind).toArray(pos, i * 3); a.fromBufferAttribute(N, i).applyMatrix3(nm).normalize().toArray(nor, i * 3); let sum = 0; for (let k = 0; k < 4; k++) sum += W.getComponent(i, k);
    for (let k = 0; k < 4; k++) { ji[i * 4 + k] = map[J.getComponent(i, k)]; jw[i * 4 + k] = W.getComponent(i, k) / (sum || 1); }
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(ji, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(jw, 4)); g.computeBoundingSphere(); g.computeBoundingBox();
  const m = new THREE.SkinnedMesh(g, mesh.material); m.name = 'Body'; m.morphTargetDictionary = { ...mesh.morphTargetDictionary }; m.morphTargetInfluences = mesh.morphTargetInfluences.map(() => 0); human.add(m); human.updateMatrixWorld(true); m.bind(new THREE.Skeleton(bones), new THREE.Matrix4());
  human.userData.shared = true; for (const b of bones) delete b.userData.w; const scene = new THREE.Group(); scene.add(human); return { scene };
}
// 眨眼、受擊：計畫共用的表情模組
export function heroFace(model) { const E = createExpression(), L = findFaces(model); let t = 0, was = 0; return { shut: 0, update(dt) { t += dt; const hit = this.shut > 0 && this.shut < 1; if (hit && !was) E.hurt(); was = hit; const w = E.weights(t); if (this.shut === 1) { w.blink = 1; w.hurt = w.smile = 0; } paintExpression(L, w); } }; }
