// AI-assisted（Claude Code，claude-opus-5-6）· 第 38 層 M26 平原地面分區與接線（只在 plain26 開啟時由 m24-build 載入）。human_reviewed: false
// 地面仍只有 m24-ground 一張網格、一個材質；本檔加一張 0.25 m 一格的分區貼圖 c26T：
//   R＝挖空（明渠與水池，看得到下面的石砌渠壁）、G＝廣場大石板、B＝屋基與門前石（顏色較深、有一圈路緣石）、A＝菜圃土畦。
// 主道、街巷、草地、空地仍用原本的 c24T（paint24 重畫平原部分）。
const RES = 0.25, BU = [0, 252], BV = [-250, 250];

export function paint24({ P, px, nu, nv, BOX, RES: S }) { // 改寫 c24T 的平原部分：R＝石板、G＝卵石、B＝草；其餘＝土
  const at = (u, v) => (Math.floor((v - BOX[2]) / S) * nu + Math.floor((u - BOX[0]) / S)) * 4, each = (u0, u1, v0, v1, f) => { for (let v = Math.max(v0, -250) + S / 2; v < Math.min(v1, 250); v += S) for (let u = Math.max(u0, 0) + S / 2; u < Math.min(u1, 249.7); u += S) f(at(u, v), u, v); }, D = P.data;
  const set = (o, r, g, b) => { px[o] = r; px[o + 1] = g; px[o + 2] = b; }, inR = (u, v, r, m = 0) => u > r[0] - m && u < r[1] + m && v > r[2] - m && v < r[3] + m;
  each(0, 249.7, -250, 250, (o, u, v) => { if (inR(u, v, D.m13)) set(o, 0, 20, 220); else set(o, 0, 46, 176); }); // 街區中間：草多於土
  for (const y of P.yards) { const r = Math.hypot(y.w, y.d) / 2; each(y.c[0] - r, y.c[0] + r, y.c[1] - r, y.c[1] + r, (o, u, v) => { const x = u - y.c[0], z = v - y.c[1]; if (Math.abs(x * y.t[0] + z * y.t[1]) > y.w / 2 || Math.abs(-x * y.t[1] + z * y.t[0]) > y.d / 2) return; if (y.kind === 'veg') set(o, 0, 60, 70); else if (y.kind === 'grass') set(o, 0, 20, 235); else set(o, 0, 235, 20); }); }
  for (const g of P.greens) each(...g.r, (o) => set(o, 0, 0, 255));
  for (const r of D.pub) each(...r, (o) => set(o, 255, 0, 0));
  { const r = P.mainPool.r; each(204, 236, -250, r[2], (o, u) => { if (px[o + 2] < 200) set(o, 255, 0, 0); void u; }); each(212, 216.5, -238, -198, (o) => set(o, 255, 0, 0)); }
  { const R = D.rich, g = R.garden; each(R.r[0], 111, R.r[2], R.r[3], (o, u, v) => { const ring = inR(u, v, g, 3.4) && !inR(u, v, g), ax = Math.abs(v + 150) < 1.7 && u < g[1], ay = Math.abs(u - 84.5) < 1.7 && v > g[2] && v < g[3], ex = Math.abs(u - 98.2) < 1.8, bs = Math.hypot(u - P.basin.c[0], v - P.basin.c[1]) < 7.2, ct = u < R.court[1] && Math.abs(v + 182) < 2.6; if (ring || ax || ay || bs || ex || ct) set(o, 0, 255, 0); else set(o, 0, 0, 250); }); }
  { const e = P.greens.find((g) => g.n === '東區公園'), q = P.pools.find((k) => k.id === 'park'); if (e) each(...e.r, (o, u, v) => { const d = P.poolD(q, u, v); if ((d > 0 && d < 3) || (Math.abs(v - 176) < 1.4 && u < 80) || (Math.abs(u - 90) < 1.4 && (v < 164 || v > 188))) set(o, 0, 255, 0); }); } // 公園步道
  for (const s of [...P.streets].reverse()) { const hw = s.h + (s.alley ? 0.05 : 0.3), v0 = s.alley ? 205 : 255, B = s.bb; each(B[0] + 8, B[1] - 8, B[2] + 8, B[3] - 8, (o, u, v) => { const d = P.lineD(u, v, s.P); if (d < hw + 0.5) { const a = Math.min(1, (hw + 0.5 - d) / 0.8); if (s.rank === 1) { if (d < 8.05) set(o, 255, 0, 0); } else { px[o] = Math.round(px[o] * (1 - a)); px[o + 1] = Math.max(Math.round(px[o + 1] * (1 - a)), Math.round(v0 * a)); px[o + 2] = Math.round(px[o + 2] * (1 - a)); } } }); }
  each(61, 214.5, -12.4, 12.4, (o, u, v) => { if (Math.abs(v) > 8 && px[o] < 128 && px[o + 1] < 200) set(o, 0, 255, 0); }); // 主道兩側步道
  for (const q of P.squares) if (q.r) each(...q.r, (o) => set(o, 255, 0, 0)); else each(q.c[0] - q.rad, q.c[0] + q.rad, q.c[1] - q.rad, q.c[1] + q.rad, (o, u, v) => { if (Math.hypot(u - q.c[0], v - q.c[1]) < q.rad) set(o, 255, 0, 0); });
  for (const q of D.front || []) each(...q.r, (o) => set(o, 255, 0, 0)); // v0.5：8、12 號門前廣場
  each(0, 249.7, -8, 8, (o, u) => { if (u > 0) set(o, 255, 0, 0); });
}

