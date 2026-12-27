// Floor 069 · MIT · AI-assisted · @luckystar7810
// 角色骨架的執行部分：套姿勢、輔助骨、會晃的骨頭串（裙子、長擺、辮子、銀鈴）。遊戲和檢視頁共用。
// 用法：const rig = new CharRig(gltf.scene)；每幀先擺好身體的骨頭（或播動作），再呼叫 rig.update(秒)。
import * as THREE from 'three';
const V3 = THREE.Vector3, Q4 = THREE.Quaternion, STEP = 1 / 60, PULL = .0035, RUB = .0008, WIND = .00035, CARRY = .8;      // fall：身體往下加速（下墜）時，布一起受重力，不會留在上面翻起來。CARRY：空氣阻力有八成是跟著身體算的，蹲下時辮子和裙子才不會飄在半空      // PULL：每一步最多拉 0.35 公分，約等於重力。更大的話布壓在腿上會抖

export class CharRig {
  static has(root) { let r = false; root.traverse(o => { if (o.userData.rig) r = true; }); return r; }
  constructor(root) {
    this.B = {}; root.traverse(o => { if (o.isBone) this.B[o.name] = o; if (o.userData.rig) this.data = o.userData.rig; });
    const d = this.data; this.poses = d.poses; this.base = this.B.root.parent; for (const b of Object.values(this.B)) b.rest = b.position.clone(); this.time = 0; this.chain = new Set(); this.groups = [];
    const restPos = {}; const walk = (b, p) => { const q = p.clone().add(b.position); restPos[b.name] = q; b.children.forEach(c => c.isBone && walk(c, q)); }; walk(this.B.root, new V3()); this.restPos = restPos;
    this.col = d.colliders.map(c => ({ ...c, bone: this.B[c.bone], a0: new V3(...c.a), b0: new V3(...c.b), ra0: new V3(...c.a).add(restPos[c.bone]), rb0: new V3(...c.b).add(restPos[c.bone]), a: new V3(), b: new V3() }));
    for (const g of d.groups) {
      const J = [], id = {}, cols = g.cols.map(c => c.map((n, k) => { this.chain.add(n); id[n] = J.length; const o = new V3(...g.tail[n]); J.push({ n, bone: this.B[n], k, up: k ? id[c[k - 1]] : -1, o, len: o.length(), p: new V3(), old: new V3(), head: new V3(), q: new Q4(), pv: new V3(), pl: 0, p0: new V3(), touch: false, rest: restPos[n].clone().add(o), rh: restPos[n], rh0: restPos[c[0]] }); return id[n]; }));
      const links = []; for (const [a, b] of g.link) for (let k = 0; k < cols[a].length; k++) links.push([cols[a][k], cols[b][k], J[cols[a][k]].rest.distanceTo(J[cols[b][k]].rest)]);
      const hit = this.col.filter(c => g.hit.includes(c.tag));
      const S = g.samples.map(s => {      // 碰撞點：靜止時就比較近的，以靜止距離為準，才不會一開始就被推開
        const p = new V3(...s.p), w = {}; s.j.forEach((n, i) => { const j = J[id[n]], t = THREE.MathUtils.clamp(p.clone().sub(j.rh).dot(j.o) / (j.len * j.len), 0, 1.15); w[id[n]] = (w[id[n]] || 0) + s.w[i] * t; if (j.up >= 0) w[j.up] = (w[j.up] || 0) + s.w[i] * Math.max(0, 1 - t); });
        const e = Object.entries(w).map(([i, v]) => [+i, v]).filter(v => v[1] > .01), n2 = e.reduce((a, v) => a + v[1] * v[1], 0); return { j: s.j.map((n, i) => [id[n], s.w[i], p.clone().sub(J[id[n]].rh)]), e, n2: Math.max(n2, .05), near: hit.map(c => !!g.wrap && (c.tag === 'arm' || c.bone.name.startsWith('clavicle')) && this.seg(p, c.ra0, c.rb0, c.ra, c.rb).d < g.wrap * .01), d0: hit.map(c => { const c0 = this.seg(p, c.ra0, c.rb0, c.ra, c.rb).c; return p.clone().sub(c0).normalize(); }), r: hit.map(c => Math.min((g.gaps?.[c.tag] ?? g.gap) * .01, this.seg(p, c.ra0, c.rb0, c.ra, c.rb).d - .0005)) };
      });
      for (const c of cols) { c.par = J[c[0]].bone.parent; c.q = new Q4(); }
      const F = (g.surf || []).map(f => ({ p: new V3(...f.p), n: new V3(...f.n), j: f.j.map((n, i) => [id[n], f.w[i], new V3(...f.p).sub(J[id[n]].rh)]), P: new V3(...f.p), N: new V3(...f.n) }));
      this.groups.push({ ...g, F, J, cols, links, hit, S, parent: J[cols[0][0]].bone.parent });
    }
    for (const g of this.groups) if (g.over) { g.under = this.groups.filter(o => o.name === g.over).flatMap(o => o.F.map(f => ({ f, J: o.J }))); g.S.forEach((S, i) => { _p.set(...g.samples[i].p); this.nearest(g, S, _p); S.o0 = Math.min(g.over_gap * .01, this.above(S, _p, 1).d - .0005); }); }
    const drv = new Set(d.drivers.map(v => v.bone)); this.body = Object.values(this.B).filter(b => !this.chain.has(b.name) && !drv.has(b.name)).map(b => ({ b, a: new Q4(), c: new Q4() })); this.hp = [new V3(), new V3()]; this.h0 = STEP; this.fresh = true;
    this.reset();
  }
  seg(p, a, b, ra, rb) { const ab = _s.subVectors(b, a), t = THREE.MathUtils.clamp(_t.subVectors(p, a).dot(ab) / Math.max(ab.lengthSq(), 1e-9), 0, 1), c = _c.copy(a).addScaledVector(ab, t); return { d: c.distanceTo(p) - (ra + (rb - ra) * t), c }; }
  // 布疊在布上：找出底下那塊布離這點最近的三個表面點，再算這點在它外側多遠（負 = 陷進去了）
  nearest(g, S, p) { const b = (S.nb ||= [null, null, null]), e = (S.nd ||= [0, 0, 0]); e.fill(1e9); for (const u of g.under) { const q = u.f.P, x = q.x - p.x, y = q.y - p.y, z = q.z - p.z, d = x * x + y * y + z * z; if (d < e[2]) { let k = d < e[0] ? 0 : d < e[1] ? 1 : 2; for (let i = 2; i > k; i--) { e[i] = e[i - 1]; b[i] = b[i - 1]; } e[k] = d; b[k] = u; } } }
  _pt(g, S) { const o = new V3(); for (const [i, w, q] of S.j) o.addScaledVector(_e.copy(q).multiplyScalar(this.s).applyQuaternion(g.J[i].q).add(g.J[i].head), w); return o; }
  above(S, p, s) { let W = 0, d = 0; _on.set(0, 0, 0); _ot.set(0, 0, 0); for (const u of S.nb) { const w = 1 / (u.f.P.distanceToSquared(p) + 1e-4 * s * s); W += w; d += w * _oe.subVectors(p, u.f.P).dot(u.f.N); _on.addScaledVector(u.f.N, w); _ot.addScaledVector(u.f.P, w); } d /= W; _on.normalize(); _oe.subVectors(p, _ot.divideScalar(W)); const t = Math.sqrt(Math.max(_oe.lengthSq() - _oe.dot(_on) ** 2, 0)); return { d, t }; }
  bodyPose(P, k = 1) {      // 直接擺成某個姿勢，k = 0 原本 → 1 完全
    for (const [n, b] of Object.entries(this.B)) if (!this.chain.has(n)) { b.quaternion.identity(); if (P.q[n]) b.quaternion.slerp(_q.fromArray(P.q[n]), k); }
    this.B.hips.position.copy(this.B.hips.rest).addScaledVector(_s.fromArray(P.move), k); this.grip(P);
  }
  // 自己的兵器（骨頭 spear，掛在右手）：hold = 這個姿勢或動作有沒有拿著；slide = 手握的位置沿著槍桿移動多少（公尺）。沒有這根骨頭的角色不受影響
  grip(P, k = 1) { const b = this.B.spear; this.hold = !!P?.spear; if (b) b.position.lerp(_s.copy(b.rest).add(_t.fromArray(P?.slide || [0, 0, 0])), k); }
  drivers() { for (const d of this.data.drivers) { const q = this.B[d.src].quaternion, a = 2 * Math.acos(Math.min(1, Math.abs(q.w))) * 180 / Math.PI; this.B[d.bone].quaternion.identity().slerp(q, d.k * Math.min(1, d.max / Math.max(a * d.k, 1e-4))); } }
  pull() {      // 讀身體現在的位置
    this.drivers(); this.base.updateWorldMatrix(true, true); this.s = this.base.getWorldScale(_s).x; this.B.root.getWorldQuaternion(this.rq ||= new Q4()); this.floor = new V3(0, this.data.floor, 0).applyMatrix4(this.base.matrixWorld).y;
    for (const c of this.col) { c.a.copy(c.a0).applyMatrix4(c.bone.matrixWorld); c.b.copy(c.b0).applyMatrix4(c.bone.matrixWorld); if (c.bone.name.startsWith('clavicle')) { c.bone.getWorldQuaternion(c.sw ||= new Q4()); c.thin = this.col.find(o => o.tag === 'arm' && o.bone.parent === c.bone)?.thin || 0; } if (c.tag === 'arm') { c.bone.parent.getWorldQuaternion(_bq); _s.subVectors(c.rb0, c.ra0).normalize().applyQuaternion(_bq); (c.sw ||= new Q4()).setFromUnitVectors(_s, _d.subVectors(c.b, c.a).normalize()).multiply(_bq); c.open = 1 - THREE.MathUtils.smoothstep(Math.abs(c.bone.quaternion.w), .88, .985); c.thin = THREE.MathUtils.smoothstep(_t.set(0, 1, 0).applyQuaternion(_bq).dot(_d), .45, .85); } }      // sw：手臂只算擺動，不算自轉，斗篷才不會被手臂捲過去。thin：手舉過肩膀以後，斗篷從手臂上滑下來，不再硬披著
  }
  reset() { this.still0 = false; this.fresh = true; this.h0 = STEP; this.pull(); for (const g of this.groups) for (const S of g.S) S.dir = null; for (const g of this.groups) for (const c of g.cols) { c.at = null; c.vy = undefined; } for (const g of this.groups) { for (const c of g.cols) { const pq = c.par.getWorldQuaternion(c.q); let h = g.J[c[0]].bone.rest.clone().applyMatrix4(c.par.matrixWorld); for (const i of c) { const j = g.J[i]; j.head.copy(h); j.q.copy(pq); j.p.copy(j.o).multiplyScalar(this.s).applyQuaternion(pq).add(h); j.old.copy(j.p); h = j.p; } } } this.push(); }
  orient(g) {      // 由點的位置算每節骨頭的方向，順便把長度修回來；碰到地面就沿著地面攤開。bend／bend0：下面幾節／最上面一節最多折幾度（bend0 不寫就不限制）；low：末端離地至少幾公尺（鐵片的角比中線低）
    for (const c of g.cols) { let h = _h.copy(g.J[c[0]].bone.rest).applyMatrix4(c.par.matrixWorld), q = c.q; for (const i of c) { const j = g.J[i]; j.head.copy(h); _d.subVectors(j.p, h).normalize(); _e.copy(j.o).applyQuaternion(q).normalize(); if (g.bend && (j.k || g.bend0)) { const a = _d.angleTo(_e), mx = (j.k ? g.bend : g.bend0) * Math.PI / 180; if (a > mx) { _bq.setFromUnitVectors(_e, _d); _d.copy(_e).applyQuaternion(_b2.identity().slerp(_bq, mx / a)); } } const L = j.len * this.s, dy = this.floor + (g.low || .02) - h.y; if (_d.y * L < dy && Math.abs(dy) < L) { const r = Math.hypot(_d.x, _d.z); if (r > .05) { const k = Math.sqrt(L * L - dy * dy) / L / r; _d.set(_d.x * k, dy / L, _d.z * k); } } j.p.copy(h).addScaledVector(_d, L); j.q.setFromUnitVectors(_e, _d).multiply(q); h = j.p; q = j.q; } }
  }
  step(h = STEP) {      // h：這一步幾秒。畫面多快就算多快，布永遠停在畫面當下的時間，不會一頓一頓
    this.tick = (this.tick || 0) + 1; const f = h / STEP, f2 = f * f, fv = h / this.h0; this.h0 = h; const h_ = h; this.rest(h);
    for (const g of this.groups) {
      const pq = g.parent.getWorldQuaternion(_pq), s = this.s, fo = g.follow, th = fo && this.B[fo.bone].quaternion, fk = fo && (_d.set(0, -1, 0).applyQuaternion(th).z > 0 ? fo.fwd : fo.back); const lift = Math.max(...['thigh_L', 'thigh_R'].map(n => 2 * Math.acos(Math.min(1, Math.abs(this.B[n].quaternion.w))) * 180 / Math.PI)), slide = g.slide === undefined ? 1 : g.slide + (.5 - g.slide) * THREE.MathUtils.smoothstep(lift, 80, 110); const calm = fo && Math.abs(th.w) > .92; if (fo) _fq.copy(pq).multiply(th);      // calm：腿差不多站直了，布被推的方向慢慢回到原本那一側，蹲完起來才不會卡在腿後面
           // follow：裙子靠近腿的幾欄跟著大腿抬；slide：腿抬得很高時，布可以往旁邊滑，不會被頂到半空

      for (const c of g.cols) { let h = _h.copy(g.J[c[0]].bone.rest).applyMatrix4(c.par.matrixWorld), q = c.par.getWorldQuaternion(c.q); c.at ||= h.clone(); const mv = _m.subVectors(h, c.at).multiplyScalar(CARRY); if (g.carry_y) mv.y *= g.carry_y / CARRY; const vy = (h.y - c.at.y) / h_, fy = g.fall && c.vy !== undefined ? THREE.MathUtils.clamp(vy - c.vy, -29 * s * h_, 0) * h_ * g.fall : 0; c.vy = vy; c.at.copy(h); if (mv.length() > .1 * s) mv.set(0, 0, 0); for (const i of c) { const j = g.J[i]; j.p0.copy(j.p); j.p.y += fy; _d.subVectors(j.p, j.old).multiplyScalar(fv).sub(mv).multiplyScalar((1 - g.drag) ** f).add(mv); j.old.copy(j.p); j.p.add(_d); if (this.wind) { const wk = s * WIND * f2 * (g.air ?? 1); j.p.addScaledVector(this.wind, wk); if (g.air_y !== undefined) j.p.y += this.wind.y * wk * (g.air_y - 1); } _q.copy(q).slerp(this.rq, j.k === 0 && g.grav0 !== undefined ? g.grav0 : g.grav); if (fo) _q.slerp(_fq, fk[g.cols.indexOf(c)] * (j.k < 2 ? 1 : .35)); _e.copy(j.o).multiplyScalar(s).applyQuaternion(_q).add(h); _s.subVectors(_e, j.p).multiplyScalar(g.stiff); const pl = _s.length(), pm = (g.pull || PULL) * s; _s.multiplyScalar(f2 * (pl > pm ? pm / pl : 1)); j.p.add(_s); if (g.side) { _t.set(1, 0, 0).applyQuaternion(pq); j.p.addScaledVector(_t, _e.subVectors(_e.copy(j.rest).sub(j.rh0).multiplyScalar(s).applyQuaternion(pq).add(g.J[c[0]].head), j.p).dot(_t) * g.side * f2); }      // 左右方向拉回原位，布才不會從腿上滑下來
         h = j.p; q = j.q; } }
      if (g.over_back) { _bk.set(0, 0, -1).applyQuaternion(this.B.hips.getWorldQuaternion(_b2)); _bx.set(1, 0, 0).applyQuaternion(_b2); }      // 長擺在身體後面，裙子只能把它往後、往上推，不能往旁邊甩
      if (g.under) for (const u of g.under) { const f = u.f; f.P.set(0, 0, 0); f.N.set(0, 0, 0); for (const [i, w, o] of f.j) { const J = u.J[i]; f.P.addScaledVector(_e.copy(o).multiplyScalar(s).applyQuaternion(J.q).add(J.head), w); f.N.addScaledVector(_e.copy(f.n).applyQuaternion(J.q), w); } f.N.normalize(); }
      // out：硬的側片碰到腿時多往外側推（＋左、－右），才會披在大腿外面，不會滑到後面
      for (let it = 0; it < (g.it || 8); it++) {
        for (const [a, b, L] of g.links) { const A = g.J[a].p, C = g.J[b].p; _d.subVectors(C, A); const l = _d.length(), lo = L * s * .6, hi = L * s * 1.12, t = l > hi ? hi : l < lo ? lo : 0; if (t) { _d.multiplyScalar((l - t) / l / 2); A.add(_d); C.sub(_d); } }
        this.orient(g);
        for (const S of g.S) for (let m = 0; m < g.hit.length; m++) {
          const c = g.hit[m]; _p.set(0, 0, 0); for (const [i, w, o] of S.j) _p.addScaledVector(_e.copy(o).multiplyScalar(s).applyQuaternion(g.J[i].q).add(g.J[i].head), w);
          const r = this.seg(_p, c.a, c.b, c.ra * s, c.rb * s), need = S.r[m] * s - r.d - (S.near[m] ? (c.thin * .05 - (c.open || 0) * Math.max(0, (g.lift || 0) * .01 - S.r[m]) * THREE.MathUtils.smoothstep(S.n2, .25, .5)) * s : 0);
          if (S.near[m]) {      // wrap：斗篷貼著手臂的那一側固定不變，手臂抬多高都披在外面
            _d.subVectors(_p, r.c); _t.copy(S.d0[m]).applyQuaternion(c.sw); const l = _d.length(), R = l + need, b = _d.dot(_t); if (need <= 0 && (b > 0 || l > R * 1.7 || c.thin > .3)) continue; if (c.thin > .97) continue; _e.copy(_d).normalize().addScaledVector(_t, 1.2).normalize(); const b2 = _d.dot(_e), a = -b2 + Math.sqrt(Math.max(b2 * b2 - l * l + R * R, 0)); if (a <= 0) continue; _d.copy(_e).multiplyScalar(a / S.n2); for (const [i, w] of S.e) { const J = g.J[i], q = _d.length() * w; if (q > J.pl) { J.pl = q; J.pv.copy(_d).multiplyScalar(w); } } continue;
          }
          if (need <= 0) { if (S.dir?.[m] && need < -.03 * s) delete S.dir[m]; continue; } _d.subVectors(_p, r.c); const R = _d.length() + need; if (g.slide !== undefined && c.tag !== 'arm' && c.tag !== 'fore') {      // 布不容易往旁邊滑開：左右方向的推力打折，再補足前後方向
            _e.set(1, 0, 0).applyQuaternion(pq); _t.copy(_d).addScaledVector(_e, (slide - 1) * _d.dot(_e)).normalize(); const pv = (S.dir ||= {})[m]; if (calm) _t.addScaledVector(_c.copy(S.d0[m]).applyQuaternion(pq), 2).normalize(); else if (pv) _t.addScaledVector(pv, .8).normalize(); (S.dir[m] ||= new V3()).copy(_t);      // 沿用上一次推的方向，夾在兩個東西中間時才不會來回跳
            // 推的量有上限：擦到邊緣時才不會推過頭；陷得深才全力推
            const b = _d.dot(_t), q2 = b * b - _d.lengthSq() + R * R, back = calm && b < 0; _d.copy(_t).multiplyScalar(Math.min(-b + Math.sqrt(Math.max(q2, 0)), back ? .002 * s * f : need * (2 + 1000 * Math.max(0, need / s - .003))) / S.n2); } else if (g.out) { _e.set(g.out, 0, 0).applyQuaternion(pq); _t.copy(_d).normalize().add(_e).normalize(); const b = _d.dot(_t), q2 = b * b - _d.lengthSq() + R * R; _d.copy(_t).multiplyScalar(Math.min(-b + Math.sqrt(Math.max(q2, 0)), need * 3) / S.n2); } else _d.normalize().multiplyScalar(need / S.n2); for (const [i, w] of S.e) { const J = g.J[i], l = _d.length() * w; if (l > J.pl) { J.pl = l; J.pv.copy(_d).multiplyScalar(w); } }      // 每點只記最大的一次推力；全部相加會推過頭而抖動
        }
        if (g.under) for (let n = 0; n < g.S.length; n++) { const S = g.S[n];      // 外層的布不能掉到內層底下
          _p.set(0, 0, 0); for (const [i, w, o] of S.j) _p.addScaledVector(_e.copy(o).multiplyScalar(s).applyQuaternion(g.J[i].q).add(g.J[i].head), w); if (it === 0 && (n + this.tick) % 2 === 0) this.nearest(g, S, _p);
          const r = this.above(S, _p, s), need = Math.min(S.o0 * s - r.d, .015 * s); _on.y *= THREE.MathUtils.smoothstep(_p.y - this.floor, .05 * s, .25 * s); if (g.over_back) { _on.addScaledVector(_bx, -.85 * _on.dot(_bx)); if (_on.lengthSq() < .16 || _on.dot(_bk) < -.25) continue; _on.addScaledVector(_bk, .5); } if (_on.lengthSq() < .09) continue; _on.normalize(); if (need <= 0 || r.t > .035 * s || r.d < -.12 * s) continue; for (const [i, w] of S.e) { const J = g.J[i], l = need / S.n2 * w; if (l > J.pl) { J.pl = l; J.pv.copy(_on).multiplyScalar(l); } }
        }
        for (const j of g.J) if (j.pl > 0) { j.p.add(j.pv); j.old.addScaledVector(j.pv, .9); j.pl = 0; j.touch = true; }      // old 一起移：推開不會變成速度
        for (const j of g.J) if (j.p.y < this.floor + .02) j.p.y = this.floor + .02;
      }
      this.orient(g);
      // 摩擦：碰到身體的布，動得越慢越容易停住，不會一直微微抖
      const ru = RUB + .006 * THREE.MathUtils.smoothstep(this.quiet, 1, 3); for (const j of g.J) if (j.touch || this.quiet > 1) { j.touch = false; const m = _d.subVectors(j.p, j.p0), l = m.length(), k = ru * f * s / (l + ru * f * s); j.p.addScaledVector(m, -k); j.old.addScaledVector(m, -k); }
      if (g.kick) {      // 速度一次最多變這麼多（公尺／秒，以 1/60 秒計）：布滑過膝蓋時分幾格過去，不會一格彈開，也不會來回抖
        for (const j of g.J) { const v = (j.v ||= new V3()), mx = g.kick * s * f; _d.subVectors(j.p, j.p0).divideScalar(h); _e.subVectors(_d, v); const l = _e.length(); if (this.still0 && l > mx) { _t.copy(_e).multiplyScalar((mx / l - 1) * h); j.p.add(_t); j.old.add(_t); _d.addScaledVector(_e, mx / l - 1); } const vm = (g.vmax ?? 99) * s, vl = _d.length(); if (this.still0 && vl > vm) { _t.copy(_d).multiplyScalar((vm / vl - 1) * h); j.p.add(_t); j.old.add(_t); _d.multiplyScalar(vm / vl); } if (j.p.y < this.floor + .02) j.p.y = this.floor + .02; v.copy(_d); }
        this.orient(g);
      }
      for (const j of g.J) { const v = _d.subVectors(j.p, j.old), l = v.length(), mx = .12 * s * f; if (l > mx) j.old.copy(j.p).addScaledVector(v, -mx / l); }      // 太快會抖，限速
    }
  }
  rest(h) {      // 身體停住多久了：停超過 1 秒，布的靜摩擦慢慢變大，才會真的停下來，不會一直微微抖。身體一動就歸零
    const df = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.z - b.z) + Math.abs(a.w - b.w), L = (this.rq0 ||= this.body.map(() => new Q4())), hw = this.B.hips.getWorldPosition(_s), hq = this.B.hips.getWorldQuaternion(_q); let m = (this.hw0 ||= new V3()).distanceTo(hw) + df(this.hq0 ||= new Q4(), hq); this.hw0.copy(hw); this.hq0.copy(hq);
    this.body.forEach((o, i) => { m = Math.max(m, df(L[i], o.b.quaternion)); L[i].copy(o.b.quaternion); }); this.quiet = m < 1e-6 && !this.wind ? (this.quiet || 0) + h : 0;
  }
  push() { this.still0 = true; for (const g of this.groups) { for (const c of g.cols) { let q = c.par.getWorldQuaternion(c.q); for (const i of c) { const j = g.J[i]; j.bone.quaternion.copy(_q.copy(q).invert().multiply(j.q)); q = j.q; } } } this.base.updateWorldMatrix(true, true); }
  // this.wind：移動時迎面的風（世界座標，公尺／秒），例如往前跑 4 m/s 就給 (0, 0, -4)。布會往後飄、貼著腿
  update(dt) {
    dt = Math.min(dt, .1); if (!(dt > 1e-5)) { this.pull(); this.push(); return; }
    const hips = this.B.hips, n = Math.max(1, Math.ceil(dt / STEP - .3)), [h0, h1] = this.hp; for (const o of this.body) { o.c.copy(o.b.quaternion); if (this.fresh) o.a.copy(o.c); } h1.copy(hips.position); if (this.fresh) h0.copy(h1); this.fresh = false;
    for (let i = 1; i <= n; i++) {      // 畫面慢的時候拆成幾小步，身體的姿勢也跟著補間
      if (n > 1) { const k = i / n; for (const o of this.body) o.b.quaternion.copy(o.a).slerp(o.c, k); hips.position.lerpVectors(h0, h1, k); }
      this.pull(); this.step(dt / n);
    }
    for (const o of this.body) o.a.copy(o.c); h0.copy(h1); this.push();
  }
  settle(P, n = +(globalThis.RAMP || 70), rest = 110) { this.bodyPose(P, 0); this.reset(); for (let i = 1; i <= n + rest; i++) { const t = Math.min(1, i / n); this.bodyPose(P, t * t * (3 - 2 * t)); this.pull(); this.step(); } this.push(); }      // 從原本姿勢慢慢擺過去再等布停下來：截圖用
}
const _bk = new V3(), _bx = new V3(), _on = new V3(), _ot = new V3(), _oe = new V3(), _m = new V3(), _s = new V3(), _t = new V3(), _c = new V3(), _h = new V3(), _d = new V3(), _e = new V3(), _p = new V3(), _q = new Q4(), _pq = new Q4(), _fq = new Q4(), _bq = new Q4(), _b2 = new Q4();
