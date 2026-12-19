// 導覽錄影模式（網址 ?record=tour）【本計畫原創】
// 只在錄影時載入：照時間表自動走路、開門、找 NPC 交談、打狼、看北側崖壁、上登山口，
// Boss 頁再接一段短 Boss 戰到「Congratulations!!」。
// 字幕（中／英）與段落配樂記在 cues / music，交給 tools/record-tour.mjs 產生 SRT 與混音。
// 沒有這個旗標時 main.js 不載入本檔，遊戲行為不變。

const FPS_DT = 1 / 60;

/** NPC 台詞的英文（錄影時實際抽到的句子；沒有對到的留空，錄完由產生器補） */
export const DIALOG_EN = {};

export function createTour(ctx) {
  const { page, player, cam, P, S, npcs, inn, packs, boss, town, startAttack, innAct, enterBoss, heightAt, $ } = ctx;
  const T = { t: 0, ready: false, started: false, done: false, cues: [], music: [], segs: [], dlg: [] };
  const fade = mk('recFade'), title = mk('recTitle');
  title.innerHTML = '<b>第 28 層　狼之原</b><span>FLOOR 28 — THE WOLF PLAINS</span><i>嗅跡與風向・機制原型導覽</i>';
  let fadeV = 1; fade.style.opacity = '1';

  // ---------- 小工具 ----------
  function mk(id) { const e = document.createElement('div'); e.id = id; document.body.appendChild(e); return e; }
  const say = (zh, en, dur) => T.cues.push({ t0: T.t, t1: T.t + dur, zh, en });
  const music = (name) => T.music.push({ t: T.t, name });
  const ang = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  let goal = null, path = [], run = false, look = null;
  function goTo(pts, { running = false } = {}) { path = pts.map((p) => [p[0], p[1]]); goal = path.shift() || null; run = running; }
  function teleport(x, z, heading, camOff = 0) {
    player.x = x; player.z = z; player.heading = heading; player.speed = 0;
    cam.yaw = heading + Math.PI + camOff;
    ctx.snapCamera();
    goal = null; path = [];
  }
  const camT = { yawOff: 0, pitch: 0.12, dist: 6.2 };
  function camShot(o) { Object.assign(camT, o); }

  // 輸入：把世界座標的前進方向換成相對相機的 WASD 量
  function input(yaw) {
    if (!T.started || T.done || !goal) return { ix: 0, iz: 0, run: false };
    const dx = goal[0] - player.x, dz = goal[1] - player.z, d = Math.hypot(dx, dz);
    if (d < (path.length ? 1.2 : 0.5)) { goal = path.shift() || null; if (!goal) return { ix: 0, iz: 0, run: false }; }
    const a = Math.atan2(goal[0] - player.x, goal[1] - player.z);
    const wx = Math.sin(a), wz = Math.cos(a);
    const fX = -Math.sin(yaw), fZ = -Math.cos(yaw), rX = -fZ, rZ = fX;
    return { ix: wx * rX + wz * rZ, iz: wx * fX + wz * fZ, run };
  }
  const moving = () => !!goal;

  // ---------- 段落腳本：每段是 [長度, 開始時做的事, 每幀做的事] ----------
  const steps = [];
  const seg = (name, dur, start, tick = () => {}) => steps.push({ name, dur, start, tick });
  const nearestNpc = (key) => npcs.list.find((n) => n.key === key);

  // 對話：交談一句，下一幀把對話框的字記成字幕
  let pendingTalk = null;
  function talk(dur) {
    if (npcs.tryTalk(player.x, player.z)) pendingTalk = { dur, wait: 1 };   // 對話框下一幀才換字
  }
  function grabTalk() {
    if (!pendingTalk) return;
    if (pendingTalk.wait-- > 0) return;
    const tk = $('npcTalk'), p = tk.querySelector('p'), who = tk.querySelector('.who b');
    if (!p || tk.hidden) return;
    const zh = `${who ? who.textContent + '：' : ''}${p.textContent}`;
    T.dlg.push(zh);
    say(zh, DIALOG_EN[zh] || '', pendingTalk.dur - 0.2);
    pendingTalk = null;
  }

  // 戰鬥：靠近最近的目標、普通斬＋三招輪流
  let atkT = 0, skillI = 0;
  function fight(dt, targets, reach = 2.6) {
    P.hp = Math.max(P.hp, P.maxHp * 0.55);                 // 錄影用：不讓角色倒下打斷鏡頭
    let best = null, bd = 1e9;
    for (const w of targets) { const d = Math.hypot(w.x - player.x, w.z - player.z); if (d < bd) { bd = d; best = w; } }
    if (!best) { goal = null; return; }
    if (bd > reach) { goal = [best.x, best.z]; run = bd > 6; } else goal = null;
    atkT -= dt;
    if (bd < reach + 1.5 && atkT <= 0) {
      const k = skillI % 4 === 3 ? 'basic' : [0, 1, 2][skillI % 3];
      if (P.cds[k] > 0) startAttack('basic'); else startAttack(k);
      skillI++; atkT = 0.55;
    }
  }

  if (page === 'index') {
    const innP = town.inn.points.door.p, cen = town.inn.centre;
    const ox = innP.x - cen.x, oz = innP.z - cen.z, ol = Math.hypot(ox, oz);
    const doorOut = [innP.x + ox / ol * 1.4, innP.z + oz / ol * 1.4], doorIn = [innP.x - ox / ol * 2.4, innP.z - oz / ol * 2.4];

    seg('outpost', 17, () => {
      music('plains');
      teleport(2, 86, 0); camShot({ yawOff: 0.9, pitch: 0.16, dist: 7 });
      goTo([[1, 100], [0, 110], [0, 124], [0, 136]]);
      say('第 28 層「狼之原」：一片會被狼群嗅出行蹤的高原', 'Floor 28, the Wolf Plains: a highland where wolf packs track you by scent.', 5.5);
    }, (dt, u, tt, atU) => {
      camT.yawOff = 0.9 - u * 0.9;
      if (atU(0.36)) say('遺跡哨：南邊出發的營地，帳篷、營火、風旗都跟著風向擺', 'The ruin outpost: tents, campfire and the wind vane all follow the wind.', 5.5);
      if (atU(0.7)) say('往南是主城「黑岩關」', 'South lies the main town, Blackrock Pass.', 4);
    });
    seg('town', 27, () => {
      music('town');
      teleport(0, 143.5, 0); camShot({ yawOff: 0, pitch: 0.14, dist: 7 });
      goTo(npcs.nav.path(0, 143.5, 0, 165).concat(npcs.nav.path(0, 165, doorOut[0], doorOut[1])));
      say('黑岩關：城牆、風旗塔、鍛冶場、公會與旅店', 'Blackrock Pass: walls, a wind-flag tower, the forge, the guild hall and the inn.', 6);
    }, (dt, u, tt, atU) => {
      if (atU(0.3)) say('五位居民有自己的作息：白天在工作站，傍晚上旅店，夜裡回家', 'Five townsfolk keep daily routines: work by day, the inn at dusk, home at night.', 7);
      if (atU(0.62)) say('他們會自己找路、讓路，還會替自己開門', 'They path-find around walls, step aside for you, and open doors themselves.', 6);
      if (!moving()) { camT.yawOff += (0 - camT.yawOff) * dt; }
    });
    seg('inn', 34, () => {
      music('town');
      teleport(doorOut[0], doorOut[1], Math.atan2(innP.x - doorOut[0], innP.z - doorOut[1])); camShot({ yawOff: 0, pitch: 0.16, dist: 5 });
      say('旅店「狼燈亭」：按 E 開門就能走進去', 'The Wolf Lantern inn: press E at the door to walk in.', 5);
      T.innStage = 0;
    }, (dt, u, tt, atU) => {
      if (T.innStage === 0 && tt > 1.2) { innAct(); T.innStage = 1; }
      if (T.innStage === 1 && tt > 2.4) { goTo([doorIn]); T.innStage = 2; }
      if (T.innStage === 2 && !moving()) {
        const h = nearestNpc('helga').n.group.position;
        const dx = h.x - player.x, dz = h.z - player.z, d = Math.hypot(dx, dz);
        goTo([[h.x - dx / d * 1.6, h.z - dz / d * 1.6]]); T.innStage = 3;
      }
      if (T.innStage === 3 && !moving()) {
        const h = nearestNpc('helga').n.group.position;
        player.heading = Math.atan2(h.x - player.x, h.z - player.z); camT.yawOff = 0.5;
        T.innStage = 4; T.talkAt = tt + 0.4; T.talks = 0;
      }
      if (T.innStage === 4 && tt >= T.talkAt && T.talks < 3) { talk(5.5); T.talks++; T.talkAt = tt + 5.5; }
      if (T.innStage === 4 && T.talks >= 3 && tt > T.talkAt) { T.innStage = 5; say('床能記錄進度，寄物箱和布告板也都能用', 'The bed saves your progress; the chest and notice board work too.', 5); }
      grabTalk();
    });
    seg('wolves', 21, () => {
      music('combat');
      const B = packs.packs.find((p) => p.id === 'B');
      teleport(B.den[0] + 2, B.den[1] + 17, Math.PI); camShot({ yawOff: 0.2, pitch: 0.3, dist: 8 });
      say('西側窪地的狼群：嗅跡越重，牠們越快找上門', 'The western hollow pack: the stronger your scent, the faster they find you.', 6);
      T.packB = B; T.engaged = false;
    }, (dt, u, tt, atU) => {
      const B = T.packB;
      if (!T.engaged && tt > 2.5) { B.mode = 'hunt'; B.aggro = 1; S.scent = Math.max(S.scent, 72); T.engaged = true; }
      if (T.engaged) fight(dt, B.wolves.filter(packs.alive));
      if (atU(0.3)) say('普通斬與三招技能：橫斬擊退、垂直斬擊倒', 'Basic slash plus three skills: a sweeping knock-back and a vertical knock-down.', 6);
      if (atU(0.64)) say('戰鬥會讓嗅跡持續上升；打完要找溪水或順風處把味道壓下來', 'Fighting raises your scent; cool it off in the stream or downwind afterwards.', 7);
    });
    seg('cliff', 25.5, () => {
      music('plains');
      S.scent = 0; for (const p of packs.packs) { p.mode = 'return'; p.aggro = 0; }
      teleport(-9, -70, Math.PI); camShot({ yawOff: 0.25, pitch: -0.02, dist: 7.5 });
      goTo([[-8, -90], [-2, -112], [0, -121], [0, -125.6]]);
      say('北側的黑岩崖壁：離線烘焙的玄武岩柱、岩層平台、排水溝與落石坡', 'The northern Blackrock cliffs: baked offline with basalt columns, ledges, gullies and talus.', 7);
    }, (dt, u, tt, atU) => {
      camT.yawOff = 0.25 - Math.min(1, u * 1.6) * 0.25;
      if (atU(0.38)) say('崖後的高原跑過水流模擬，溝槽和崖腳的落石錐對得上', 'The plateau behind was run through a flow simulation, so gullies line up with the talus cones.', 7);
      if (!moving() && !T.gate) { T.gate = true; T.gateAt = tt; say('黑岩山道登山口：往上就是守層 Boss', 'The Blackrock trailhead: the floor boss waits at the top.', 5); }
      if (T.gate && !T.brief && tt > T.gateAt + 2) { T.brief = true; $('bossBrief').classList.add('show'); }
    });
  } else {
    seg('boss', 32, () => {
      music('boss');
      say('黑石要塞塔：黑岩狼王「朔牙」與攻略隊', 'Blackstone Keep: the Blackrock Wolf King, Sakuga, and the raid party.', 6);
    }, (dt, u, tt, atU) => {
      if (!boss.active) return;
      fight(dt, boss.targets(), 3.6);
      if (atU(0.28)) say('五名隊友各自站位，看到地面預警才閃', 'Five AI allies hold their positions and dodge when the ground warnings appear.', 6);
      if (atU(0.6)) say('三條血、三個階段，中間有灌雨與碎甲長嚎', 'Three health bars, three phases, with flooding rain and an armour-shattering howl in between.', 7);
    });
    seg('finale', 16, () => {
      const B = boss.state;
      Object.assign(B, { phase: 3, invuln: false, p3T: 0, nextCharge: 9, hp: Math.round(B.maxHp * 0.012), act: null, window: 0 });
      B.cds.spin = 6; B.cds.scentHunt = 9;
      if (boss.king.mesh.armor) boss.king.mesh.armor.visible = false;
      say('（快轉到第三階段）', '(Skipping ahead to phase three)', 3);
    }, (dt, u, tt, atU) => {
      const B = boss.state;
      if (B.phase < 4) { fight(dt, boss.targets(), 3.6); if (tt > 7 && B.hp > 0) B.hp = 0; }
      else if (!T.won) { T.won = true; say('討伐成功', 'Raid cleared!', 6); }
    });
  }
  const from = new URLSearchParams(location.search).get('tourFrom');   // 除錯：從某段開始
  if (from && steps.some((x) => x.name === from)) steps.splice(0, steps.findIndex((x) => x.name === from));
  const total = steps.reduce((s, x) => s + x.dur, 0);

  // ---------- 每幀 ----------
  let si = -1, segT = 0;
  function update(dt) {
    if (!T.ready) {
      const ok = player.rig && (page === 'boss' ? $('bossBrief').classList.contains('show') : ctx.cliffReady());
      if (ok) { T.readyT = (T.readyT || 0) + dt; if (T.readyT > 2.5) T.ready = true; }
      return;
    }
    if (!T.started) {
      if (!T.go) return;                                 // 等錄影器（或 ?record=tour&autoplay）按開始
      T.started = true;
      if (page === 'boss') { $('bossBrief').classList.remove('show'); enterBoss('none'); }
    }
    if (T.done) return;
    if (T.wt0 === undefined) T.wt0 = S.weatherT;
    S.weatherT = T.wt0;                                 // 錄影時天氣停在開場的晴天
    T.t += dt; segT += dt;
    if (si < 0 || segT >= steps[si].dur) {
      if (si >= 0) T.segs[si].t1 = T.t - dt;
      si++; segT = 0;
      if (si >= steps.length) { T.done = true; fade.style.opacity = '1'; return; }
      T.segs.push({ name: steps[si].name, t0: T.t });
      steps[si].start();
    }
    const st = steps[si];
    st.tick(dt, segT / st.dur, segT, (f) => segT >= f * st.dur && segT - dt < f * st.dur);   // atU：這段的第 f 比例處，只成立一幀
    // 片頭標題：開場 4.5 秒
    title.style.opacity = String(page === 'index' && T.t < 5 ? Math.min(1, T.t / 0.6, (5 - T.t) / 0.8) : 0);
    // 換段淡入淡出（0.5 秒）
    const toEnd = st.dur - segT;
    fadeV = Math.max(0, 1 - segT / 0.5, 1 - toEnd / 0.5);
    if (page === 'boss' && si === 0 && segT < 1.5) fadeV = Math.max(fadeV, 1 - (segT - 0.5));
    fade.style.opacity = fadeV.toFixed(3);
    // 鏡頭：跟在角色身後，平滑轉向
    if (!(page === 'boss' && st.name === 'finale' && boss.state.phase >= 4)) {
      const want = player.heading + Math.PI + camT.yawOff;
      cam.yaw += ang(want - cam.yaw) * Math.min(1, dt * 2.2);
      cam.pitch += (camT.pitch - cam.pitch) * Math.min(1, dt * 2);
      cam.dist += (camT.dist - cam.dist) * Math.min(1, dt * 2);
    }
  }
  T.update = update; T.input = input; T.total = total; T.dt = FPS_DT;
  T.start = () => { T.go = true; };
  return T;
}