export function zoneTex(T, P) { // c26T
  const nu = Math.round((BU[1] - BU[0]) / RES), nv = Math.round((BV[1] - BV[0]) / RES), px = new Uint8Array(nu * nv * 4), D = P.data;
  const each = (u0, u1, v0, v1, f) => { const i0 = Math.max(0, Math.floor((u0 - BU[0]) / RES)), i1 = Math.min(nu, Math.ceil((u1 - BU[0]) / RES)), j0 = Math.max(0, Math.floor((v0 - BV[0]) / RES)), j1 = Math.min(nv, Math.ceil((v1 - BV[0]) / RES)); for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) f((j * nu + i) * 4, BU[0] + (i + 0.5) * RES, BV[0] + (j + 0.5) * RES); };
  const mx = (o, c, v) => { if (px[o + c] < v) px[o + c] = v; }, soft = (d) => Math.round(255 * Math.max(0, Math.min(1, 0.5 - d / 0.5))); // d＝到邊界的距離，負＝裡面
  const rd = (u, v, r) => Math.max(r[0] - u, u - r[1], r[2] - v, v - r[3]), box = (r, c) => each(r[0] - 1, r[1] + 1, r[2] - 1, r[3] + 1, (o, u, v) => mx(o, c, soft(rd(u, v, r)))), loc = (L, w, d, off, c, k = 1) => { const b = [-L.t[1], L.t[0]], q = [L.c[0] + b[0] * off, L.c[1] + b[1] * off], r = Math.hypot(w, d) / 2 + 0.6; each(q[0] - r, q[0] + r, q[1] - r, q[1] + r, (o, u, v) => { const x = u - q[0], y = v - q[1]; mx(o, c, Math.round(k * soft(Math.max(Math.abs(x * L.t[0] + y * L.t[1]) - w / 2, Math.abs(-x * L.t[1] + y * L.t[0]) - d / 2)))); }); };
  // 廣場
  for (const q of P.squares) if (q.r) box(q.r, 1); else each(q.c[0] - q.rad - 1, q.c[0] + q.rad + 1, q.c[1] - q.rad - 1, q.c[1] + q.rad + 1, (o, u, v) => mx(o, 1, soft(Math.hypot(u - q.c[0], v - q.c[1]) - q.rad)));
  for (const r of D.pub) box(r, 1); box([212, 216.5, -238, -198], 1);
  for (const g of P.greens) each(g.r[0], g.r[1], g.r[2], g.r[3], (o) => { px[o + 1] = 0; });
  for (const s of P.streets.slice(1)) each(s.bb[0] + 9, s.bb[1] - 9, s.bb[2] + 9, s.bb[3] - 9, (o, u, v) => { if (px[o + 1] && !P.inSq(u, v)) { const d = P.lineD(u, v, s.P) - s.h - 0.2; if (d < 0.25) px[o + 1] = Math.min(px[o + 1], 255 - soft(d)); } }); // 街道穿過公共鋪面時維持街道的卵石
  for (const q of D.front || []) box(q.r, 1); // v0.5：門前廣場連同穿過的巷弄同一種大石板
  // 屋基：四周 0.45 m，門前 1.15 m；退在步道後的房屋多一條 1.7 m 的石板小路接到街上
  for (const L of P.plots) { loc(L, L.w + 0.1, L.d + 0.5, 0.2, 2); loc(L, L.w, 1.3, -(L.d / 2 + 0.5), 2); let e = 0; while (e < 7 && P.streetD(L.front[0] + L.out[0] * e, L.front[1] + L.out[1] * e) > 0.1 && !P.inSq(L.front[0] + L.out[0] * e, L.front[1] + L.out[1] * e)) e += 0.25; if (e > 1.4 && e < 7) loc(L, 1.7, e + 0.4, -(L.d / 2 + e / 2), 2); }
  for (const f of P.fixed) if (f.c[0] < 250 && !/^rock/.test(f.id)) loc(f, f.w + 0.8, f.d + 0.8, 0, 2, 0);
  each(61, 214.5, -12.4, 12.4, (o, u, v) => { const a = Math.abs(v); if (a > 10.7 && px[o + 1] < 60 && !P.inSq(u, v) && P.streetD(u, v, P.streets[0]) > 0.2) mx(o, 2, 255); });
  // 菜圃：後院裡靠後的一塊
  for (const y of P.yards) if (y.kind === 'veg' && y.D >= 2.5) loc({ c: y.c, t: y.t }, y.w - 1.6, y.d - 1.3, 0.1, 3);
  for (const b of P.beds) loc(b, b.w, b.d, 0, 3, 0);
  // 挖空：比壓頂內緣再往外 0.2 m，邊緣藏在壓頂底下
  for (const q of P.pools) each(q.r[0] - 1, q.r[1] + 1, q.r[2] - 1, q.r[3] + 1, (o, u, v) => mx(o, 0, soft(P.poolD(q, u, v) - 0.22)));
  each(P.basin.c[0] - 6, P.basin.c[0] + 6, P.basin.c[1] - 6, P.basin.c[1] + 6, (o, u, v) => mx(o, 0, soft(Math.hypot(u - P.basin.c[0], v - P.basin.c[1]) - P.basin.r - 0.2)));
  for (const c of P.canals) for (let i = 1; i < c.P.length; i++) { const a = c.P[i - 1], b = c.P[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), L = { c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], t: [(b[0] - a[0]) / l, (b[1] - a[1]) / l] }; loc(L, l + 0.12, 1.44, 0, 0); }
  const t = new T.DataTexture(px, nu, nv, T.RGBAFormat); t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; t.name = 'c26T'; return t;
}

