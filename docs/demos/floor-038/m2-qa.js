// AI-assisted（Claude Code）· 第 38 層 M2 第一段 ?qa=1 快速自測：路線（同一套碰撞）、高差、遮擋（解析地形＋實際網格抽驗）、
// 初見可讀性、效能（1080p 整幀含陰影更新）。射線分幀執行。結果顯示在左上角表格，並寫入 window.__m2qa 與 console。
import * as M2 from './m2-world.js';
import { PROBES } from './m2-build.js';

export async function runQa(api) {
  const { THREE, WD, camera, renderer } = api, { EYE, D2R } = WD, R2D = 180 / Math.PI;
  const box = document.getElementById('qa'), rows = [];
  box.hidden = false;
  let phase = '執行中…';
  const pct = (v) => `${(v * 100).toFixed(0)}%`;
  function render(done) {
    const fails = rows.filter((r) => r.ok === false).length;
    box.dataset.state = done ? (fails ? 'fail' : 'pass') : '';
    const h = document.createElement('h3');
    h.textContent = `M2 科里基昂初見自測｜${done ? (fails ? `✗ ${fails} 項未過` : '✓ 全部通過') : phase}（${rows.length} 項）`;
    const t = document.createElement('table');
    t.innerHTML = '<tr><th>組</th><th>項目</th><th>實測</th><th>判準</th><th></th></tr>';
    for (const r of rows) {
      const tr = t.insertRow();
      [r.group, r.item, r.value, r.rule].forEach((v) => { tr.insertCell().textContent = v; });
      const c = tr.insertCell();
      c.textContent = r.ok === true ? '✓' : r.ok === false ? '✗' : '・'; c.className = r.ok === true ? 'ok' : r.ok === false ? 'ng' : 'na';
    }
    box.replaceChildren(h, t);
  }
  const add = (group, item, value, rule, ok) => { rows.push({ group, item, value: String(value), rule, ok }); render(false); };
  const tick = () => new Promise((r) => setTimeout(r, 0));
  const vp = (id) => api.vps.find((v) => v.id === id);
  const eyeAt = (x, n) => [x, n, WD.walkY('m2', x, n) + EYE];
  const P = M2.M2PATH.pts;

  try {
    // 量測條件：固定 1920×1080、像素比 1（畫布仍由 CSS 鋪滿視窗）
    renderer.setPixelRatio(1); renderer.setSize(1920, 1080, false);
    camera.aspect = 16 / 9; camera.updateProjectionMatrix();
    await api.frames(2);

    // ---------- A 路線：到達、碰撞、路坡
    phase = '路線…'; render(false); await tick();
    const bad = api.vps.filter((v) => !WD.inside(v.seg, v.x, v.n)).map((v) => v.name);
    add('路線', '視點都在可走路面', bad.length ? `不在：${bad.join('、')}` : `${api.vps.length} 個皆在`, '全部', !bad.length);
    const walk = (pts) => {
      let [x, n] = pts[0], len = 0, jump = 0, py = WD.walkY('m2', x, n);
      for (let i = 1; i < pts.length; i++) {
        const [tx, tn] = pts[i];
        let guard = Math.hypot(tx - x, tn - n) * 6 + 200;
        for (;;) {
          const d = Math.hypot(tx - x, tn - n);
          if (d < 0.5) break;
          if (--guard < 0) return { ok: false, len, at: i };
          const st = Math.min(0.5, d), [nx, nn] = WD.tryMove('m2', x, n, ((tx - x) / d) * st, ((tn - n) / d) * st);
          len += Math.hypot(nx - x, nn - n); x = nx; n = nn;
          const y = WD.walkY('m2', x, n); jump = Math.max(jump, Math.abs(y - py)); py = y;
        }
      }
      return { ok: true, len, jump };
    };
    const rp = WD.ROUTES.m2.map((r) => r.p), fwd = walk(rp);
    await tick();
    const back = walk([...rp].reverse());
    add('路線', '去程 林口→下山路→初見→城門→廣場', fwd.ok ? `走完 ${fwd.len.toFixed(0)} m・每 0.5 m 最大高差 ${fwd.jump.toFixed(2)} m` : `第 ${fwd.at} 個路點被擋`, '連續抵達、無跳接（≤ 0.15 m）', fwd.ok && fwd.jump <= 0.15);
    add('路線', '回程 廣場→林口（雙向）', back.ok ? `走完 ${back.len.toFixed(0)} m・最大高差 ${back.jump.toFixed(2)} m` : `第 ${back.at} 個路點被擋`, '連續抵達、無跳接', back.ok && back.jump <= 0.15);
    let gMax = 0, gAt = 0, dgMax = 0, offMax = 0, prevG = null;
    for (let i = 0; i < M2.IDX_GATE; i++) {
      const ds = P[i + 1][3] - P[i][3], g = (P[i][2] - P[i + 1][2]) / ds;
      if (Math.abs(g) > gMax) { gMax = Math.abs(g); gAt = P[i][3]; }
      if (prevG !== null) dgMax = Math.max(dgMax, Math.abs(g - prevG));
      prevG = g;
      offMax = Math.max(offMax, Math.abs(WD.height(P[i][0], P[i][1]) - P[i][2]));
    }
    add('路線', '下山路坡度', `最大 ${pct(gMax)}（里程 ${gAt.toFixed(0)} m）・相鄰段坡差最大 ${(dgMax * 100).toFixed(1)}%・全長 ${M2.L_GATE.toFixed(0)} m（初見 ${M2.L_RV.toFixed(0)} m）`, '≤ 14%、坡差 ≤ 3%', gMax <= 0.14 && dgMax <= 0.03);
    add('路線', '路面與地形吻合（不穿地、不懸空）', `路心地形與設計路面最大差 ${offMax.toFixed(2)} m`, '≤ 0.10 m', offMax <= 0.1);
    let wOff = 0;
    for (const p of WD.WPATH.pts) wOff = Math.max(wOff, Math.abs(WD.height(p[0], p[1]) - p[2]));
    const mouth = vp('mouth'), mEye = eyeAt(mouth.x, mouth.n);
    add('路線', 'M1 林徑與林口鏡位未動', `林徑地形差最大 ${wOff.toFixed(2)} m・林口地面 +${(mEye[2] - EYE).toFixed(2)}・方位 ${mouth.bearing}° 俯仰 ${mouth.pitch}°`, '≤ 0.6 m・+152.25・80°／3°', wOff <= 0.6 && Math.abs(mEye[2] - EYE - 152.25) < 0.02 && mouth.bearing === 80 && mouth.pitch === 3);
    const push = (x, n, bearing, dist) => { const b = bearing * D2R; for (let i = 0; i < dist * 4; i++) [x, n] = WD.tryMove('m2', x, n, Math.sin(b) * 0.25, Math.cos(b) * 0.25); return [x, n]; };
    let side = 0;
    for (const s of [120, 420, 700, M2.L_RV + 150]) {
      const i = M2.idxAt(s), b = M2.bearingTo(P[i], P[i + 1]);
      for (const off of [90, -90]) { const q = push(P[i][0], P[i][1], b + off, 30), r = M2.M2PATH.query(q[0], q[1], 60); side = Math.max(side, r ? r.d : 99); }
    }
    const gate = M2.fromC(0, 0);
    let gv = 0; // 門洞段（|u| < 6）內朝門塔橫推：滑動後可沿路前進，但在門洞內不得超出路寬
    { let [x, n] = gate; for (let i = 0; i < 120; i++) { [x, n] = WD.tryMove('m2', x, n, Math.sin(45 * D2R) * 0.25, Math.cos(45 * D2R) * 0.25); const [u, v] = M2.toC(x, n); if (Math.abs(u) < 6) gv = Math.max(gv, Math.abs(v)); } }
    const pv =M2.toC(...push(M2.POOL_PT[0], M2.POOL_PT[1], 225, 80))[1];
    add('路線', '碰撞：路緣／城門門洞／水池邊', `側推離路心最遠 ${side.toFixed(1)} m・門洞內橫移 ${gv.toFixed(1)} m・廣場朝水池止於 v ${pv.toFixed(1)}`, `≤ ${M2.M2_PATH_HW + 0.3}・≤ ${M2.CITY.gateHW}（不穿牆）・≥ ${M2.CITY.plaza[2]}（不落水）`, side <= M2.M2_PATH_HW + 0.3 && gv <= M2.CITY.gateHW && pv >= M2.CITY.plaza[2] - 0.01);

    // ---------- B 高差
    const rvG = WD.height(M2.RV[0], M2.RV[1]), gG = WD.height(gate[0], gate[1]), rq = WD.RIVER.query(gate[0], gate[1], 4000), wl = rq ? WD.RIVER.at(rq, 2) : NaN;
    add('高差', '初見點高出平原', `初見 +${rvG.toFixed(1)}・平原／城門 +${gG.toFixed(1)}・高出 ${(rvG - gG).toFixed(1)} m`, '40–60 m', rvG - gG >= 40 && rvG - gG <= 60);
    // 世界零點＝A2 定義的西南平原寬河段常水面（y = 0）：城門以世界水準判定；最近河段是上游局部水面，只記錄不判定
    add('高差', '林口高出平原／城門相對世界水準（西南寬河常水面＝0）', `${(mEye[2] - EYE - gG).toFixed(0)} m／+${gG.toFixed(1)} m`, '約 140 m／+12±3 m', Math.abs(mEye[2] - EYE - gG - 140) < 6 && Math.abs(gG - 12) <= 3);
    add('高差', '最近河段實際水面（局部河段，僅記錄）', `水面 +${wl.toFixed(1)}・城門高出該河段 ${(gG - wl).toFixed(1)} m`, '記錄', null);
    add('高差', '城區前低後高', `外城 +${M2.cityFloor(0)}→+${M2.cityFloor(240)}・洞內階地 +${M2.tierTop(0)}→+${M2.tierTop(M2.CAVE.tierN - 1)}・洞口拱頂 +${M2.CAVE.apex0}・岩額 +${M2.frontTop(0)}・洞深 ${M2.CAVE.depth} m・洞寬 ${M2.CAVE.hw * 2} m`, '記錄（暫定值）', null);

    // ---------- C 遮擋：林口、M1 林徑與下山路（初見前 60 m 為止）看不到任何城屋／城牆取樣點
    phase = '遮擋（解析地形）…'; render(false); await tick();
    const targets = [...PROBES.outer.map((p) => ({ p, half: 'outer' })), ...PROBES.cave.map((p) => ({ p, half: 'cave' }))];
    const groups = [
      { name: '林口', eyes: [mEye] },
      { name: 'M1 林徑（石門→下山口）', eyes: WD.WPATH.pts.filter((_, i) => i % 6 === 0).map((p) => eyeAt(p[0], p[1])) },
      { name: `下山路（至初見前 60 m）`, eyes: P.slice(0, M2.idxAt(M2.L_RV - 60)).filter((_, i) => i % 5 === 0).map((p) => eyeAt(p[0], p[1])) },
    ];
    for (const g of groups) {
      let leaks = 0, worst = 1e9, where = '';
      for (const e of g.eyes) {
        for (const t of targets) {
          const c = M2.clearance(e, t.p);
          if (c.clr < worst) worst = c.clr;
          if (c.clr < 2) { leaks++; if (!where) where = `｜首個外露：眼 (${e[0].toFixed(0)}, ${e[1].toFixed(0)}) → ${t.half === 'outer' ? '外城' : '洞內'} (${t.p[0].toFixed(0)}, ${t.p[1].toFixed(0)}, +${t.p[2].toFixed(0)})`; }
        }
        await tick();
      }
      add('遮擋', `${g.name}・${g.eyes.length} 眼位 × ${targets.length} 點`, `外露 ${leaks} 條・最小遮擋餘裕 ${worst > 6 ? '> 6' : worst.toFixed(1)} m${where}`, '0 條外露、岩體高出視線 ≥ 2 m', leaks === 0);
    }
    // 實際網格抽驗：只對地形類網格（含山嘴、洞口岩殼）投射，確認擋住的是真的岩壁而不是顯隱開關
    phase = '遮擋（網格抽驗）…'; render(false);
    const ray = new THREE.Raycaster(), o = new THREE.Vector3(), d = new THREE.Vector3();
    const terr = api.world.children.filter((m) => m.userData.cat === 'terrain');
    const pickN = (arr, n) => arr.filter((_, i) => i % Math.max(1, Math.floor(arr.length / n)) === 0).slice(0, n);
    const sampleT = [...pickN(targets.filter((t) => t.half === 'outer'), 5), ...pickN(targets.filter((t) => t.half === 'cave'), 5)];
    const bend = vp('bend'), spot = [mEye, eyeAt(bend.x, bend.n), ...[150, 400, M2.L_RV - 90].map((s) => { const p = P[M2.idxAt(s)]; return eyeAt(p[0], p[1]); })];
    let hitN = 0, rayN = 0;
    for (const e of spot) {
      for (const t of sampleT) {
        o.set(e[0], e[2], -e[1]); d.set(t.p[0], t.p[2], -t.p[1]).sub(o);
        const L = d.length();
        ray.set(o, d.normalize()); ray.far = L - 15;
        rayN++; if (ray.intersectObjects(terr, false).length) hitN++;
      }
      await tick();
    }
    add('遮擋', '實際地形網格射線抽驗（林口、轉角、下山路 3 處）', `${hitN}/${rayN} 條被岩體網格擋住`, '全部被擋', hitN === rayN);

    // ---------- D 初見：兩半城市都可讀
    phase = '初見可讀性…'; render(false);
    const city = api.setVp('city'); await api.frames(3);
    const cEye = eyeAt(city.x, city.n), seen = { outer: 0, cave: 0 }, tot = { outer: 0, cave: 0 }, pv3 = new THREE.Vector3();
    for (const t of targets) {
      tot[t.half]++;
      pv3.set(t.p[0], t.p[2], -t.p[1]).project(camera);
      const inFrame = Math.abs(pv3.x) < 0.98 && Math.abs(pv3.y) < 0.98 && pv3.z < 1;
      if (inFrame && M2.clearance(cEye, t.p).clr < 0 && (t.half === 'outer' || M2.throughArch(cEye, t.p))) seen[t.half]++;
    }
    await tick();
    add('初見', '外城取樣點（牆、塔、屋頂）在畫面內且不被地形擋', `${seen.outer}/${tot.outer}（${pct(seen.outer / tot.outer)}）`, '≥ 80%', seen.outer / tot.outer >= 0.8);
    add('初見', '洞內取樣點（階地屋頂、頂層神殿）經洞口拱內可見', `${seen.cave}/${tot.cave}（${pct(seen.cave / tot.cave)}）`, '≥ 70%', seen.cave / tot.cave >= 0.7);
    const az = (p) => { const b = M2.bearingTo(cEye, p) - city.bearing; return ((b + 540) % 360) - 180; };
    const el = (p, y) => Math.atan2(y - cEye[2], Math.hypot(p[0] - cEye[0], p[1] - cEye[1])) * R2D;
    const wl0 = M2.fromC(0, -M2.CITY.wallV), wr0 = M2.fromC(0, M2.CITY.wallV), mc = M2.fromC(M2.CAVE.u0, 0), ml = M2.fromC(M2.CAVE.u0, -M2.CAVE.hw), mr = M2.fromC(M2.CAVE.u0, M2.CAVE.hw);
    const wallSpan = az(wr0) - az(wl0), mouthW = az(mr) - az(ml), e0 = el(mc, 30), e1 = el(mc, M2.CAVE.apex0), e2 = el(mc, M2.frontTop(0));
    add('初見', '構圖角度（初見眼位）', `外城牆橫跨 ${wallSpan.toFixed(0)}°・洞口寬 ${mouthW.toFixed(0)}°、高 ${e0.toFixed(1)}°…${e1.toFixed(1)}°・上覆岩額到 ${e2.toFixed(1)}°・距城門 ${Math.hypot(gate[0] - cEye[0], gate[1] - cEye[1]).toFixed(0)} m`, '牆 ≥ 45°・洞高 ≥ 10°・岩額 ≥ 3° 且在畫面內', wallSpan >= 45 && e1 - e0 >= 10 && e2 - e1 >= 3 && e2 - city.pitch < 29);
    // 實際網格：對每半各 8 個取樣點投射，第一個擊中的必須是該半的建築網格
    const solid = api.world.children.filter((m) => m.userData.cat !== 'cloud' && m.userData.cat !== 'chain' && m.userData.cat !== 'tree');
    const first = { outer: 0, cave: 0 }, firstN = { outer: 0, cave: 0 }, miss = [];
    ray.far = Infinity;
    for (const half of ['outer', 'cave']) {
      for (const t of pickN(targets.filter((q) => q.half === half), 8)) {
        o.set(cEye[0], cEye[2], -cEye[1]); d.set(t.p[0], t.p[2] - 0.6, -t.p[1]).sub(o);
        const L = d.length();
        ray.set(o, d.normalize());
        const h = ray.intersectObjects(solid, false)[0];
        firstN[half]++;
        if (h && h.object.userData.cat === (half === 'outer' ? 'city' : 'cave') && Math.abs(h.distance - L) < 40) first[half]++;
        else miss.push(`${half === 'outer' ? '外城' : '洞內'}(${t.p[0].toFixed(0)},${t.p[1].toFixed(0)},+${t.p[2].toFixed(0)})→${h ? `${h.object.userData.cat}${h.object.userData.m2 ? `/${h.object.userData.m2}` : ''}・距目標 ${(h.distance - L).toFixed(0)} m` : '未擊中任何網格'}`);
      }
      await tick();
    }
    add('初見', '實際網格：視線第一個擊中的是該半城區', `外城 ${first.outer}/${firstN.outer}・洞內 ${first.cave}/${firstN.cave}${miss.length ? `｜未中的第一擊中物：${miss.slice(0, 5).join('；')}` : ''}`, '各 ≥ 6/8', first.outer >= 6 && first.cave >= 6);
    // 洞不透天：自水池前廣場朝洞內上方投射，必須擊中洞頂或岩體
    {
      const pool = vp('pool'), pe = eyeAt(pool.x, pool.n);
      let closed = 0, n = 0;
      for (const u of [300, 380, 460, 510]) for (const v of [-120, 0, 120]) {
        if (Math.abs(v) > M2.caveHW(u) - 20) continue;
        const t = M2.fromC(u, v);
        o.set(pe[0], pe[2], -pe[1]); d.set(t[0], M2.caveCeil(u, v) + 30, -t[1]).sub(o);
        ray.set(o, d.normalize());
        n++; if (ray.intersectObjects(solid, false).length) closed++;
      }
      add('初見', '洞內封頂封底不透天（廣場朝洞頂上方）', `${closed}/${n} 條擊中洞頂或岩體`, '全部擊中', closed === n);
    }
    add('初見', '白盒規模', `外城屋 ${api.buildStats.m2.houses} 棟・洞內屋 ${api.buildStats.m2.caveHouses} 棟・M2 新增 ${(api.buildStats.m2.tris / 1000).toFixed(1)} k 面／3 個網格`, '記錄', null);

    // ---------- E 效能（整幀：天空＋陰影＋後處理；陰影更新幀另計）
    phase = '效能取樣…'; render(false);
    const B = api.BUDGET;
    let worstCalls = 0, worstTris = 0;
    for (const p of api.vps) for (const post of [false, true]) {
      api.setVp(p.id); api.setPost(post); await api.frames(3); api.forceShadow();
      const s = await api.sample(50, 12), sc = api.shadowFrame;
      const calls = Math.max(s.calls, sc.calls), tris = Math.max(s.tris, sc.tris);
      worstCalls = Math.max(worstCalls, calls); worstTris = Math.max(worstTris, tris);
      add('效能', `${p.name}・${post ? '共用光影' : '基礎'}`, `${s.fps.toFixed(0)} FPS・中位 ${s.median.toFixed(1)}／P95 ${s.p95.toFixed(1)} ms・calls ${s.calls}（陰影幀 ${sc.calls}）・${(s.tris / 1e6).toFixed(2)} M（陰影幀 ${(sc.tris / 1e6).toFixed(2)} M）`, `calls < ${B.calls}・面 < 1.2 M`, calls < B.calls && tris < B.tris);
    }
    api.setPost(false); api.setVp('city');
    const buf = renderer.getDrawingBufferSize(new THREE.Vector2());
    add('效能', '條件與最高值', `${buf.x}×${buf.y}・像素比 ${renderer.getPixelRatio().toFixed(2)}・樹 ${api.buildStats.trees} 棵・最高 calls ${worstCalls}／${(worstTris / 1e6).toFixed(2)} M`, `1920×1080・calls < ${B.calls}・面 < 1.2 M`, buf.x === 1920 && buf.y === 1080 && worstCalls < B.calls && worstTris < B.tris);
  } catch (e) {
    add('錯誤', 'QA 中斷', e && e.stack ? e.stack : String(e), '', false);
  }
  render(true);
  const fails = rows.filter((r) => r.ok === false);
  window.__m2qa = { pass: !fails.length, fails: fails.length, rows };
  console.log('[M2 QA]', JSON.stringify(window.__m2qa));
}
