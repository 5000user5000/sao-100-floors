// 第 028 層「狼之原」機制原型：血狼／血狼首領的程序化四足模型與狼群循跡 AI。
// AI-assisted（Claude），human_curator: @clktease。
// 模型是多段車削軀幹＋雙節四肢＋尾巴的低多邊形四足獸，不用球體／膠囊冒充。
import * as THREE from 'three';
import { DESIGN, CHOSEN, scentLevel, shouldStartTracking, windFromVector } from './scent-rules.js';

const FUR = { wolf: 0x6e5d50, wolfBelly: 0xa59382, leader: 0x5b2a23, leaderBelly: 0x8c5a4a };

function lathe(profile, segs) {
  const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segs);
  g.rotateX(Math.PI / 2); // 車削軸 Y → 朝前 +Z
  return g;
}

/** 建一隻狼。回傳 { group, root, legs, tail, head, eyeMat } */
export function createWolfMesh({ leader = false } = {}) {
  const fur = new THREE.MeshStandardMaterial({ color: leader ? FUR.leader : FUR.wolf, roughness: 0.92, flatShading: true });
  const belly = new THREE.MeshStandardMaterial({ color: leader ? FUR.leaderBelly : FUR.wolfBelly, roughness: 0.95, flatShading: true });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1c1714, roughness: 0.7 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x220000, emissive: leader ? 0xff3a1a : 0xffb030, emissiveIntensity: 0.4 });

  const group = new THREE.Group();     // 世界位置＋朝向
  const root = new THREE.Group();      // 身體起伏、趴下
  group.add(root);
  const add = (parent, geo, mat, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z);
    m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
  };

  // 軀幹：尾端細、胸腔深
  const torso = lathe([[0, -0.7], [0.15, -0.63], [0.21, -0.46], [0.23, -0.22], [0.26, 0.04], [0.3, 0.28], [0.29, 0.46], [0.2, 0.6], [0, 0.67]], 9);
  torso.scale(0.82, 1.12, 1);
  add(root, torso, fur, 0, 0.8, 0);
  const underside = lathe([[0, -0.4], [0.14, -0.3], [0.17, 0.0], [0.2, 0.3], [0, 0.45]], 7);
  underside.scale(0.75, 0.6, 1);
  add(root, underside, belly, 0, 0.67, 0.05);
  // 頸與鬃毛
  const neck = add(root, new THREE.CylinderGeometry(0.13, 0.2, 0.46, 7), fur, 0, 0.96, 0.6);
  neck.rotation.x = 0.95;
  const ruff = add(root, new THREE.ConeGeometry(0.31, 0.42, 8, 1, true), fur, 0, 0.94, 0.5);
  ruff.rotation.x = -1.1;
  for (let i = 0; i < 5; i++) { // 背脊的粗毛
    const tuft = add(root, new THREE.ConeGeometry(0.05, 0.16, 4), leader ? belly : fur, 0, 1.1 - i * 0.02, 0.36 - i * 0.2);
    tuft.rotation.x = -0.9;
  }
  // 頭
  const head = new THREE.Group(); head.position.set(0, 1.12, 0.8); root.add(head);
  const skull = lathe([[0, -0.17], [0.13, -0.12], [0.155, 0.0], [0.12, 0.1], [0.075, 0.21], [0.055, 0.31], [0, 0.34]], 8);
  skull.scale(0.95, 0.82, 1);
  add(head, skull, fur, 0, 0, 0);
  add(head, new THREE.BoxGeometry(0.05, 0.035, 0.04), dark, 0, 0.0, 0.335); // 鼻
  const jaw = add(head, new THREE.BoxGeometry(0.09, 0.04, 0.22), belly, 0, -0.07, 0.15); jaw.rotation.x = 0.08;
  [-1, 1].forEach((s) => {
    const ear = add(head, new THREE.ConeGeometry(0.055, 0.17, 4), fur, s * 0.08, 0.15, -0.07);
    ear.rotation.z = -s * 0.18;
    add(head, new THREE.BoxGeometry(0.035, 0.02, 0.02), eyeMat, s * 0.072, 0.055, 0.11);
  });
  // 四肢（髖部為樞紐，膝下再一節）
  const legs = [];
  [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([sx, sz]) => {
    const hip = new THREE.Group(); hip.position.set(sx * 0.15, 0.78, sz * 0.42); root.add(hip);
    const upperGeo = new THREE.CylinderGeometry(sz > 0 ? 0.065 : 0.09, 0.05, 0.42, 6); upperGeo.translate(0, -0.21, 0);
    add(hip, upperGeo, fur);
    const knee = new THREE.Group(); knee.position.set(0, -0.42, 0); hip.add(knee);
    const lowerGeo = new THREE.CylinderGeometry(0.042, 0.036, 0.33, 6); lowerGeo.translate(0, -0.165, 0);
    add(knee, lowerGeo, fur);
    add(knee, new THREE.BoxGeometry(0.085, 0.05, 0.13), dark, 0, -0.33, 0.03);
    legs.push({ hip, knee, front: sz > 0, phase: (sx * sz > 0) ? 0 : Math.PI }); // 對角步態
  });
  // 尾巴
  const tail = new THREE.Group(); tail.position.set(0, 0.9, -0.66); root.add(tail);
  const tailGeo = new THREE.CylinderGeometry(0.075, 0.025, 0.6, 6); tailGeo.translate(0, -0.3, 0);
  add(tail, tailGeo, fur);
  tail.rotation.x = 2.3;

  if (leader) group.scale.setScalar(1.3);
  return { group, root, legs, tail, head, eyeMat, jaw };
}