export function groundMat(T, m, P) { // 在 m24-ground 的著色器裡加上平原分區；洞內（u>250）輸出不變
  const u = { value: zoneTex(T, P) }, f = m.onBeforeCompile, W = `vec2(${(BU[1] - BU[0]).toFixed(1)}, ${(BV[1] - BV[0]).toFixed(1)})`;
  m.onBeforeCompile = function (sh, r) { f.call(m, sh, r); sh.uniforms.c26T = u; const key = 'diffuseColor.rgb = ea24 * (1.0 - wf24 - wc24 - wg24) + fl24 * wf24 + co24 * wc24 + gr24 * wg24;'; if (!sh.fragmentShader.includes(key)) throw new Error('M26：找不到地面著色器的接點');
    sh.fragmentShader = `uniform sampler2D c26T;\n${sh.fragmentShader}`.replace(key, `${key}
  if (q24.x > 0.05 && q24.x < 249.9 && abs(q24.y) < 249.5) { vec2 p26 = (q24 - vec2(${BU[0].toFixed(1)}, ${BV[0].toFixed(1)})) / ${W};
    if (textureLod(c26T, p26, 0.0).r > 0.5) discard;
    vec4 t26 = texture2D(c26T, p26 + (n2.rg - 0.5) * 0.14 / ${W}); float far26 = smoothstep(30.0, 110.0, cd24);
    if (wg24 > 0.01) { vec4 a = texture2D(c24N, q24 * 0.93 + 0.17), b = texture2D(c24N, vec2(dot(q24, vec2(0.8, 0.6)), dot(q24, vec2(-0.6, 0.8))) * 2.7); float k = 1.0 - far26; vec3 c = mix(vec3(0.115, 0.175, 0.045), vec3(0.30, 0.355, 0.115), clamp(0.5 + (a.g - 0.5) * 1.5 * k + (n1.b - 0.5) * 1.3, 0.0, 1.0)); c = mix(c, vec3(0.36, 0.33, 0.17), smoothstep(0.62, 0.86, n1.r * 0.6 + a.r * 0.5) * 0.55); c *= 1.0 + (b.b - 0.5) * 1.15 * k; diffuseColor.rgb = mix(diffuseColor.rgb, c, wg24); } // 草地：近看有草叢深淺與枯色
    { vec3 a = texture2D(c24F, q24 / 4.4 + 0.21).rgb * c24K; a = mix(vec3(dot(a, vec3(0.2126, 0.7152, 0.0722))) * vec3(1.13, 1.03, 0.86), a, 0.25) * (0.92 + 0.26 * n1.b); vec2 g = abs(fract(q24 / 5.2) - 0.5), w = fwidth(q24 / 5.2) + 0.004; float ln = max(smoothstep(0.478 - w.x, 0.482 + w.x, g.x), smoothstep(0.478 - w.y, 0.482 + w.y, g.y)) * (1.0 - far26 * 0.5); vec2 ck = mod(floor(q24 / 5.2 + 0.5), 2.0); a *= 0.95 + 0.09 * abs(ck.x - ck.y); a = mix(a, a * vec3(0.60, 0.53, 0.47), ln * 0.85);
      diffuseColor.rgb = mix(diffuseColor.rgb, a, smoothstep(0.35, 0.65, t26.g)); }
    { vec3 a = texture2D(c24C, q24.yx / 1.25 + 0.4).rgb * c24L; a = mix(vec3(dot(a, vec3(0.2126, 0.7152, 0.0722))), a, 0.45) * vec3(0.84, 0.76, 0.70) * (0.74 + 0.3 * n1.a); float k = smoothstep(0.35, 0.65, t26.b), kb = smoothstep(0.10, 0.34, t26.b) * (1.0 - smoothstep(0.62, 0.86, t26.b)); diffuseColor.rgb = mix(diffuseColor.rgb, a, k); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.56, 0.52, 0.43) * (0.8 + 0.4 * n2.b), kb * 0.75 * (1.0 - far26)); }
    { float row = abs(fract(q24.x / 0.86 + 0.06 * (n2.r - 0.5)) - 0.5) * 2.0, gn = smoothstep(0.40, 0.72, row + (n2.b - 0.5) * 0.9), fd = smoothstep(40.0, 120.0, cd24); vec3 so = vec3(0.150, 0.098, 0.058) * (0.8 + 0.5 * n2.a), le = mix(vec3(0.10, 0.19, 0.045), vec3(0.24, 0.32, 0.09), n2.g); vec3 a = mix(so, le, mix(gn, 0.5, fd)); diffuseColor.rgb = mix(diffuseColor.rgb, a, smoothstep(0.35, 0.65, t26.a)); } }`); };
  m.customProgramCacheKey = () => 'm24-ground26'; return m;
}

