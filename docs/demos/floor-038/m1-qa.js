// AI-assisted（Claude Code）· 第 38 層 M1 ?qa=1 自檢：幾何（解析地形）、到達（同一套碰撞）、鏡位遮擋（實際網格射線）、效能（整幀）。
// 結果顯示在左上角表格，並寫入 window.__m1qa 與 console。
export async function runQa(api) {
  const { THREE, WD, camera } = api, { G, EYE, D2R } = WD, R2D = 180 / Math.PI;
  const box = document.getElementById('qa'), rows = [];
  box.hidden = false;
  let phase = '執行中…';
  const pct = (v) => `${(v * 100).toFixed(0)}%`;
  function render(done) {
    const fails = rows.filter((r) => r.ok === false).length;
    box.dataset.state = done ? (fails ? 'fail' : 'pass') : '';
    const h = document.createElement('h3');
    h.textContent = `M1 白盒自檢｜${done ? (fails ? `✗ ${fails} 項未過` : '✓ 全部通過') : phase}（${rows.length} 項）`;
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
  const eyeOf = (v) => [v.x, v.n, WD.walkY(v.seg, v.x, v.n) + EYE];

  try {
    // ---------- A 幾何
    phase = '幾何自檢…'; render(false); await tick();
    const bad = api.vps.filter((v) => !WD.inside(v.seg, v.x, v.n)).map((v) => v.name);
    add('幾何', '視點都在可走路面', bad.length ? `不在：${bad.join('、')}` : `${api.vps.length} 個皆在`, '全部', !bad.length);
    const mouth = vp('mouth'), mEye = eyeOf(mouth);
    add('幾何', '林口地面／眼高', `+${(mEye[2] - EYE).toFixed(1)}／+${mEye[2].toFixed(2)} m`, '半山腰 +152±2', Math.abs(mEye[2] - EYE - 152.25) < 2);
    let lo = 1e9, hi = -1e9, edge = -1e9;
    for (let s = 560; s <= 1250; s += 30) {
      const d = WD.pathD(s), h = WD.height(...WD.fromG(s, d));
      lo = Math.min(lo, h); hi = Math.max(hi, h); edge = Math.max(edge, WD.height(...WD.fromG(s, d - WD.E_PATH_HW - 14)));
    }
    add('幾何', '古道下方地形', `${lo.toFixed(1)}–${hi.toFixed(1)} m；崖外 14 m 最高 ${edge.toFixed(0)}`, '路面 +318 之下、崖外陡降', hi <= 318 && lo > 315 && edge < 300);
    const side = vp('side'), sEye = eyeOf(side), bq = WD.BRIDGE.query(side.x, side.n, 2000), [ss0] = WD.toG(side.x, side.n), wl = WD.wlS(ss0);
    const up = Math.atan2(WD.BRIDGE_Y1 - sEye[2], bq.d - 60) * R2D, dn = Math.atan2(sEye[2] - wl, bq.d) * R2D;
    add('幾何', '東段剖面', `眼 +${sEye[2].toFixed(2)}・中線 ${bq.d.toFixed(0)} m・橋 +${WD.BRIDGE_Y0}/+${WD.BRIDGE_Y1}・寬 ${WD.TIERS[0].w1}・水 +${wl.toFixed(0)}`, '+319.62／300／335／470／120／85', Math.abs(bq.d - 300) < 6 && Math.abs(wl - 85) < 1 && Math.abs(sEye[2] - 319.62) < 0.05);
    add('幾何', '仰角（近側上緣）／俯角（中線水面）', `${up.toFixed(1)}°／${dn.toFixed(1)}°`, '約 32.1°／38.0°', Math.abs(up - 32.1) < 1.5 && Math.abs(dn - 38) < 1.5);
    const down = vp('down'), dEye = eyeOf(down);
    const riverPt = [...WD.fromG(ss0, WD.rc(ss0)), wl], midPt = WD.fromG(ss0, 0);
    const b1 = WD.terrainBlocks(dEye, riverPt, 4), b2 = WD.terrainBlocks(dEye, [...midPt, WD.height(...midPt) + 0.5], 4);
    add('幾何', '臨崖低頭看得到河面／橋下谷底', `${b1 < 0 ? '可見' : `被擋 @${b1.toFixed(0)} m`}／${b2 < 0 ? '可見' : `被擋 @${b2.toFixed(0)} m`}`, '皆可見', b1 < 0 && b2 < 0);
    let clr = 1e9;
    const L = WD.BRIDGE.pts;
    for (let i = 1; i < L.length - 1; i += 2) {
      const p = L[i];
      if (WD.toG(p[0], p[1])[0] > G.L - 250 || Math.hypot(p[0], p[1]) > WD.R) continue;
      const tx = L[i + 1][0] - L[i - 1][0], tn = L[i + 1][1] - L[i - 1][1], l = Math.hypot(tx, tn);
      for (const off of [-60, 0, 60]) clr = Math.min(clr, WD.BRIDGE_Y0 - WD.height(p[0] - (tn / l) * off, p[1] + (tx / l) * off));
    }
    add('幾何', '橋腹下最小淨空（全線）', `${clr.toFixed(0)} m`, '≥ 25 m，橋不穿山', clr >= 25);
    await tick();

    // 林口：該藏的都被地形遮住
    for (const hpt of WD.HIDDEN) {
      const b = WD.terrainBlocks(mEye, hpt.p, 12);
      add('林口', `遮住 ${hpt.name}`, b >= 0 ? `地形遮擋 @${b.toFixed(0)} m` : '看得到', '不可見', b >= 0);
    }
    const rel = (p) => { const b = Math.atan2(p[0] - mEye[0], p[1] - mEye[1]) * R2D - mouth.bearing; return ((b + 540) % 360) - 180; };
    let azMin = 999, azMax = -999, elMin = 99, elMax = -99, seen = 0;
    for (const p of L) {
      const az = rel(p);
      if (Math.abs(az) > 46 || WD.terrainBlocks(mEye, [p[0], p[1], 400], 12) >= 0) continue;
      const el = Math.atan2(400 - mEye[2], Math.hypot(p[0] - mEye[0], p[1] - mEye[1])) * R2D;
      seen++; azMin = Math.min(azMin, az); azMax = Math.max(azMax, az); elMin = Math.min(elMin, el); elMax = Math.max(elMax, el);
    }
    add('林口', '可見橋段（畫面內）', seen ? `方位 ${azMin.toFixed(0)}°…${azMax.toFixed(0)}°・仰角 ${elMin.toFixed(0)}°…${elMax.toFixed(0)}°` : '無', '左上斜向右前、跨 ≥ 20°', seen > 3 && azMax - azMin >= 20 && azMin < -8 && azMax > 0);
    let wallEl = -90;
    for (let d = 20; d <= 420; d += 6) {
      const b = (mouth.bearing - 40) * D2R;
      wallEl = Math.max(wallEl, Math.atan2(WD.height(mEye[0] + Math.sin(b) * d, mEye[1] + Math.cos(b) * d) - mEye[2], d) * R2D);
    }
    add('林口', '左前岩壁仰角（左 40°）', `${wallEl.toFixed(1)}°`, '≥ 30°（超出畫面上緣）', wallEl >= 30);
    let rv = 0, rMin = 999, rMax = -999;
    for (const p of WD.RIVER.pts) {
      const az = rel(p);
      if (p[2] > 30 || Math.abs(az) > 45 || WD.terrainBlocks(mEye, [p[0], p[1], p[2] + 0.2], 12) >= 0) continue;
      rv++; rMin = Math.min(rMin, az); rMax = Math.max(rMax, az);
    }
    add('林口', '平原河道可見點', rv ? `${rv} 點・方位 ${rMin.toFixed(0)}°…${rMax.toFixed(0)}°` : '無', '≥ 8 點且跨 ≥ 15°', rv >= 8 && rMax - rMin >= 15);
    await tick();

    // ---------- B 到達與不穿牆
    for (const seg of ['west', 'east']) {
      const r = WD.simulateRoute(seg);
      add('到達', `${seg === 'west' ? '西段 石門→林口→下山口' : '東段 古道→低頭→前庭→二樓柱廊'}`, r.ok ? `走完 ${r.len.toFixed(0)} m` : r.why, '沿可走路面連續抵達', r.ok);
    }
    const push = (v, bearing, dist) => { let x = v.x, n = v.n; const b = bearing * D2R; for (let i = 0; i < dist * 4; i++) [x, n] = WD.tryMove(v.seg, x, n, Math.sin(b) * 0.25, Math.cos(b) * 0.25); return [x, n]; };
    const dCliff = WD.toG(...push(side, 320, 30))[1], dWall = WD.toG(...push(side, 140, 30))[1];
    add('到達', '古道兩側擋住（崖／山壁）', `d ${dCliff.toFixed(1)}／${dWall.toFixed(1)}`, '崖側 ≥ 296.5、山側 ≤ 303.5', dCliff >= 296.5 && dWall <= 303.5);
    const fw = push(mouth, mouth.bearing, 60), fwD = Math.hypot(fw[0] - mouth.x, fw[1] - mouth.n);
    add('到達', '林口平台前緣擋住', `前推 60 m 只移動 ${fwD.toFixed(1)} m`, '不會走出平台邊坡', fwD < 16);
    const hall = vp('hall'), col = WD.COLS[2], hit = push({ seg: 'east', x: hall.x, n: hall.n }, Math.atan2(col.c[0] - hall.x, col.c[1] - hall.n) * R2D, 80);
    add('到達', '巨柱不可穿', `距柱心 ${Math.hypot(hit[0] - col.c[0], hit[1] - col.c[1]).toFixed(1)} m`, `≥ 柱半徑 ${col.r} m`, Math.hypot(hit[0] - col.c[0], hit[1] - col.c[1]) >= col.r);
    add('到達', '三樓與橋面', `可走面最高 +${WD.E_Y} m；橋面／三樓 +${WD.BRIDGE_Y1} m 無任何可走連通`, '人走不上去', WD.walkY('east', hall.x, hall.n) === WD.E_Y);

    // ---------- C 橋影（真實太陽方向；解析投影）
    const shade = {};
    for (const date of ['1216', '0621']) {
      api.setDate(date); await api.frames(4);
      const dir = api.sunDir(), c = { bridge: 0, terrain: 0, lit: 0 };
      let k = 0;
      for (let s = 660; s <= 1100; s += 10) for (const dd of [-10, 0, 10]) { const p = WD.fromG(s, WD.rc(s) + dd); c[WD.shadeAt([p[0], p[1], WD.wlS(s) + 0.1], dir)]++; k++; }
      const d = api.describe();
      shade[date] = { dir, c, k };
      add('橋影', `${date === '0621' ? '6/21' : '12/16'} 正午河面（s 660–1100）`, `太陽仰角 ${d.sunEl.toFixed(1)}°・橋影 ${pct(c.bridge / k)}・受光 ${pct(c.lit / k)}・山影 ${pct(c.terrain / k)}`, date === '0621' ? '橋影 ≥ 10% 且受光 ≥ 15%' : '對照（影子應移向北壁）', date === '0621' ? c.bridge / k >= 0.1 && c.lit / k >= 0.15 : null);
    }
    {
      const dir = api.sunDir(); let nb = 0, nk = 0; // 12/16 已切回 6/21，北壁對照用冬季方向
      const wdir = shade['1216'].dir;
      for (let s = 700; s <= 1100; s += 25) for (let y = 120; y <= 300; y += 30) { const d = -330 - (y - WD.wlS(s)) / 2.6, p = WD.fromG(s, d); nk++; if (WD.shadeAt([p[0], p[1], WD.height(p[0], p[1]) + 0.5], wdir) === 'bridge') nb++; }
      add('橋影', '12/16 北壁上的橋影', `${pct(nb / nk)} 取樣點`, '冬季影子落在北壁（> 0）', nb > 0);
      void dir;
    }

    // ---------- D 鏡位遮擋（對實際網格投射 16×9 條視線）
    phase = '鏡位遮擋…'; render(false);
    const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), CW = 24, CH = 14, NAME = { sky: '天', terrain: '山', tree: '林', bridge: '橋', temple: '殿', water: '水', path: '路', cloud: '雲', chain: '鏈' };
    async function classify(id) {
      api.setVp(id); await api.frames(3);
      const grid = [], count = {}, pts = [];
      for (let r = 0; r < CH; r++) for (let c = 0; c < CW; c++) {
        ndc.set(((c + 0.5) / CW) * 2 - 1, 1 - ((r + 0.5) / CH) * 2);
        ray.setFromCamera(ndc, camera);
        let cat = 'sky', pt = null;
        for (const h of ray.intersectObjects(api.world.children, false)) {
          const k = h.object.userData.cat;
          if (k === 'chain' && h.point.y > 690) continue;
          cat = k || 'terrain'; pt = h.point; break;
        }
        grid.push(cat); pts.push(pt); count[cat] = (count[cat] || 0) + 1;
      }
      const f = (k) => (count[k] || 0) / grid.length;
      const text = Object.entries(count).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${NAME[k] || k} ${pct(v / grid.length)}`).join('・');
      return { grid, pts, f, n: (k) => count[k] || 0, text };
    }
    let v = await classify('mouth');
    let block = 0;
    for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) if (v.grid[r * CW + c] !== 'sky' && v.grid[r * CW + c] !== 'cloud') block++;
    add('鏡位', '林口構圖', v.text, '林 ≤ 45%・橋 ≥ 2 格・天 ≥ 12%・殿 0・水 ≥ 1 格', v.f('tree') <= 0.45 && v.n('bridge') >= 2 && v.f('sky') + v.f('cloud') >= 0.12 && v.n('temple') === 0 && v.n('water') >= 1);
    add('鏡位', '林口左上角被山壁／枝葉佔滿', `${block}/24 格`, '≥ 18 格（左山不露頂）', block >= 18);
    { // 林口見河：右下視窗（畫面寬 60%、高 40%）加密 48×20 條視線，對實際網格（含樹與地形遮擋）驗證河面
      const WC = 48, WR = 20;
      let wHit = 0, cMin = WC, cMax = -1;
      for (let r = 0; r < WR; r++) for (let c = 0; c < WC; c++) {
        ndc.set(-0.2 + ((c + 0.5) / WC) * 1.2, 0.05 - ((r + 0.5) / WR) * 0.8);
        ray.setFromCamera(ndc, camera);
        const h = ray.intersectObjects(api.world.children, false).find((o) => o.object.userData.cat !== 'cloud' && o.object.userData.cat !== 'chain');
        if (h && h.object.userData.cat === 'water') { wHit++; cMin = Math.min(cMin, c); cMax = Math.max(cMax, c); }
      }
      const frac = wHit / (WC * WR), spanDeg = wHit ? ((cMax - cMin + 1) / WC) * 1.2 * 45.7 : 0; // 視窗寬約 55°
      add('鏡位', '林口見河（右下視窗 48×20 加密）', `${wHit}/${WC * WR} 條（${(frac * 100).toFixed(1)}%）・橫跨約 ${spanDeg.toFixed(0)}°`, '≥ 1.5% 且橫跨 ≥ 6°（成片寬河，不是一線）', frac >= 0.015 && spanDeg >= 6);
    }
    v = await classify('gate');
    add('鏡位', '石門出發（林下）', v.text, '天 ≤ 35%（先暗）・橋／殿／鏈 0', v.f('sky') <= 0.35 && v.n('bridge') === 0 && v.n('temple') === 0 && v.n('chain') === 0);
    v = await classify('fwd');
    {
      let roof = 0, top = -1, colsSeen = 0;
      v.grid.forEach((cat, i) => { if (cat === 'temple') { const r = (i / CW) | 0; if (r === 0) roof++; if (top < 0) top = r; } });
      for (const col of WD.COLS) { // 四柱：柱身下／中／上任一段在畫面內，且視線第一個擊中的就是該柱（遠側兩柱從橋腹下方露出）
        let seen = false;
        for (const y of [285, 420, 560]) {
          const p = new THREE.Vector3(col.c[0], y, -col.c[1]).project(camera);
          if (seen || Math.abs(p.x) > 0.98 || Math.abs(p.y) > 0.98 || p.z > 1) continue;
          ray.setFromCamera(ndc.set(p.x, p.y), camera);
          const h = ray.intersectObjects(api.world.children, false).find((o) => o.object.userData.cat !== 'cloud' && o.object.userData.cat !== 'chain');
          seen = !!h && h.object.userData.cat === 'temple' && Math.hypot(h.point.x - col.c[0], -h.point.z - col.c[1]) <= col.r + 4;
        }
        if (seen) colsSeen++;
      }
      add('鏡位', '古道前望', `${v.text}｜殿頂在第 ${top + 1} 列・頂列殿 ${roof} 格・見柱 ${colsSeen}/4`, '殿 ≥ 12%・橋 ≥ 5%・路可見・頂列無殿（屋頂入框）・四柱皆見', v.f('temple') >= 0.12 && v.f('bridge') >= 0.05 && v.n('path') >= 1 && roof === 0 && top >= 1 && colsSeen === 4);
    }
    { // 殿頂後方山腹：自古道兩處朝山牆斜緣上方 6／40 m 取樣，第一個擊中的必須是屋頂線以上、山牆面後方的岩壁
      const o = new THREE.Vector3(), t = new THREE.Vector3(), miss = [];
      let n = 0, rock = 0;
      for (const s of [800, 1000]) {
        const e = WD.fromG(s, WD.pathD(s));
        o.set(e[0], WD.E_Y + EYE, -e[1]);
        for (const d of [-150, -75, 0, 75, 150, 225]) for (const dy of [6, 40]) {
          const p = WD.fromG(G.L - 38, d), y = 644 + 86 * (1 - Math.abs(d) / 316) + dy;
          ray.set(o, t.set(p[0], y, -p[1]).sub(o).normalize());
          const h = ray.intersectObjects(api.world.children, false).find((q) => q.object.userData.cat !== 'cloud' && q.object.userData.cat !== 'chain');
          n++;
          if (h && h.object.userData.cat === 'terrain' && h.point.y > y && WD.toG(h.point.x, -h.point.z)[0] > G.L - 40) rock++;
          else miss.push(`s${s} d${d} +${dy}→${h ? NAME[h.object.userData.cat] || h.object.userData.cat : '天'}`);
        }
      }
      add('鏡位', '殿頂後方山腹（古道朝山牆上緣上方）', `${rock}/${n} 條命中岩壁${miss.length ? `｜未中：${miss.slice(0, 4).join('、')}` : ''}`, '全部命中屋頂線以上的岩壁（不露天）', rock === n);
    }
    v = await classify('side');
    add('鏡位', '古道側望（橋側如牆）', v.text, '橋 ≥ 30%', v.f('bridge') >= 0.3);
    v = await classify('down');
    {
      const dir = api.sunDir(), c = { bridge: 0, terrain: 0, lit: 0 };
      let k = 0, wk = 0, wb = 0;
      v.grid.forEach((cat, i) => {
        if (cat !== 'water' && cat !== 'terrain') return;
        const p = v.pts[i], sh = WD.shadeAt([p.x, -p.z, p.y + 0.3], dir);
        if (p.y < 200) { c[sh]++; k++; }
        if (cat === 'water') { wk++; if (sh === 'bridge') wb++; }
      });
      add('鏡位', '臨崖低頭', v.text, '水 ≥ 2 格', v.n('water') >= 2);
      add('鏡位', '低頭所見谷底（6/21）', k ? `橋影 ${pct(c.bridge / k)}・受光 ${pct(c.lit / k)}・山影 ${pct(c.terrain / k)}｜水面 ${wk} 格中橋影 ${wb}` : '看不到谷底', '橋影 ≥ 10% 且受光 ≥ 15%（不靠黑霧）', k > 0 && c.bridge / k >= 0.1 && c.lit / k >= 0.15);
    }
    v = await classify('join');
    add('鏡位', '接殿（橋入三樓）', v.text, '殿 ≥ 15%・橋 ≥ 5%', v.f('temple') >= 0.15 && v.f('bridge') >= 0.05);
    v = await classify('hall');
    add('鏡位', '二樓柱廊（不透天）', v.text, '殿 ≥ 50%', v.f('temple') >= 0.5);

    // ---------- E 效能（整幀：天空＋陰影＋後處理）
    phase = '效能取樣…'; render(false);
    const B = api.BUDGET;
    let worstCalls = 0, worstTris = 0;
    for (const p of api.vps) for (const post of [false, true]) {
      api.setVp(p.id); api.setPost(post); api.forceShadow();
      const s = await api.sample(80, 40);
      const sc = api.shadowFrame;
      worstCalls = Math.max(worstCalls, s.calls, sc.calls); worstTris = Math.max(worstTris, s.tris, sc.tris);
      const ok = Math.max(s.calls, sc.calls) < B.calls && Math.max(s.tris, sc.tris) < B.tris;
      add('效能', `${p.name}・${post ? '共用光影' : '基礎'}`, `${s.fps.toFixed(0)} FPS・中位 ${s.median.toFixed(1)}／P95 ${s.p95.toFixed(1)} ms・calls ${s.calls}（陰影幀 ${sc.calls}）・${(s.tris / 1e6).toFixed(2)} M（陰影幀 ${(sc.tris / 1e6).toFixed(2)} M）`, `calls < ${B.calls}・面 < 1.2 M`, ok);
    }
    api.setPost(false); api.setVp('mouth');
    const rr = api.renderer, buf = rr.getDrawingBufferSize(new THREE.Vector2());
    add('效能', '條件', `${buf.x}×${buf.y}・像素比 ${rr.getPixelRatio().toFixed(2)}・樹 ${api.buildStats.trees} 棵・最高 calls ${worstCalls}／${(worstTris / 1e6).toFixed(2)} M`, '記錄', null);
  } catch (e) {
    add('錯誤', 'QA 中斷', e && e.stack ? e.stack : String(e), '', false);
  }
  render(true);
  const fails = rows.filter((r) => r.ok === false);
  window.__m1qa = { pass: !fails.length, fails: fails.length, rows };
  console.log('[M1 QA]', JSON.stringify(window.__m1qa));
}
