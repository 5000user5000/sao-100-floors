// 主角：計畫共用的 hero_kirito（docs/shared/models/players，CC BY-SA 4.0）。檔案不改，載入後換成這一層動作系統用的 17 根骨架
// 原本 46 骨：手指併進手掌（先彎成握拳）、鎖骨併進胸口、腳趾併進腳掌；大衣的 18 根骨保留，交給 avatar.js 擺動
import * as THREE from 'three';
import { B, PAR } from './motion.js';
import { createExpression, paintExpression, findFaces } from '../../../shared/avatar/expression.js';
const TO = { Root: 'Hips', Pelvis: 'Hips', Spine: 'Spine', Chest: 'Chest', Neck: 'Neck', Head: 'Head' };
for (const s of ['L', 'R']) Object.assign(TO, { ['Clavicle' + s]: 'Chest', ['Arm' + s]: 'UpperArm' + s, ['Forearm' + s]: 'LowerArm' + s, ['Hand' + s]: 'Hand' + s, ['Fingers' + s]: 'Hand' + s, ['Tips' + s]: 'Hand' + s, ['Thumb' + s]: 'Hand' + s, ['Thigh' + s]: 'UpperLeg' + s, ['Calf' + s]: 'LowerLeg' + s, ['Foot' + s]: 'Foot' + s, ['Toe' + s]: 'Foot' + s });
const FROM = {}; for (const k in TO) if (!/Root|Clavicle|Fingers|Tips|Thumb|Toe/.test(k)) FROM[TO[k]] = k;
const COAT = /^(Front|Side|Back)([123])([LR])$/, FACING = { Front: [.42, .91], Side: [1, 0], Back: [.36, -.93] };
export function adaptHero(gltf) {
  const src = gltf.scene; src.updateMatrixWorld(true); let mesh; src.traverse(o => { if (o.isSkinnedMesh) mesh = o; });
  const old = mesh.skeleton.bones, at = {}; for (const b of old) at[b.name] = b.getWorldPosition(new THREE.Vector3());
  // 握拳：手指往掌心彎，右手緊、左手鬆
  const M = old.map(() => new THREE.Matrix4()), R = new THREE.Matrix4(), T = new THREE.Matrix4();
  for (const s of ['L', 'R']) {
    const h = at['Hand' + s], f = at['Fingers' + s], t = at['Tips' + s], th = at['Thumb' + s], along = f.clone().sub(h).normalize(), side = th.clone().sub(h).addScaledVector(along, -th.clone().sub(h).dot(along)).normalize();
    const inward = new THREE.Vector3(s === 'L' ? -1 : 1, 0, 0).addScaledVector(along, -along.x * (s === 'L' ? -1 : 1)).addScaledVector(side, 0).normalize(), ax = along.clone().cross(inward).normalize(), k = s === 'R' ? 1 : .42;
    const turn = (p, a) => { T.makeTranslation(p.x, p.y, p.z).multiply(R.makeRotationAxis(ax, a)).multiply(new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z)); return T.clone(); };
    const F = turn(f, 1.25 * k), P = F.clone().multiply(turn(t, 1.35 * k)); old.forEach((b, i) => { if (b.name === 'Fingers' + s) M[i].copy(F); if (b.name === 'Tips' + s) M[i].copy(P); });
  }
  // 新骨架：每根都不帶旋轉，位置取原本關節的位置
  const human = new THREE.Group(); human.name = 'Human'; const by = {}, bones = [], add = (n, p, par) => { const b = new THREE.Bone(); b.name = n; b.position.copy(p); if (par) b.position.sub(par.userData.w); b.userData.w = p.clone(); (par || human).add(b); by[n] = b; bones.push(b); return b; };
  B.forEach((n, i) => add(n, at[FROM[n]], PAR[i] < 0 ? null : by[B[PAR[i]]]));
  for (const s of ['L', 'R']) for (const k in FACING) for (let j = 1; j < 4; j++) {
    const n = k + j + s, p = at[n], q = j < 3 ? at[k + (j + 1) + s] : p.clone().add(p.clone().sub(at[k + 2 + s])), [x, z] = FACING[k], b = add(n, p, j === 1 ? by.Hips : by[k + (j - 1) + s]);
    b.userData.sw = { a: 'Hips', t: q.sub(p).toArray(), n: [s === 'L' ? x : -x, 0, z], g: .11 + .11 * j, k: .258 - .036 * j, d: .31, s: .010 + .008 * j, l: .34 + .046 * j };
  }
  const g = mesh.geometry.clone(), P = g.attributes.position, N = g.attributes.normal, J = g.attributes.skinIndex, W = g.attributes.skinWeight, n = P.count, map = old.map(b => bones.indexOf(by[TO[b.name] || b.name])), bind = mesh.matrixWorld, nm = new THREE.Matrix3().getNormalMatrix(bind);
  const p = new THREE.Vector3(), a = new THREE.Vector3(), v = new THREE.Vector3(), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), ji = new Uint8Array(n * 4), jw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    p.fromBufferAttribute(P, i).applyMatrix4(bind); a.fromBufferAttribute(N, i).applyMatrix3(nm); const q = new THREE.Vector3(), r = new THREE.Vector3(), acc = new Map(); let sum = 0;
    for (let k = 0; k < 4; k++) { const w = W.getComponent(i, k); if (!w) continue; const o = J.getComponent(i, k); sum += w; q.addScaledVector(v.copy(p).applyMatrix4(M[o]), w); r.addScaledVector(v.copy(a).transformDirection(M[o]), w); acc.set(map[o], (acc.get(map[o]) || 0) + w); }
    q.divideScalar(sum || 1).toArray(pos, i * 3); r.normalize().toArray(nor, i * 3); let k = 0; for (const [b, w] of acc) { ji[i * 4 + k] = b; jw[i * 4 + k++] = w / sum; }
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(ji, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(jw, 4)); g.computeBoundingSphere(); g.computeBoundingBox();
  const m = new THREE.SkinnedMesh(g, mesh.material); m.name = 'Body'; m.morphTargetDictionary = { ...mesh.morphTargetDictionary }; m.morphTargetInfluences = mesh.morphTargetInfluences.map(() => 0); human.add(m); human.updateMatrixWorld(true); m.bind(new THREE.Skeleton(bones), new THREE.Matrix4());
  human.userData.shared = true; for (const b of bones) delete b.userData.w; const scene = new THREE.Group(); scene.add(human); return { scene };
}
// 眨眼、受擊：計畫共用的表情模組
export function heroFace(model) { const E = createExpression(), L = findFaces(model); let t = 0, was = 0; return { shut: 0, update(dt) { t += dt; const hit = this.shut > 0 && this.shut < 1; if (hit && !was) E.hurt(); was = hit; const w = E.weights(t); if (this.shut === 1) { w.blink = 1; w.hurt = w.smile = 0; } paintExpression(L, w); } }; }
