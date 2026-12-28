// Floor 069 · MIT · AI-assisted · @luckystar7810
// 主角的動作：站、走、跑、跳。只管姿勢和跳躍的時間，不管畫面和碰撞（那些在 f069_hero.js 和試走頁）。
// tick(dt) 很便宜，跟著移動一起算；pose(dt) 每個畫面算一次，把姿勢寫進骨頭。
// 走和跑共用同一個步伐進度 u（0 = 左腳著地，.5 = 右腳著地），所以混合時腳步不會跳格。
// 起跳：看哪隻腳在前面就用那隻腳蹬地。動作檔有左腳起跳（jump）和右腳起跳（jump_r），時間一樣；程式裡 mirror = 用右腳那一版。
// 切換動作時不用淡入淡出：記下「現在的姿勢和新動作差多少、差多快」，再讓差距平滑歸零，速度也接得上，不會頓。
import * as THREE from 'three';
const Q = THREE.Quaternion, V = THREE.Vector3, { clamp, lerp, smoothstep: ss } = THREE.MathUtils, UP = .05, wrap = u => u - Math.floor(u);
// 重力不寫死：動作檔裡的跳躍可能飄得比較久，所以用動作檔的高度和騰空時間反推（this.G）。UP：離地那一刻，重心比落地時高多少公尺
const SETTLE = .075;      // 差距減半要幾秒
export const HIGH = 1.45;      // 平地跳躍的高度是動作檔的幾倍（層主 2026-12-27：再高一點）。滯空時間不變，所以重力會跟著變大
export const FALL = { g: 16, from: .85, to: 1.3, top: 32 };      // 從高處落下：重力加大到多少、從平地跳躍時間的幾倍開始加、幾倍加完、最快每秒幾公尺（層主 2026-12-27：長距離下墜要快一點）
export const PUSH = { walk: .20, run: .27, fast: [1.7, 2.2], max: .24, end: .5 };      // 起跳前最後一步：踩到步伐的哪裡才離地（走、跑）、最快每秒幾輪（走、跑）、最久幾秒、離地那一刻還剩多少速度
export class Motion {
  constructor(gltf, rig) {
    this.rig = rig; const D = rig.data, C = D.clips; this.names = Object.keys(rig.B).filter(n => !rig.chain.has(n) && !D.drivers.some(d => d.bone === n)); this.N = this.names.length; this.ix = Object.fromEntries(this.names.map((n, i) => [n, i]));
    this.scale = rig.base.getWorldScale(new V()).x;
    this.clips = {}; for (const k of ['walk', 'run', 'jump', 'jump_r']) this.clips[k] = gltf.animations.find(a => a.name === k).tracks.map(t => { const i = t.name.lastIndexOf('.'), rot = t.name.slice(i + 1) === 'quaternion', b = t.name.slice(0, i); return b in this.ix && (rot || b === 'hips') ? { i: rot ? this.ix[b] * 4 : this.N * 4, rot, f: t.createInterpolant(new Float32Array(rot ? 4 : 3)) } : null; }).filter(Boolean);
    this.walk = C.walk; this.run = C.run; [this.ta, this.tl] = C.jump.air; this.end = C.jump.sec; const T = this.T = this.tl - this.ta, h = C.jump.high, G = h => ((Math.sqrt(2 * h) + Math.sqrt(2 * (h + UP))) / T) ** 2; this.G = G(h * HIGH); const g = G(h) / this.scale; this.v0 = Math.sqrt(2 * g * C.jump.high / this.scale); this.g = g; this.sink = (this.v0 * T - .5 * g * T * T) / T;      // 動作檔裡騰空的高度。遊戲自己算高度，所以要從姿勢裡扣掉
    this.VY = this.G * T / 2; const z = () => new Float32Array(this.N * 4 + 3); [this.a, this.b, this.c, this.d, this.now, this.last, this.next] = Array.from({ length: 7 }, z); this.off = new Float32Array(this.N * 3 + 3); this.vel = new Float32Array(this.N * 3 + 3);
    this.idle = z(); const I = D.poses.idle; this.names.forEach((n, i) => (I.q[n] || [0, 0, 0, 1]).forEach((v, k) => this.idle[i * 4 + k] = v)); rig.B.hips.rest.clone().add(new V(...I.move)).toArray(this.idle, this.N * 4);
    const R = rig.B; this.floor = D.floor - (rig.restPos.hips.y - R.hips.rest.y);      // 地板在骨盆那一層座標裡的高度（根骨頭本身有高度，要扣掉，不然腳會浮起來）
    this.leg = ['L', 'R'].map(s => ({ s, thigh: R['thigh_' + s], shin: R['shin_' + s], foot: R['foot_' + s], l1: R['shin_' + s].rest.length(), l2: R['foot_' + s].rest.length(), up: 0, sole: [[0, 0, -.05], [0, 0, .5], [0, 0, 1]].map(([x, , k]) => { const t = R['toe_' + s].rest, h = rig.restPos['foot_' + s].y - D.floor; return new V(t.x * Math.max(k, 0), -h, k < 0 ? k : t.z * k + (k === 1 ? .05 : 0)); }) }));      // sole：腳跟、腳掌、腳尖在腳踝下面的位置
    this.reset();
  }
  reset() { this.S = { mode: 'ground', u: 0, t: 0, m: 0, r: 0, s: 0 }; this.time = 0; this.lift = this.vy = 0; this.off.fill(0); this.vel.fill(0); this.cut = false; this.want = 0; this.dip = 9; this.dipK = 0; this.kick = 0; this.gv = this.bv = 0; this.k = 1; this.plant = 0; this.slow = 1; this.fast = 0; this.bank = 0; this.fresh = true; for (const l of this.leg || []) l.up = 0; this.took = null; }
  get air() { return this.S.mode === 'air'; }
  // ---- 取樣：把動作檔某一秒的姿勢讀進陣列 ----
  clip(k, t, o) { const tr = this.clips[k]; o.fill(0); for (let i = 0; i < this.N; i++) o[i * 4 + 3] = 1; for (const { i, rot, f } of tr) { const v = f.evaluate(t); for (let j = 0; j < (rot ? 4 : 3); j++) o[i + j] = v[j]; } return o; }
  mix(a, b, k, o) { if (k <= 0) { if (o !== a) o.set(a); return o; } if (k >= 1) { if (o !== b) o.set(b); return o; } for (let i = 0; i < this.N; i++) Q.slerpFlat(o, i * 4, a, i * 4, b, i * 4, k); for (let i = this.N * 4; i < o.length; i++) o[i] = a[i] + (b[i] - a[i]) * k; return o; }
  rate(S) { return lerp(clamp(S.s / (this.walk.speed * this.scale), .75, 1.75) / this.walk.sec, clamp(S.s / (this.run.speed * this.scale), 1, 1.7) / this.run.sec, S.r); }      // 每秒走幾輪
  gait(S, u, o) { u = wrap(u); this.clip('walk', u * this.walk.sec, o); if (S.r > .001) { this.clip('run', u * this.run.sec, this.d); this.mix(o, this.d, S.r, o); } return o; }
  jumpAt(t, mirror, o) { this.clip(mirror ? 'jump_r' : 'jump', clamp(t, 0, this.end), o); const k = clamp(t - this.ta, 0, this.T); o[this.N * 4 + 1] -= this.v0 * k - .5 * this.g * k * k - this.sink * k; return o; }
  // 某個狀態的姿勢（純計算，不改狀態）
  sample(S, o) {
    if (S.mode === 'ground' || S.mode === 'push') { this.gait(S, S.u, this.a); return this.mix(this.idle, this.a, S.m, o); }
    if (S.mode === 'crouch' || S.mode === 'land') return this.jumpAt(S.t, S.mirror, o);
    const x = S.x; if (!S.leap) return this.jumpAt(this.ta + this.T * x, S.mirror, o);
    this.jumpAt(this.ta + this.T * (x < .45 ? x : .45 + (x - .45) * .25), S.mirror, this.b);      // 移動中跳：前半是蹬地、另一隻腳的膝蓋往上帶；後半前腳伸出去，準備踩回跑步
    const g = this.gait({ ...S, r: Math.max(S.r, .6) }, (S.mirror ? 0 : .5) - .17 * (1 - ss(x, .35, 1)), this.a); return this.mix(this.b, g, ss(x, .40, .96), o);
  }
  advance(S, dt) {      // 狀態往前走一小段時間
    if (S.mode === 'ground') S.u = wrap(S.u + dt * this.rate(S));
    else if (S.mode === 'push') { S.t += dt; const k = Math.min(1, S.t / S.D), k2 = k * k, k3 = k2 * k; S.u = wrap(S.u0 + (k3 - 2 * k2 + k) * S.m0 + (3 * k2 - 2 * k3) * S.du + (k3 - k2) * S.du * PUSH.end); }
    else if (S.mode === 'crouch') S.t += dt * (1 + 1.0 * (1 - ss(S.t, this.ta - .28, this.ta - .12)));      // 蹲低放快一點，蹬地用原速，離地的速度才接得上
    else if (S.mode === 'land') S.t += dt * 1.15;
    else if (S.mode === 'air') { S.t += dt; S.x = Math.max(S.x, Math.min(1, S.x + (1 - S.x) * dt / Math.max(S.left, dt))); S.left = Math.max(0, S.left - dt); }
    return S;
  }
  front() { const [l, r] = this.leg.map(q => this.ankle(this.now, q).z); return l >= r ? 'L' : 'R'; }      // 看畫面上現在的姿勢，不查表
  jump() { this.want = .16; }      // 落地前一點點按下也算，落地後馬上再跳
  switchTo(S, up = 0) { this.S = S; this.cut = true; this.kick = (this.kick || 0) + up; }      // up：整個人的上下速度突然變了多少（公尺／秒），也要平滑掉
  takeoff(foot, leap) { const S = this.S; this.took = foot; this.vy = this.VY; this.lift = 1e-4; this.bv = this.gv; this.dipK = 0; this.switchTo({ mode: 'air', t: 0, x: 0, left: this.T, leap, mirror: foot === 'R', r: S.r, m: 1, s: S.s, u: S.u }, this.VY); }
  /** dt 秒；speed 現在的水平速度；ground 這一步腳下地面升高了多少（下坡是負的）；bank 轉彎傾斜 -1～1。under（由試走頁給）：(往右幾公尺, 往前幾公尺) → 那裡的地面比主角腳下高多少 */
  tick(dt, speed, ground = 0, bank = 0) {
    let S = this.S; const go = speed > 1; this.gv += (clamp(ground / Math.max(dt, 1e-4), -25, 25) - this.gv) * -Math.expm1(-dt * 10); this.want -= dt; this.time += dt; this.dip += dt; S.s += (speed - S.s) * -Math.expm1(-dt * 14); const e = -Math.expm1(-dt * 9); S.r += (ss(S.s, 4.9, 9) - S.r) * e; if (S.mode !== 'push') S.m += (clamp(S.s / 1.2, 0, 1) - S.m) * -Math.expm1(-dt * (go ? 13 : 9)); this.bank += (bank - this.bank) * e;
    if (this.want > 0 && (S.mode === 'ground' || (S.mode === 'land' && S.t > this.tl + .22))) { this.want = 0;
      if (go && S.mode === 'ground') { const foot = this.front(), u = wrap(S.u + (foot === 'L' ? 0 : .5)), N = PUSH, up = lerp(N.walk, N.run, S.r); let du = wrap(up - u); if (du > .8) du = .02; const D = clamp(du / lerp(...N.fast, S.r), .06, N.max), S2 = { ...S, mode: 'push', foot, t: 0, D, u0: S.u, du, m0: Math.min(this.rate(S) * D, du * 2.5) }; this.S = S = S2; this.dip = 0; this.dipK = .045; this.dipT = D; }      // 腳步加快一點，讓前腳踩穩、身體越過去，再蹬地
      else { this.switchTo({ ...S, mode: 'crouch', t: .08, mirror: false }); S = this.S; } }
    this.advance(S, dt);
    if (S.mode === 'push' && S.t >= S.D) this.takeoff(S.foot, true);
    else if (S.mode === 'crouch' && S.t >= this.ta) this.takeoff('L', go);
    else if (S.mode === 'air') { const g = this.vy < -FALL.top ? 0 : lerp(this.G, FALL.g, ss(S.t, this.T * FALL.from, this.T * FALL.to)); this.bv += Math.max(0, this.gv - this.bv) * -Math.expm1(-dt * 5); this.lift += (this.vy + this.bv) * dt - .5 * g * dt * dt - ground; { const t = S.t; this.lift = Math.max(this.lift, .5 * (this.VY * t - .5 * this.G * t * t)); }      // bv：起跳時帶著地面上升或下降的速度，上坡才不會被地面追上；離地至少有平地跳躍的一半高
       this.vy -= g * dt;      // g：跳得比平地久，代表正往低處掉，重力逐漸加大
      const h = Math.max(0, this.lift); S.left = Math.max(.001, (this.vy + Math.sqrt(this.vy * this.vy + 2 * (g || .1) * h)) / (g || .1));
      if (this.lift <= 0 && S.t >= .12 || S.t > 9) { const fall = Math.min(-this.vy, 8); const v0 = -Math.max(this.vy, -5); this.lift = this.vy = 0; const foot = S.leap ? (S.mirror ? 'L' : 'R') : (S.mirror ? 'R' : 'L'); this.landed = foot; if (speed > 1) { this.switchTo({ mode: 'ground', u: foot === 'L' ? 0 : .5, t: 0, m: 1, r: S.r, s: S.s }, v0); this.dip = 0; this.dipK = .005 * fall; this.dipT = .30; } else this.switchTo({ mode: 'land', t: this.tl, mirror: foot === 'R', r: S.r, m: 0, s: S.s, u: foot === 'L' ? 0 : .5 }, v0); } }
    else if (S.mode === 'land' && (S.t >= this.end || (speed > .6 && S.t > this.tl + .10))) this.switchTo({ mode: 'ground', u: S.u, t: 0, m: speed > .6 ? .4 : 0, r: S.r, s: S.s });
    if (S.mode === 'air' || this.air) return; if (this.lift) this.lift = 0;
  }
  ankle(o, L) { const g = n => _q.fromArray(o, this.ix[n] * 4), h = g('hips').clone(), t = h.clone().multiply(g('thigh_' + L.s)), k = t.clone().multiply(g('shin_' + L.s)); return new V().fromArray(o, this.N * 4).add(L.thigh.rest.clone().applyQuaternion(h)).add(L.shin.rest.clone().applyQuaternion(t)).add(L.foot.rest.clone().applyQuaternion(k)); }
  /** 算出這一格的姿勢，寫進骨頭 */
  pose(dt) {
    const S = this.S, N = this.N, B = this.rig.B, P = this.sample(S, this.c), off = this.off, vel = this.vel;
    if (this.fresh) { this.now.set(P); this.last.set(P); this.fresh = false; this.cut = false; this.dtp = dt; }
    if (this.cut) { this.cut = false; const h = 1 / 240, X = this.sample(this.advance({ ...S }, h), this.next), d = this.dtp || dt;      // 新動作自己的速度。這一格新動作才剛開始、還沒往前走，所以下面補回一格（+ v * dt）
      for (let i = 0; i < N; i++) { const j = i * 4, k = i * 3; log(_q.fromArray(this.now, j), _p.fromArray(P, j), _a); log(_q.fromArray(this.now, j), _p.fromArray(this.last, j), _b); log(_q.fromArray(X, j), _p.fromArray(P, j), _c); for (let c = 0; c < 3; c++) { const v = _c.getComponent(c) / h; off[k + c] = _a.getComponent(c) + v * dt; vel[k + c] = clamp(_b.getComponent(c) / d - v, -26, 26); } }
      for (let c = 0; c < 3; c++) { const j = N * 4 + c, k = N * 3 + c; const v = (X[j] - P[j]) / h, up = c === 1 ? this.kick / this.scale : 0; off[k] = this.now[j] - P[j] + (v + up) * dt; vel[k] = clamp((this.now[j] - this.last[j]) / d - v, -4, 4) - up; } this.kick = 0; }
    { const y = 1.386 / SETTLE, e = Math.exp(-y * dt); for (let k = 0; k < off.length; k++) { const j = vel[k] + off[k] * y; off[k] = e * (off[k] + j * dt); vel[k] = e * (vel[k] - j * y * dt); } }      // 臨界阻尼：差距平滑歸零，不會晃過頭
    this.last.set(this.now); this.dtp = dt; const O = this.now; for (let i = 0; i < N; i++) exp(_a.fromArray(off, i * 3), _q).multiply(_p.fromArray(P, i * 4)).normalize().toArray(O, i * 4); for (let c = 0; c < 3; c++) O[N * 4 + c] = P[N * 4 + c] + off[N * 3 + c];
    for (let i = 0; i < N; i++) B[this.names[i]].quaternion.fromArray(O, i * 4); B.hips.position.fromArray(O, N * 4);
    // 小動作：呼吸、轉彎時往內側傾、跑很快時再往前壓
    const still = S.mode === 'ground' ? 1 - S.m : 0, br = Math.sin(this.time * 1.75) * still, fast = this.fast += (ss(S.s, 9, 30) * (S.mode === 'ground' || S.mode === 'push' ? 1 : .4) - this.fast) * -Math.expm1(-dt * 8), lean = -this.bank * .10; add(B.spine, .10 * fast + .004 * br, 0, lean); add(B.chest, .04 * fast + .014 * br, 0, lean); add(B.neck, -.07 * fast - .010 * br, 0, -lean * .8); for (const s of [1, -1]) add(B[s > 0 ? 'clavicle_L' : 'clavicle_R'], 0, 0, s * .012 * br);
    this.feet(S, dt); }
  // 腳：步幅、斜坡、落地緩衝都用「先決定腳要在哪裡，再反推膝蓋」，腳才不會插進地裡
  feet(S, dt) {
    const B = this.rig.B, hip = B.hips.position, on = S.mode === 'air' ? 0 : 1, x = this.dip / (this.dipT || .3), dip = on && x < 1 ? this.dipK / this.scale * Math.sin(Math.PI * Math.pow(x, .62)) ** 2 : 0, e = -Math.expm1(-dt * 12), k = this.k += (1 + .32 * on * S.m * (1 - S.r) * ss(S.s, 1.2, 4.4) - this.k) * e, slow = this.slow += (on * (1 - ss(S.s, 10, 20)) - this.slow) * e, push = this.off[this.N * 3 + 1] * (this.plant = on ? 1 : this.plant * Math.exp(-dt * 25));      // push：落地時身體往下沉，腳留在地上
    const L = this.leg.map(l => { _h.copy(B.hips.quaternion); const h = l.thigh.rest.clone().applyQuaternion(_h).add(hip), t = _h.clone().multiply(l.thigh.quaternion), kn = l.shin.rest.clone().applyQuaternion(t).add(h), q = t.clone().multiply(l.shin.quaternion), a = l.foot.rest.clone().applyQuaternion(q).add(kn); return { l, h, kn, a, t, q, f: q.clone().multiply(l.foot.quaternion), dy: 0, g: this.under ? clamp(this.under(a.x * this.scale, a.z * k * this.scale), -.6, .9) / this.scale : 0 }; }); for (const o of L) o.dy = clamp(o.g, -.22, .35) * slow;
    for (const o of L) { let m = 9; for (const p of o.l.sole) m = Math.min(m, _d.copy(p).applyQuaternion(o.f).y); const need = o.g > .8 ? 0 : clamp(o.g - this.lift / this.scale - (o.a.y + m - this.floor + o.dy) - .012, 0, .6); o.l.up += (need - o.l.up) * -Math.expm1(-dt * (need > o.l.up ? 45 + S.s * 8 : 16)); }      // 腳底如果比腳下的地面低，就把腳抬到地面上
    const low = Math.min(0, L[0].dy, L[1].dy); if (L[0].l.up < 1e-3 && L[1].l.up < 1e-3 && dip < 1e-4 && k < 1.001 && Math.abs(low) < 1e-4 && Math.max(L[0].dy, L[1].dy) < 1e-4 && Math.abs(push) < 1e-4) return;
    const drop = dip - low + .055 * (k - 1); hip.y -= drop; for (const o of L) { o.h.y -= drop; o.kn.y -= drop; const g = o.a.clone(); g.z = o.h.z + (g.z - o.h.z) * k; g.y += o.dy + o.l.up - push; this.reach(o, g); } }
  reach({ l, h, kn, a, t, q, f }, goal) {      // 兩節骨頭的反推：膝蓋留在原本彎的那個平面
    // 腿快打直時，距離差一點點膝蓋就會彈很多。所以越接近全長，改變越慢（gap 是離全長還差多少）；目標和原本一樣時，結果也和原本一樣
    const L = l.l1 + l.l2, s = L * .07, gap = x => x < L - s ? L - x : s * Math.exp((L - s - x) / s), u = _b.subVectors(kn, h), w = _c.subVectors(goal, h), n = w.length(), d0 = a.distanceTo(h), D = Math.max(.12, L - (L - Math.min(d0, L * .9999)) * gap(n) / gap(d0)); w.divideScalar(n); const side = _n.set(1, 0, 0).applyQuaternion(t), pole = _e.crossVectors(w, side).multiplyScalar(1); if (pole.dot(u) < 0) pole.negate(); pole.addScaledVector(w, -pole.dot(w)); if (pole.z < 0) pole.negate(); pole.normalize();
    const c = clamp((l.l1 ** 2 + D * D - l.l2 ** 2) / (2 * l.l1 * D), -1, 1), K = h.clone().addScaledVector(w, l.l1 * c).addScaledVector(pole, l.l1 * Math.sqrt(1 - c * c)), A = h.clone().addScaledVector(w, D);
    const t2 = _q.setFromUnitVectors(u.normalize(), _d.subVectors(K, h).normalize()).multiply(t).clone(), s0 = l.foot.rest.clone().applyQuaternion(t2.clone().multiply(l.shin.quaternion)).normalize(), s2 = _p.setFromUnitVectors(s0, _d.subVectors(A, K).normalize()).multiply(t2.clone().multiply(l.shin.quaternion)).clone();
    l.thigh.quaternion.copy(_h.clone().invert().multiply(t2)).normalize(); l.shin.quaternion.copy(t2.clone().invert().multiply(s2)).normalize(); l.foot.quaternion.copy(s2.invert().multiply(f)).normalize(); }
}
const _q = new Q(), _p = new Q(), _r = new Q(), _h = new Q(), _a = new V(), _b = new V(), _c = new V(), _d = new V(), _e = new V(), _n = new V();
const log = (a, b, o) => { _r.copy(b).invert().premultiply(a); if (_r.w < 0) _r.set(-_r.x, -_r.y, -_r.z, -_r.w); const s = Math.hypot(_r.x, _r.y, _r.z), k = s < 1e-7 ? 2 : 2 * Math.atan2(s, _r.w) / s; return o.set(_r.x * k, _r.y * k, _r.z * k); };      // a 比 b 多轉了多少
const exp = (v, o) => { const a = v.length(), k = a < 1e-7 ? .5 : Math.sin(a / 2) / a; return o.set(v.x * k, v.y * k, v.z * k, Math.cos(a / 2)); };
const add = (b, x, y, z) => b.quaternion.premultiply(exp(_a.set(x, y, z), _q));