/** 依移動速度、趴臥與嗅聞程度擺出姿勢。 */
function poseWolf(w, dt, t) {
  const m = w.mesh;
  const speed = w.speedNow;
  const gaitRate = speed < 2.6 ? 6.5 : 9.5;
  w.gait += dt * (speed > 0.1 ? gaitRate * Math.min(1.4, 0.45 + speed / 4.5) : 0);
  const amp = Math.min(0.75, speed * 0.16);
  const lie = w.lie;
  for (const L of m.legs) {
    const s = Math.sin(w.gait + L.phase);
    const walkU = s * amp, walkK = (L.front ? Math.max(0, -s) : -Math.max(0, s)) * amp * 1.3;
    const lieU = L.front ? -1.35 : 1.25, lieK = L.front ? 1.2 : -1.9;
    L.hip.rotation.x = walkU * (1 - lie) + lieU * lie;
    L.knee.rotation.x = walkK * (1 - lie) + lieK * lie;
  }
  m.root.position.y = -0.5 * lie + Math.abs(Math.sin(w.gait)) * amp * 0.06;
  const howl = Math.min(1, w.howl);
  const sniff = w.sniff * (1 - lie);
  m.head.rotation.x = -howl * 0.95 + sniff * 0.75 + lie * 0.35 + Math.sin(t * 1.3 + w.seed) * 0.04;
  m.head.position.y = 1.12 - sniff * 0.28 - lie * 0.1;
  m.jaw.rotation.x = 0.08 + howl * 0.35;
  m.tail.rotation.x = 2.3 - Math.min(0.5, speed * 0.1) + (w.state === 'hunt' ? -0.45 : 0);
  m.tail.rotation.z = Math.sin(t * (speed > 0.2 ? 9 : 2) + w.seed) * (0.12 + speed * 0.03);
  if (w.howl > 0) w.howl = Math.max(0, w.howl - dt);
}

/**
 * 狼群管理。packs 來自 CHOSEN.packs；每群預建 6 隻（4 隻常駐 + 2 隻只在雨停出巢潮 +50% 時出巢）。
 */