// 樹：只送視野內的；離鏡頭 150 m 外每個樹冠球改送 20 面的索引（同一批頂點，輪廓的角不動，該處一棵樹約 30 像素寬）。陰影圖與稽核用整份
export function treeLod(api, root) {
  const T = api.THREE; let m = null; root.traverse((o) => { if (o.isMesh && o.userData.tree) m = o; }); if (!m || api.query.has('qa')) return 0;
  const g = m.geometry, I = g.index.array, L = m.userData.tree, n = I.length, nf = L.reduce((a, t) => a + t.far.length, 0), used = new Uint8Array(n), rest = []; let w = n; for (const t of L) used.fill(1, t.s, t.s + t.n); for (let i = 0; i < n; i++) if (!used[i]) rest.push(I[i]);
  const A = new Uint32Array(n * 2 + nf + rest.length); A.set(I); for (const t of L) { A.set(t.far, w); t.f = w; w += t.far.length; } const r0 = w; A.set(rest, w); w += rest.length; const tail0 = w; // 前段＝整份；中段＝遠版與其他件；後段＝本次要畫的
  const ix = new T.BufferAttribute(A, 1); ix.setUsage(T.DynamicDrawUsage); g.setIndex(ix); g.setDrawRange(0, n); m.userData.own26 = true; m.frustumCulled = false; const fr = new T.Frustum(), pm = new T.Matrix4(), sph = new T.Sphere(); let tail = -1; for (const t of L) { t.st = -1; t.v = new T.Vector3(...t.c); }
  let gone = false; const real = () => !!(api.veg26 && window.__m21 && window.__m21.pass2 && window.__m21.pass2.veg && window.__m21.pass2.veg.state === 'ok'); // 實樹（m26-veg）就緒後，這批低面數的樹整組收起，影子也交給實樹
  const full = () => { if (tail !== -1) { tail = -1; g.setDrawRange(0, n); for (const t of L) t.st = -1; } }, prev = api.scene.onBeforeRender;
  api.scene.onBeforeRender = function (r, s, cam, rt) { prev.call(this, r, s, cam, rt); if (rt) return; if (!cam.isPerspectiveCamera || !api.exploring()) { full(); return; } fr.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); let ch = tail === -1; if (real()) { if (!gone) { gone = ch = true; } } else for (const t of L) { const d = t.v.distanceTo(cam.position); sph.center.copy(t.v); sph.radius = t.r + 0.5 + Math.min(40, d * 0.05); const st = !fr.intersectsSphere(sph) ? 0 : d < (t.st === 1 ? 160 : 150) ? 1 : 2; if (st !== t.st) { t.st = st; ch = true; } } if (!ch) return;
    if (real()) for (const t of L) t.st = 0; let q = tail0; A.copyWithin(q, r0, r0 + rest.length); q += rest.length; for (const t of L) { if (t.st === 1) { A.copyWithin(q, t.s, t.s + t.n); q += t.n; } else if (t.st === 2) { A.copyWithin(q, t.f, t.f + t.far.length); q += t.far.length; } } tail = q - tail0; ix.clearUpdateRanges(); ix.addUpdateRange(tail0, Math.max(3, tail)); ix.needsUpdate = true; g.setDrawRange(tail0, tail); };
  const pb = m.onBeforeShadow, pa = m.onAfterShadow; m.onBeforeShadow = function (...a) { if (real()) g.setDrawRange(r0, rest.length); else g.setDrawRange(0, n); pb.apply(this, a); }; m.onAfterShadow = function (...a) { pa.apply(this, a); if (tail !== -1) g.setDrawRange(tail0, tail); };
  return L.length;
}

export function poolQuad(api, P) { // 舊蓄水池的水面在 m3 的共用水面網格裡：實景時沉到地底，回鳥瞰時還原
  const W2 = api.W2, m = api.structures && api.structures.water, po = W2.CITY.pool; if (!m || !m.geometry) return 0;
  const p = m.geometry.attributes.position, hit = []; for (let i = 0; i < p.count; i++) { const [u, v] = W2.toC(p.getX(i), -p.getZ(i)); if (u > po[0] - 0.2 && u < po[1] + 0.2 && v > po[2] - 0.2 && v < po[3] + 0.2 && Math.abs(p.getY(i) - W2.cityFloor(36) - 0.6) < 0.3) hit.push([i, p.getY(i)]); }
  let down = false; const set = (on) => { if (on === down) return; down = on; for (const [i, y] of hit) p.setY(i, on ? -400 : y); p.needsUpdate = true; }, prev = api.scene.onBeforeRender;
  api.scene.onBeforeRender = function (...a) { prev.apply(this, a); set(!!api.exploring()); }; set(!!api.exploring()); void P; return hit.length;
}
