// SAO 100 Floors — Floor 003 FX module (MIT)
// TECH_STACK_AND_ENGINE_MANUAL §3 的 SAO 招牌特效：劍技光帶（Catmull-Rom 樣條）、彈反火星（實例化、重力＋地面反彈）、
// 多邊形碎裂消散 shader、結晶光效（回復螺旋／解毒淨化環／轉移光柱）、安全圈六角光盾、Switch 殘影與風線、
// 異常狀態體表粒子、地面貼花（腳印／重踏裂痕）。每類特效各用一個 draw call 的池子。
import * as THREE from 'three';
import { softDotTex, shaftTex, makeCanvas, tex } from './art.js?v=8';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const cr = (p0, p1, p2, p3, t, out) => { const t2 = t * t, t3 = t2 * t; return out.set(0, 0, 0)
  .addScaledVector(p0, -0.5 * t3 + t2 - 0.5 * t).addScaledVector(p1, 1.5 * t3 - 2.5 * t2 + 1).addScaledVector(p2, -1.5 * t3 + 2 * t2 + 0.5 * t).addScaledVector(p3, 0.5 * t3 - 0.5 * t2); };
const add = (c) => ({ color: c, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });

export function createFx(scene) {
  const live = [];
  const timed = (obj, life, upd) => { scene.add(obj); live.push({ obj, life, max: life, upd }); return obj; };
  const dot = softDotTex();

  // ---------------------------------------------------------------- sword ribbon trail
  const RMAX = 64, rPos = new Float32Array(RMAX * 6), rCol = new Float32Array(RMAX * 6), rGeo = new THREE.BufferGeometry();
  rGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3).setUsage(THREE.DynamicDrawUsage));
  rGeo.setAttribute('color', new THREE.BufferAttribute(rCol, 3).setUsage(THREE.DynamicDrawUsage));
  const ri = []; for (let i = 0; i < RMAX - 1; i++) { const a = i * 2; ri.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } rGeo.setIndex(ri);
  const ribbon = new THREE.Mesh(rGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, ...add(0xffffff) })); ribbon.frustumCulled = false; scene.add(ribbon);
  const samples = []; let rLife = 0.16; const tipC = new THREE.Color(), baseC = new THREE.Color();
  const PALETTE = { sword: [new THREE.Color(2.4, 2.7, 3.0), new THREE.Color(0.25, 1.1, 2.2)], skill: [new THREE.Color(3.0, 3.1, 3.2), new THREE.Color(0.3, 1.6, 3.0)] };
  function trailStart() { samples.length = 0; }
  function trailSample(tip, base, now, kind = 'sword', pal = null) { samples.push({ tip: tip.clone(), base: base.clone(), t: now }); rLife = kind === 'skill' ? 0.32 : 0.17; tipC.copy(pal ? pal[0] : PALETTE[kind][0]); baseC.copy(pal ? pal[1] : PALETTE[kind][1]); if (samples.length > 120) samples.shift(); }
  const tmpA = V(0, 0, 0), tmpB = V(0, 0, 0);
  function updateRibbon(now) {
    while (samples.length && now - samples[0].t > rLife) samples.shift();
    let n = 0;
    const push = (tip, base, age) => { if (n >= RMAX) return; const k = Math.max(0, 1 - age / rLife), k2 = k * k; rPos.set([tip.x, tip.y, tip.z, base.x, base.y, base.z], n * 6); rCol.set([tipC.r * k2, tipC.g * k2, tipC.b * k2, baseC.r * k2 * 0.5, baseC.g * k2 * 0.5, baseC.b * k2 * 0.5], n * 6); n++; };
    const S = samples.length > RMAX / 3 ? samples.slice(-Math.floor(RMAX / 3)) : samples;
    for (let i = 0; i < S.length; i++) {
      if (i > 0) { const p0 = S[Math.max(0, i - 2)], p1 = S[i - 1], p2 = S[i], p3 = S[Math.min(S.length - 1, i + 1)];
        for (let k = 1; k < 3; k++) { const t = k / 3; push(cr(p0.tip, p1.tip, p2.tip, p3.tip, t, tmpA), cr(p0.base, p1.base, p2.base, p3.base, t, tmpB), now - (p1.t + (p2.t - p1.t) * t)); } }
      push(S[i].tip, S[i].base, now - S[i].t);
    }
    rGeo.setDrawRange(0, Math.max(0, n - 1) * 6); rGeo.attributes.position.needsUpdate = true; rGeo.attributes.color.needsUpdate = true;
    ribbon.visible = n > 1;
  }

  // ---------------------------------------------------------------- sparks (parry / clang)
  const SP = 320, spMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.022, 0.022, 0.24), new THREE.MeshBasicMaterial(add(new THREE.Color(3.4, 2.2, 0.8))), SP);
  spMesh.count = 0; spMesh.frustumCulled = false; scene.add(spMesh);
  const sparks = [], m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = V(0, 1, 0), sc = V(1, 1, 1), tgt = V(0, 0, 0);
  function burstSparks(pos, n = 200, dir = null) {
    for (let i = 0; i < n && sparks.length < SP; i++) {
      const v = V(Math.random() - 0.5, Math.random() * 0.9 + 0.1, Math.random() - 0.5).normalize();
      if (dir) v.addScaledVector(dir, 0.8).normalize();
      sparks.push({ p: pos.clone(), v: v.multiplyScalar(4 + Math.random() * 7), life: 0.45 + Math.random() * 0.55 });
    }
  }
  function updateSparks(dt) {
    let n = 0;
    for (let i = sparks.length - 1; i >= 0; i--) { const s = sparks[i]; s.life -= dt; if (s.life <= 0) { sparks.splice(i, 1); continue; }
      s.v.y -= 14 * dt; s.p.addScaledVector(s.v, dt); if (s.p.y < 0.03 && s.v.y < 0) { s.p.y = 0.03; s.v.y *= -0.35; s.v.x *= 0.6; s.v.z *= 0.6; } }
    for (const s of sparks) { m4.lookAt(tgt.copy(s.p).add(s.v), s.p, up); q.setFromRotationMatrix(m4); const k = Math.min(1, s.life * 2.5); m4.compose(s.p, q, sc.set(k, k, Math.min(2.2, s.v.length() * 0.18) * k)); spMesh.setMatrixAt(n++, m4); }
    spMesh.count = n; spMesh.visible = n > 0; if (n) spMesh.instanceMatrix.needsUpdate = true;
  }

  // ---------------------------------------------------------------- polygon shards
  const SH = 480, shMesh = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.15), new THREE.MeshBasicMaterial(add(0xffffff)), SH);
  shMesh.count = 0; shMesh.frustumCulled = false; scene.add(shMesh);
  const shards = [], tmpC = new THREE.Color(), eul = new THREE.Euler();
  function burstShards(pos, color = new THREE.Color(1.6, 2.4, 2.8), n = 40, spread = 1) {
    for (let i = 0; i < n && shards.length < SH; i++) shards.push({ p: pos.clone().add(V((Math.random() - 0.5) * spread, Math.random() * 1.6 * spread, (Math.random() - 0.5) * spread)), v: V((Math.random() - 0.5) * 6, 1.5 + Math.random() * 5, (Math.random() - 0.5) * 6), r: V(Math.random() * 6, Math.random() * 6, Math.random() * 6), rv: V(Math.random() * 9, Math.random() * 9, 0), life: 1.1, c: color.clone() });
  }
  function updateShards(dt) {
    let n = 0;
    for (let i = shards.length - 1; i >= 0; i--) { const s = shards[i]; s.life -= dt; if (s.life <= 0) { shards.splice(i, 1); continue; } s.v.y += (0.8 - s.v.y) * dt * 1.4; s.v.x *= 1 - dt; s.v.z *= 1 - dt; s.p.addScaledVector(s.v, dt); s.r.addScaledVector(s.rv, dt); }
    for (const s of shards) { const k = Math.min(1, s.life / 1.1); m4.compose(s.p, q.setFromEuler(eul.set(s.r.x, s.r.y, s.r.z)), sc.setScalar(0.4 + k * 0.8)); shMesh.setMatrixAt(n, m4); shMesh.setColorAt(n, tmpC.copy(s.c).multiplyScalar(k)); n++; }
    shMesh.count = n; shMesh.visible = n > 0; if (n) shMesh.instanceMatrix.needsUpdate = true; if (n && shMesh.instanceColor) shMesh.instanceColor.needsUpdate = true;
  }

  // ---------------------------------------------------------------- polygon shatter dissolve (SAO 多邊形碎裂消散)
  const dissolveVS = `attribute vec3 aCenter; attribute float aRand; uniform float uProg; varying float vK;
    void main() { float k = clamp( uProg * 1.25 - aRand * 0.25, 0.0, 1.0 );
      vec3 dir = normalize( normal * 0.8 + vec3( 0.0, 0.7, 0.0 ) + vec3( aRand - 0.5, 0.0, fract( aRand * 7.31 ) - 0.5 ) * 0.7 );
      vec3 p = aCenter + ( position - aCenter ) * ( 1.0 - k * 0.85 ) + dir * k * ( 1.0 + aRand * 2.6 ) + vec3( 0.0, k * k * 2.4, 0.0 );
      vK = k; gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 ); }`;
  const dissolveFS = `uniform vec3 uCol; varying float vK;
    void main() { vec3 c = mix( uCol, vec3( 1.7, 2.5, 2.9 ), smoothstep( 0.0, 0.35, vK ) ); float a = 1.0 - smoothstep( 0.5, 1.0, vK ); gl_FragColor = vec4( c * ( 0.55 + 0.9 * vK ), a ); }`;
  function shatterDissolve(geo, color = new THREE.Color(0.8, 1.4, 1.8), dur = 1.4) {
    if (geo.index) geo = geo.toNonIndexed(); // 碎片以三角形為單位飛散，共用頂點要先拆開
    const n = geo.attributes.position.count, P = geo.attributes.position, ctr = new Float32Array(n * 3), rr = new Float32Array(n);
    for (let t = 0; t + 2 < n; t += 3) { const cx = (P.getX(t) + P.getX(t + 1) + P.getX(t + 2)) / 3, cy = (P.getY(t) + P.getY(t + 1) + P.getY(t + 2)) / 3, cz = (P.getZ(t) + P.getZ(t + 1) + P.getZ(t + 2)) / 3, r = Math.random(); for (let k = 0; k < 3; k++) { ctr.set([cx, cy, cz], (t + k) * 3); rr[t + k] = r; } }
    geo.setAttribute('aCenter', new THREE.BufferAttribute(ctr, 3)); geo.setAttribute('aRand', new THREE.BufferAttribute(rr, 1));
    const mat = new THREE.ShaderMaterial({ uniforms: { uProg: { value: 0 }, uCol: { value: color } }, vertexShader: dissolveVS, fragmentShader: dissolveFS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false;
    timed(mesh, dur, (k) => { mat.uniforms.uProg.value = 1 - k; });
  }

  // ---------------------------------------------------------------- crystal auras（回復螺旋／解毒淨化環／轉移光柱）
  const helix = (() => { const pts = []; for (let i = 0; i <= 60; i++) { const t = i / 60, a = t * Math.PI * 5; pts.push(V(Math.cos(a) * 0.75, t * 2.3, Math.sin(a) * 0.75)); } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, 0.035, 5); })();
  const shaftA = shaftTex();
  function aura(type, target) {
    const g = new THREE.Group(); g.position.copy(target.position || target);
    if (type === 'heal') {
      const m = new THREE.MeshBasicMaterial({ ...add(new THREE.Color(0.5, 2.6, 0.9)), side: THREE.DoubleSide, opacity: 1 });
      const h = new THREE.Mesh(helix, m); g.add(h); const h2 = new THREE.Mesh(helix, m); h2.rotation.y = Math.PI; g.add(h2);
      timed(g, 1.1, (k) => { if (target.position) g.position.copy(target.position); h.rotation.y += 0.12; h2.rotation.y += 0.12; g.scale.set(1, 0.3 + (1 - k) * 0.9, 1); m.opacity = k; });
    } else if (type === 'anti') {
      const m = new THREE.MeshBasicMaterial({ ...add(new THREE.Color(1.6, 0.7, 2.8)), side: THREE.DoubleSide, opacity: 1 });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 6, 48), m); ring.rotation.x = Math.PI / 2; ring.position.y = 0.1; g.add(ring);
      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.035, 6, 48), m); ring2.rotation.x = Math.PI / 2; g.add(ring2);
      timed(g, 0.9, (k) => { if (target.position) g.position.copy(target.position); ring.scale.setScalar(0.3 + (1 - k) * 2.2); ring2.position.y = 2.2 * k; ring2.scale.setScalar(0.6 + k * 0.5); m.opacity = k; });
    } else if (type === 'teleport') {
      const m = new THREE.MeshBasicMaterial({ ...add(new THREE.Color(0.6, 1.7, 3.2)), alphaMap: shaftA, side: THREE.DoubleSide, opacity: 1 });
      const pil = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 14, 24, 1, true), m); pil.position.y = 7; g.add(pil);
      timed(g, 1.3, (k) => { const s = Math.sin((1 - k) * Math.PI); pil.scale.set(0.2 + s * 1.2, 1, 0.2 + s * 1.2); m.opacity = Math.min(1, k * 2); });
    }
  }
  function flash(pos, color = new THREE.Color(3, 3, 3), size = 1.6) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, ...add(color) })); s.position.copy(pos);
    timed(s, 0.14, (k) => { s.scale.setScalar(size * (1.4 - k * 0.4)); s.material.opacity = k; });
  }

  // ---------------------------------------------------------------- safe-zone hex barrier（安全圈紫色六邊形光牆）
  const hexC = makeCanvas(256, 128, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 2.5; const r = 14, dx = r * 1.732;
    for (let y = -r; y < h + r; y += r * 1.5) for (let x = -r; x < w + r; x += dx) { const ox = (Math.round(y / (r * 1.5)) % 2) * dx / 2; g.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; g.lineTo(x + ox + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); g.stroke(); } });
  const hexMat = new THREE.MeshBasicMaterial({ ...add(new THREE.Color(1.8, 0.8, 2.8)), alphaMap: tex(hexC, [4, 2], false), side: THREE.DoubleSide, opacity: 0 });
  const hexMesh = new THREE.Mesh(new THREE.SphereGeometry(1.25, 28, 16), hexMat); hexMesh.visible = false; scene.add(hexMesh);
  let hexT = 0;
  function hexShield(pos) { hexMesh.position.copy(pos).add(V(0, 1, 0)); hexT = 0.6; hexMesh.visible = true; }

  // ---------------------------------------------------------------- Switch afterimage + speed lines
  const ghostMat = new THREE.MeshBasicMaterial(add(new THREE.Color(0.55, 1.4, 1.9)));
  function ghost(geo) { const m = ghostMat.clone(); m.opacity = 0.5; const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; timed(mesh, 0.36, (k) => { m.opacity = 0.5 * k; }); }
  function speedLines(pos, dir) {
    const g = new THREE.Group(); g.position.copy(pos); const m = new THREE.MeshBasicMaterial({ ...add(new THREE.Color(1.6, 2.2, 2.6)), side: THREE.DoubleSide, opacity: 1 });
    const yaw = Math.atan2(dir.x, dir.z);
    for (let i = 0; i < 7; i++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.035, 1.8), m); p.rotation.set(Math.PI / 2, 0, 0); const o = new THREE.Group(); o.add(p); o.position.set((Math.random() - 0.5) * 1.2, 0.4 + Math.random() * 1.4, -1 - Math.random()); g.add(o); }
    g.rotation.y = yaw; timed(g, 0.3, (k) => { m.opacity = k; g.children.forEach(c => { c.position.z -= 0.15; }); });
  }

  // ---------------------------------------------------------------- status particles（中毒紫綠氣泡／麻痺黃色電弧）
  const SN = 56, stGeo = new THREE.BufferGeometry(), stPos = new Float32Array(SN * 3), stCol = new Float32Array(SN * 3), stSeed = new Float32Array(SN);
  for (let i = 0; i < SN; i++) stSeed[i] = Math.random();
  stGeo.setAttribute('position', new THREE.BufferAttribute(stPos, 3)); stGeo.setAttribute('color', new THREE.BufferAttribute(stCol, 3));
  const status = new THREE.Points(stGeo, new THREE.PointsMaterial({ map: dot, size: 0.16, vertexColors: true, ...add(0xffffff) })); status.frustumCulled = false; status.visible = false; scene.add(status);
  let stMode = null, stTarget = null;
  function setStatus(mode, target) { stMode = mode; stTarget = target; status.visible = !!mode; }
  function updateStatus(now) {
    if (!stMode || !stTarget) return; const p = stTarget.position;
    for (let i = 0; i < SN; i++) { const s = stSeed[i];
      if (stMode === 'poison') { const t = (now * (0.35 + s * 0.3) + s) % 1, a = s * 40; stPos.set([p.x + Math.cos(a) * (0.25 + s * 0.2), p.y + 0.2 + t * 1.9, p.z + Math.sin(a) * (0.25 + s * 0.2)], i * 3); const purple = i % 2; stCol.set(purple ? [1.4 * (1 - t), 0.5 * (1 - t), 2.0 * (1 - t)] : [0.5 * (1 - t), 2.0 * (1 - t), 0.6 * (1 - t)], i * 3); }
      else { const a = now * 20 + s * 30, on = Math.sin(now * 31 + s * 50) > 0.6 ? 1 : 0.1; stPos.set([p.x + Math.cos(a) * 0.35, p.y + 0.6 + s * 1.2, p.z + Math.sin(a) * 0.35], i * 3); stCol.set([2.6 * on, 2.2 * on, 0.4 * on], i * 3); } }
    stGeo.attributes.position.needsUpdate = true; stGeo.attributes.color.needsUpdate = true;
  }

  // ---------------------------------------------------------------- decals: footprints & stomp cracks (multiply, fade)
  const decalMat = (canvasPaint) => { const m = new THREE.MeshBasicMaterial({ map: tex(makeCanvas(128, 128, canvasPaint)), transparent: true, blending: THREE.MultiplyBlending, premultipliedAlpha: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
    m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', '#if defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )\n diffuseColor.rgb = mix( vec3( 1.0 ), diffuseColor.rgb, vColor.r );\n#endif'); }; return m; };
  const footMat = decalMat((g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgb(120,98,78)'; g.beginPath(); g.ellipse(w / 2, h * 0.62, w * 0.2, h * 0.28, 0, 0, 6.283); g.fill(); g.beginPath(); g.ellipse(w / 2, h * 0.24, w * 0.17, h * 0.14, 0, 0, 6.283); g.fill(); });
  const crackMat = decalMat((g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgb(70,60,50)'; g.lineCap = 'round';
    const br = (x, y, a, len, wd) => { if (len < 4) return; const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len; g.lineWidth = wd; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke(); br(x2, y2, a + (Math.random() - 0.5) * 0.9, len * 0.7, wd * 0.7); if (Math.random() < 0.5) br(x2, y2, a + (Math.random() - 0.5) * 1.6, len * 0.5, wd * 0.6); };
    for (let k = 0; k < 9; k++) br(w / 2, h / 2, k * 0.7 + Math.random() * 0.3, 18, 4); g.fillStyle = 'rgb(90,78,66)'; g.beginPath(); g.arc(w / 2, h / 2, 10, 0, 6.283); g.fill(); });
  const decalGeo = new THREE.PlaneGeometry(1, 1); decalGeo.rotateX(-Math.PI / 2);
  const mkPool = (mat, n) => { const im = new THREE.InstancedMesh(decalGeo, mat, n); im.count = 0; im.frustumCulled = false; im.setColorAt(0, new THREE.Color(0, 0, 0)); scene.add(im); return { im, list: [], n }; };
  const feet = mkPool(footMat, 64), cracks = mkPool(crackMat, 12);
  function decal(pool, pos, yaw, sx, sz, life) { if (pool.list.length >= pool.n) pool.list.shift(); pool.list.push({ p: V(pos.x, 0.035 + pool.list.length * 0.0004, pos.z), yaw, sx, sz, life, max: life }); }
  function footprint(pos, yaw) { decal(feet, pos, yaw, 0.15, 0.3, 12); }
  function crack(pos, r) { decal(cracks, pos, Math.random() * 6.283, r * 2, r * 2, 10); }
  function updateDecals(dt) { for (const pool of [feet, cracks]) { let n = 0; for (let i = pool.list.length - 1; i >= 0; i--) { const d = pool.list[i]; d.life -= dt; if (d.life <= 0) pool.list.splice(i, 1); }
    for (const d of pool.list) { m4.compose(d.p, q.setFromAxisAngle(up, d.yaw), sc.set(d.sx, 1, d.sz)); pool.im.setMatrixAt(n, m4); pool.im.setColorAt(n, tmpC.setRGB(Math.min(1, d.life / d.max * 1.5) * 0.85, 0, 0)); n++; }
    pool.im.count = n; pool.im.visible = n > 0; if (n) pool.im.instanceMatrix.needsUpdate = pool.im.instanceColor.needsUpdate = true; } }

  function update(dt, now) {
    updateRibbon(now); updateSparks(dt); updateShards(dt); updateStatus(now); updateDecals(dt);
    if (hexT > 0) { hexT -= dt; const k = Math.max(0, hexT / 0.6); hexMat.opacity = k; hexMesh.scale.setScalar(1.15 - k * 0.2); hexMesh.rotation.y += dt; if (hexT <= 0) hexMesh.visible = false; }
    for (let i = live.length - 1; i >= 0; i--) { const L = live[i]; L.life -= dt; const k = Math.max(0, L.life / L.max); L.upd?.(k, dt); if (L.life <= 0) { scene.remove(L.obj); L.obj.traverse(o => { if (o.isMesh || o.isSprite) { if (o.geometry !== helix && o.geometry !== decalGeo) o.geometry?.dispose(); o.material.dispose?.(); } }); live.splice(i, 1); } }
  }
  function clear() { samples.length = 0; sparks.length = 0; shards.length = 0; for (const L of live) scene.remove(L.obj); live.length = 0; feet.list.length = 0; cracks.list.length = 0; }
  return { trailStart, trailSample, burstSparks, burstShards, shatterDissolve, aura, flash, hexShield, ghost, speedLines, setStatus, footprint, crack, update, clear };
}