export function createPacks(scene, { heightAt }) {
  const rand = (() => { let a = 20281; return () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; })();
  const packs = CHOSEN.packs.map((cfg) => {
    const total = Math.round(cfg.wolves * DESIGN.postStormCountMult); // 4 → 6
    const wolves = [];
    for (let i = 0; i < total; i++) {
      const isLeader = cfg.leader && i === 0;
      const mesh = createWolfMesh({ leader: isLeader });
      const a = rand() * Math.PI * 2, r = 2 + rand() * 5;
      const w = {
        mesh, leader: isLeader, extra: i >= cfg.wolves, seed: rand() * 10,
        x: cfg.den[0] + Math.cos(a) * r, z: cfg.den[1] + Math.sin(a) * r,
        heading: rand() * 6.28, speedNow: 0, gait: rand() * 6, lie: 1, sniff: 0, howl: 0,
        slot: i - (total - 1) / 2, state: 'rest', wanderT: rand() * 8, wx: 0, wz: 0, active: i < cfg.wolves
      };
      w.wx = w.x; w.wz = w.z;
      mesh.group.visible = w.active;
      scene.add(mesh.group);
      wolves.push(w);
    }
    return { ...cfg, wolves, mode: 'rest', lowTimer: 0, searchA: 0 };
  });
  let packsHuntAnnounced = false;

  function centroid(pack) {
    let x = 0, z = 0, n = 0;
    for (const w of pack.wolves) if (w.active) { x += w.x; z += w.z; n++; }
    return n ? [x / n, z / n] : pack.den;
  }

  /**
   * ctx: { dt, t, player:[x,z], scent, wind, trail:[{x,z,t}], stormPhase, surge, playerActive }
   * 回傳事件陣列：{type:'track'|'hunt'|'lost'|'caught'|'surge-spot', pack}
   */
  function update(ctx) {
    const events = [];
    const level = scentLevel(ctx.scent);
    const [px, pz] = ctx.player;
    const [fx, fz] = windFromVector(ctx.wind);

    // --- 狼群層級的狀態切換 ---
    for (const pack of packs) {
      const c = centroid(pack);
      const dPlayer = Math.hypot(px - c[0], pz - c[1]);
      const chasing = pack.mode === 'track' || pack.mode === 'hunt';
      if (!ctx.playerActive) { if (chasing) pack.mode = 'return'; continue; }
      if (!chasing && shouldStartTracking(ctx.scent, ctx.player, c, ctx.wind)) {
        pack.mode = level === 2 ? 'hunt' : 'track'; pack.lowTimer = 0;
        events.push({ type: 'track', pack });
        pack.wolves.forEach((w) => { if (w.active) w.howl = w.leader ? 1.6 : 0; });
      } else if (chasing) {
        if (ctx.scent < DESIGN.trackThreshold) {
          pack.lowTimer += ctx.dt;
          if (pack.lowTimer >= DESIGN.loseTrackS) { pack.mode = 'return'; pack.lowTimer = 0; events.push({ type: 'lost', pack }); }
        } else {
          pack.lowTimer = 0;
          if (level === 2 && pack.mode === 'track') pack.mode = 'hunt';
          if (level < 2 && pack.mode === 'hunt') pack.mode = 'track';
        }
      } else if (ctx.surge && pack.mode !== 'surge') {
        pack.mode = 'surge'; events.push({ type: 'surge', pack });
      } else if (!ctx.surge && pack.mode === 'surge') {
        pack.mode = 'return';
      }
      // 雨停出巢潮：+50% 的兩隻出巢
      pack.wolves.forEach((w) => {
        if (!w.extra) return;
        if (ctx.surge && !w.active) { w.active = true; w.mesh.group.visible = true; w.x = pack.den[0]; w.z = pack.den[1]; w.lie = 0; }
      });
      // 出巢潮：近距離目視直接轉為獵殺
      if (pack.mode === 'surge') {
        for (const w of pack.wolves) {
          if (w.active && Math.hypot(px - w.x, pz - w.z) < CHOSEN.surgeSightM) {
            pack.mode = 'hunt'; pack.lowTimer = 0; events.push({ type: 'surge-spot', pack }); break;
          }
        }
      }
    }
    // 70 檔：首領召集嚎叫，200 m 內的狼群合流
    const anyChasing = packs.some((p) => p.mode === 'track' || p.mode === 'hunt');
    if (ctx.playerActive && level === 2 && anyChasing) {
      let merged = false;
      for (const pack of packs) {
        const c = centroid(pack);
        if (pack.mode !== 'hunt' && Math.hypot(px - c[0], pz - c[1]) <= DESIGN.huntRangeM) { pack.mode = 'hunt'; pack.lowTimer = 0; merged = true; }
      }
      if (!packsHuntAnnounced) { packsHuntAnnounced = true; events.push({ type: 'hunt', merged });
        packs.forEach((p) => p.wolves.forEach((w) => { if (w.leader) w.howl = 1.6; })); }
    }
    if (level < 2) packsHuntAnnounced = false;

    // --- 每隻狼的移動 ---
    const newest = ctx.trail.length ? ctx.trail[ctx.trail.length - 1] : null;
    for (const pack of packs) {
      const chasing = pack.mode === 'track' || pack.mode === 'hunt';
      for (const w of pack.wolves) {
        if (!w.active) continue;
        let tx = w.x, tz = w.z, want = 0, sniff = 0;
        const dP = Math.hypot(px - w.x, pz - w.z);
        if (chasing) {
          const spd = pack.mode === 'hunt' ? CHOSEN.wolfHuntSpeed : CHOSEN.wolfTrackSpeed;
          if (dP < CHOSEN.wolfSightM) {               // 近距離：直接撲向玩家
            tx = px + w.slot * 0.6; tz = pz; want = spd;
          } else if (newest) {                         // 循著最新的嗅跡點；先繞到下風側再收攏（包抄）
            const perpX = -fz, perpZ = fx;
            const flank = Math.hypot(newest.x - w.x, newest.z - w.z) > 16 ? 10 : 1.5;
            tx = newest.x - fx * flank + perpX * w.slot * (flank > 2 ? 5 : 1.2);
            tz = newest.z - fz * flank + perpZ * w.slot * (flank > 2 ? 5 : 1.2);
            want = spd;
            if (Math.hypot(newest.x - w.x, newest.z - w.z) < 4) { // 嗅跡斷在這裡：繞圈嗅聞
              pack.searchA += ctx.dt * 0.6;
              tx = newest.x + Math.cos(pack.searchA + w.slot) * 6; tz = newest.z + Math.sin(pack.searchA + w.slot) * 6;
              want = 1.8; sniff = 1;
            }
          } else { sniff = 1; want = 1.2; tx = w.x + Math.cos(ctx.t + w.seed) * 3; tz = w.z + Math.sin(ctx.t + w.seed) * 3; }
          if (want > 3 && dP > CHOSEN.wolfSightM) sniff = 0.55;
          w.lie = Math.max(0, w.lie - ctx.dt * 2.5);
        } else if (pack.mode === 'surge') {
          w.wanderT -= ctx.dt;
          if (w.wanderT <= 0) {                        // 往玩家所在區域巡獵（不知道確切位置）
            const a = Math.random() * 6.28, r = 20 + Math.random() * 30;
            w.wx = px + Math.cos(a) * r; w.wz = pz + Math.sin(a) * r; w.wanderT = 4 + Math.random() * 4;
          }
          tx = w.wx; tz = w.wz; want = 2.8; sniff = 0.4;
          w.lie = Math.max(0, w.lie - ctx.dt * 2.5);
        } else if (pack.mode === 'return') {
          tx = pack.den[0] + Math.cos(w.seed) * 4; tz = pack.den[1] + Math.sin(w.seed) * 4; want = 2.6;
          if (pack.wolves.every((o) => !o.active || Math.hypot(o.x - pack.den[0], o.z - pack.den[1]) < 9)) {
            pack.mode = 'rest';
            pack.wolves.forEach((o) => { if (o.extra && !ctx.surge) { o.active = false; o.mesh.group.visible = false; } });
          }
        } else {                                       // rest：趴著，偶爾起來在巢附近走動
          w.wanderT -= ctx.dt;
          if (w.wanderT <= 0) {
            const a = Math.random() * 6.28, r = 2 + Math.random() * 7;
            w.wx = pack.den[0] + Math.cos(a) * r; w.wz = pack.den[1] + Math.sin(a) * r; w.wanderT = 7 + Math.random() * 10;
          }
          const dW = Math.hypot(w.wx - w.x, w.wz - w.z);
          if (dW > 0.6 && w.wanderT > 4) { tx = w.wx; tz = w.wz; want = CHOSEN.wolfWanderSpeed; w.lie = Math.max(0, w.lie - ctx.dt * 1.5); }
          else w.lie = Math.min(1, w.lie + ctx.dt * 0.7);
          sniff = 0.2;
        }
        // 轉向與前進
        const dx = tx - w.x, dz = tz - w.z, d = Math.hypot(dx, dz);
        if (d > 0.3 && want > 0 && w.lie < 0.5) {
          const target = Math.atan2(dx, dz);
          let diff = target - w.heading; diff = Math.atan2(Math.sin(diff), Math.cos(diff));
          w.heading += diff * Math.min(1, ctx.dt * (want > 3 ? 6 : 3));
          w.speedNow += (Math.min(want, d * 2) - w.speedNow) * Math.min(1, ctx.dt * 3);
        } else {
          w.speedNow += (0 - w.speedNow) * Math.min(1, ctx.dt * 4);
        }
        w.x += Math.sin(w.heading) * w.speedNow * ctx.dt;
        w.z += Math.cos(w.heading) * w.speedNow * ctx.dt;
        w.sniff += (sniff - w.sniff) * Math.min(1, ctx.dt * 3);
        if (chasing && ctx.playerActive && dP < CHOSEN.wolfCatchRadiusM) events.push({ type: 'caught', pack });
        // 眼睛：循跡時發亮
        w.mesh.eyeMat.emissiveIntensity = chasing || pack.mode === 'surge' ? 3.2 : 0.4;
      }
    }
    // 狼與狼之間互相推開
    const all = packs.flatMap((p) => p.wolves.filter((w) => w.active));
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
      if (d > 0.001 && d < 1.3) { const k = (1.3 - d) / d * 0.5; a.x -= dx * k; a.z -= dz * k; b.x += dx * k; b.z += dz * k; }
    }
    // 套到模型上（貼地、依坡度前後傾）
    for (const w of all) {
      const y = heightAt(w.x, w.z);
      const fwdX = Math.sin(w.heading), fwdZ = Math.cos(w.heading);
      const yF = heightAt(w.x + fwdX * 0.6, w.z + fwdZ * 0.6), yB = heightAt(w.x - fwdX * 0.6, w.z - fwdZ * 0.6);
      w.mesh.group.position.set(w.x, y, w.z);
      w.mesh.group.rotation.set(0, w.heading, 0);
      w.mesh.root.rotation.x = -Math.atan2(yF - yB, 1.2);
      poseWolf(w, ctx.dt, ctx.t);
    }
    return events;
  }

  function resetAll() {
    for (const pack of packs) {
      pack.mode = 'rest'; pack.lowTimer = 0;
      pack.wolves.forEach((w, i) => {
        const a = i / pack.wolves.length * 6.28;
        w.x = pack.den[0] + Math.cos(a) * 4; w.z = pack.den[1] + Math.sin(a) * 4; w.lie = 1; w.speedNow = 0;
        if (w.extra) { w.active = false; w.mesh.group.visible = false; }
      });
    }
    packsHuntAnnounced = false;
  }

  return { packs, update, resetAll, centroid };
}
