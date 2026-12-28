// 身體：把共用動作片段套到各角色的骨架。腿用雙骨 IK 落在片段記錄的腳踝位置，手可再用 IK 抓東西
import * as THREE from 'three';
import { Avatar } from './avatar.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { B, PAR } from './motion.js';
import { clamp } from './util.js';
import { figure } from './dust.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const a0 = V(), a1 = V(), a2 = V(), a3 = V(), a4 = V(), a5 = V(), a6 = V(), a7 = V(), r0 = Q(), r1 = Q(), XX = V(1, 0, 0), DOWN = V(0, -1, 0), UP = V(0, 1, 0);
// 標準姿勢（T 字站姿）裡，每段四肢朝向子骨的方向
const CH = { UpperArmL: ['LowerArmL', 1, 0], LowerArmL: ['HandL', 1, 0], UpperArmR: ['LowerArmR', -1, 0], LowerArmR: ['HandR', -1, 0], UpperLegL: ['LowerLegL', 0, -1], LowerLegL: ['FootL', 0, -1], UpperLegR: ['LowerLegR', 0, -1], LowerLegR: ['FootR', 0, -1] };
export const GRIP = V(-.22, 0, 1).normalize(); // 右手握拳時武器的方向（標準姿勢）
const EX = /^(Clavicle|Fingers|Tips|Thumb|Toe)[LR]$/;
export class Body {
  constructor(glb, scale = 1) {
    this.model = clone(glb.scene); this.model.scale.setScalar(scale); this.b = {}; const lo = {}; this.model.traverse(o => { if (o.isMesh && o.name.startsWith('Low')) lo[o.name.slice(3)] = o; }); for (const k in lo) lo[k].removeFromParent(); this.model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; if (o.name === 'Face') this.faceMesh = o; else if (o.name === 'Body' || !this.mesh) { this.mesh = o; figure(o.material); } } else if (B.includes(o.name)) this.b[o.name] = o; else if (EX.test(o.name)) (this.x ||= {})[o.name] = o; });
    this.G = [[this.mesh, this.mesh?.geometry, lo.Body?.geometry], [this.faceMesh, this.faceMesh?.geometry, lo.Face?.geometry]].filter(q => q[0] && q[2]); // 精簡面：lod(true) 換上
    const b = this.b; this.L = B.map(n => b[n]); this.rest = {}; for (const n of B) this.rest[n] = b[n].position.clone();
    if (this.x) for (const s of ['L', 'R']) { this.rest['UpperArm' + s].add(this.x['Clavicle' + s].position); for (const n of ['Fingers', 'Tips', 'Thumb']) this.x[n + s].userData.v = V().fromArray(this.x[n + s].userData.ax); }
    this.sh = { L: this.rest.UpperArmL.clone(), R: this.rest.UpperArmR.clone() }; this.grip = { L: [.35, .2], R: [.35, .2] }; // 肩膀在胸口座標的位置；[手指, 拇指] 彎曲 0–1
    this.C = B.map(n => { const c = CH[n]; return c ? Q().setFromUnitVectors(b[c[0]].position.clone().normalize(), a0.set(c[1], c[2], 0)) : Q(); }); this.C[7].copy(this.C[6]); this.C[10].copy(this.C[9]); this.Ci = this.C.map(q => q.clone().invert());
    const ul = b.UpperLegL.position, ur = b.UpperLegR.position; this.hcO = ul.clone().add(ur).multiplyScalar(.5); this.H = b.Hips.position.y + this.hcO.y; this.hw = Math.abs(ul.x - ur.x) / 2;
    this.lu = b.LowerLegL.position.length(); this.ll = b.FootL.position.length(); this.ank = b.Hips.position.y + ul.y + b.LowerLegL.position.y + b.FootL.position.y;
    this.arm = { L: [b.LowerArmL.position.length(), b.HandL.position.length()], R: [b.LowerArmR.position.length(), b.HandR.position.length()] };
    this.W = B.map(() => Q()); this.fk = [V(), V()]; this.off = [V(), V()]; this.fy = [0, 0]; this.lean = Q(); this.wide = 1; this.drop = 0; this.avatar = Avatar.of(this.model); this.skins = this.avatar ? Object.values(this.avatar.mesh) : [this.mesh, this.faceMesh].filter(Boolean);
  }
  // on：近到看得出影子才投影。臉的影子在頭裡面，精簡面時省掉
  cast(on) { const f = on && !this.isLow; if (this.mesh.castShadow !== on) this.mesh.castShadow = on; if (this.faceMesh && !this.avatar && this.faceMesh.castShadow !== f) this.faceMesh.castShadow = f; }
  lod(low) { if (this.isLow === low) return; this.isLow = low; if (this.avatar && !Avatar.low) { this.avatar.low = low; for (const o of this.skins) { const { hi, lo } = o.userData; if (hi) o.geometry.setDrawRange(low ? hi : 0, low ? lo : hi); } } for (const [m, a, b] of this.G) m.geometry = low ? b : a; }
  // 武器 +y 對準握拳方向
  gripTo(o, S, r = .024) { const i = S === 'R' ? 10 : 7, sg = S === 'R' ? -1 : 1, g = V(GRIP.x * -sg, 0, GRIP.z), f = V(sg, 0, 0), x = V().crossVectors(g, f).normalize(); f.crossVectors(x, g); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(f, g, x.negate())).premultiply(this.Ci[i]); const f0 = this.x?.['Fingers' + S]; if (f0) { const al = f0.position.clone().normalize(), inn = V().crossVectors(f0.userData.v, al).normalize(); o.position.copy(al).multiplyScalar(.074).addScaledVector(inn, r); } /* 握在掌心，不是手背 */ else o.position.set(sg, 0, 0).applyQuaternion(this.Ci[i]).multiplyScalar(.085); }
  // 腳踝在模型座標的目標（未加鎖地修正）
  foot(P, s, o) { const H = this.H; return o.set(P[71 + s * 3] * H * this.wide + (s ? -1 : 1) * (this.hw - .0955 * H), P[72 + s * 3] * H + this.ank, P[73 + s * 3] * H); }
  pose(P) {
    const b = this.b, W = this.W, H = this.H;
    for (let i = 0; i < 17; i++) { const q = W[i]; q.fromArray(P, i * 4); if (PAR[i] >= 0) q.premultiply(W[PAR[i]]); else q.premultiply(this.lean); }
    const hp = b.Hips.position; hp.set(P[68], P[69], P[70]).multiplyScalar(H).applyQuaternion(this.lean).sub(a1.copy(this.hcO).applyQuaternion(W[0])); hp.y -= this.drop;
    // 兩腿都要搆得到地：太長就把重心放低
    let low = 0; const mx = (this.lu + this.ll) * .9985; for (let s = 0; s < 2; s++) { this.foot(P, s, this.fk[s]).add(this.off[s]); const h = a1.copy(this.rest[s ? 'UpperLegR' : 'UpperLegL']).applyQuaternion(W[0]).add(hp), dx = this.fk[s].x - h.x, dz = this.fk[s].z - h.z, r = mx * mx - dx * dx - dz * dz; if (r > 0) low = Math.max(low, h.y - this.fk[s].y - Math.sqrt(r)); } hp.y -= Math.min(low, .12);
    for (let s = 0; s < 2; s++) {
      const u = s ? 14 : 11, hip = a1.copy(this.rest[s ? 'UpperLegR' : 'UpperLegL']).applyQuaternion(W[0]).add(hp), du = a2.copy(DOWN).applyQuaternion(W[u]), dl = a3.copy(DOWN).applyQuaternion(W[u + 1]), ax = a4.copy(this.fk[s]).sub(hip), D = clamp(ax.length(), .1, mx); ax.normalize();
      const po = a5.copy(du).multiplyScalar(this.lu).add(a6.copy(dl).multiplyScalar(this.ll)).normalize(), k = a6.copy(du).addScaledVector(po, -du.dot(po)); if (k.lengthSq() < 4e-4) k.addScaledVector(a7.set(0, 0, 1).applyQuaternion(W[u]), .03); k.addScaledVector(ax, -k.dot(ax)).normalize(); // 片段裡膝蓋的方向
      const c = clamp((this.lu * this.lu + D * D - this.ll * this.ll) / (2 * this.lu * D), -1, 1), nu = a7.copy(ax).multiplyScalar(c).addScaledVector(k, Math.sqrt(1 - c * c)); W[u].premultiply(r0.setFromUnitVectors(du, nu)); const nl = ax.multiplyScalar(D).addScaledVector(nu, -this.lu).normalize(); W[u + 1].premultiply(r0.setFromUnitVectors(dl, nl)); if (this.fy[s]) W[u + 2].premultiply(r0.setFromAxisAngle(UP, this.fy[s]));
    }
    this.sh.L.copy(this.rest.UpperArmL).addScaledVector(a1.fromArray(P, 77), H * .8); this.sh.R.copy(this.rest.UpperArmR).addScaledVector(a1.fromArray(P, 80), H * .8);
  }
  shoulder(S, o) { const b = this.b, W = this.W; return o.copy(this.sh[S]).applyQuaternion(W[2]).add(a1.copy(this.rest.Chest).applyQuaternion(W[1])).add(a1.copy(this.rest.Spine).applyQuaternion(W[0])).add(b.Hips.position); }
  hand(S, o) { const i = S === 'R' ? 8 : 5, sg = S === 'R' ? -1 : 1, [la, lb] = this.arm[S]; return this.shoulder(S, o).add(a1.set(sg * la, 0, 0).applyQuaternion(this.W[i])).add(a1.set(sg * lb, 0, 0).applyQuaternion(this.W[i + 1])); }
  head(o) { const W = this.W; return o.copy(this.rest.Head).applyQuaternion(W[3]).add(a1.copy(this.rest.Neck).applyQuaternion(W[2])).add(a1.copy(this.rest.Chest).applyQuaternion(W[1])).add(a1.copy(this.rest.Spine).applyQuaternion(W[0])).add(this.b.Hips.position); }
  // 手臂 IK：手腕到 T（模型座標），手肘保持在原本的方向；pole 可指定手肘方向
  reach(S, T, w, pole) {
    if (w < .01) return; const i = S === 'R' ? 8 : 5, sg = S === 'R' ? -1 : 1, [la, lb] = this.arm[S], W = this.W; const sh = this.shoulder(S, a2), du = a3.set(sg, 0, 0).applyQuaternion(W[i]), dl = a4.set(sg, 0, 0).applyQuaternion(W[i + 1]); const cur = a5.copy(sh).addScaledVector(du, la).addScaledVector(dl, lb); const ax = a6.copy(T).sub(cur).multiplyScalar(w).add(cur).sub(sh), D = clamp(ax.length(), .12, (la + lb) * .997); ax.normalize();
    const k = a7.copy(pole || du); if (!pole) { const po = cur.sub(sh).normalize(); k.addScaledVector(po, -du.dot(po)); if (k.lengthSq() < .004) k.addScaledVector(DOWN, .2); } k.addScaledVector(ax, -k.dot(ax)).normalize(); const c = clamp((la * la + D * D - lb * lb) / (2 * la * D), -1, 1), nu = cur.copy(ax).multiplyScalar(c).addScaledVector(k, Math.sqrt(1 - c * c)); r1.copy(W[i + 1]).invert().multiply(W[i + 2]); W[i].premultiply(r0.setFromUnitVectors(du, nu)); const nl = ax.multiplyScalar(D).addScaledVector(nu, -la).normalize(); W[i + 1].premultiply(r0.setFromUnitVectors(dl, nl)); W[i + 2].copy(W[i + 1]).multiply(r1);
  }
  // 轉手腕讓武器朝 d
  aim(d, w) { if (w < .01) return; const W = this.W[10], c = a2.copy(GRIP).applyQuaternion(W); r0.setFromUnitVectors(c, a3.copy(d).normalize()); W.premultiply(r1.identity().slerp(r0, w)); }
  // 視線：把臉轉向 d，脖子分擔一半，保留片段裡原本的小動作
  gaze(d, w) { if (w < .01) return; const W = this.W, f = a2, g = a3.copy(d).normalize(); for (const [j, k] of [[3, .45], [4, 1]]) { f.set(0, 0, 1).applyQuaternion(W[j]); r1.identity().slerp(r0.setFromUnitVectors(f, g), w * k); W[j].premultiply(r1); if (j === 3) W[4].premultiply(r1); } }
  write() { const W = this.W; for (let i = 0; i < 17; i++) { const p = PAR[i]; r1.copy(W[i]).multiply(this.C[i]); if (p >= 0) r1.premultiply(r0.copy(W[p]).multiply(this.C[p]).invert()); this.L[i].quaternion.copy(r1); } if (this.x) this.extra(); else { this.b.UpperArmL.position.copy(this.sh.L); this.b.UpperArmR.position.copy(this.sh.R); } }
  // 規範的 46 根骨：動作片段沒有的關節在這裡補。鎖骨帶著肩膀走、手指照握法彎、腳跟離地時腳趾留在地上
  extra() {
    const { x, b, W } = this; for (let s = 0; s < 2; s++) {
      const S = s ? 'R' : 'L', c = x['Clavicle' + S], arm = b['UpperArm' + S], d = a1.copy(this.sh[S]).sub(c.position); c.quaternion.setFromUnitVectors(a2.copy(this.rest['UpperArm' + S]).sub(c.position).normalize(), a3.copy(d).normalize()); r0.copy(c.quaternion).invert(); arm.position.copy(d).applyQuaternion(r0); arm.quaternion.premultiply(r0);
      const [f, t] = this.grip[S], F = x['Fingers' + S], T = x['Tips' + S], H = x['Thumb' + S]; F.quaternion.setFromAxisAngle(F.userData.v, 1.25 * f); T.quaternion.setFromAxisAngle(T.userData.v, 1.35 * f); H.quaternion.setFromAxisAngle(H.userData.v, 1.1 * t);
      const i = s ? 16 : 13, toe = x['Toe' + S], fw = a4.set(0, 0, 1).applyQuaternion(W[i]), h = this.fk[s].y + a5.copy(toe.position).applyQuaternion(W[i]).y, up = Math.atan2(-fw.y, Math.hypot(fw.x, fw.z)); toe.quaternion.setFromAxisAngle(XX, -clamp(up, 0, 1) * (1 - clamp((h - .06) / .14, 0, 1)));
    }
  }
}
