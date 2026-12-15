// 第 34 層 3D 哨站鎮 — 主程式（第一期：鎮核心）
// ai_assisted: true | ai_role: 人類層主定世界觀與機制，AI 協助實作，待層主逐字審校 | human_curator: @jacky013579
import * as THREE from "three";
import { launchLinkStartLogin } from "../../shared/link-start-login.js";
import { createAincradCinemaPipeline } from "../floor-001/aincrad-lighting.js";
import { ZONE_DEFS, bandOf, settleDay, bossRoute, describeSettle, createEcologyState } from "./ecology.js";
import { buildTown, LANDMARKS, FENCE_R } from "./town.js";
import { NPC_DEFS, createNpcFigure } from "./npc.js";
import { createTownAudio } from "./audio.js";

const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const statusEl = $("status-line");
let statusTimer = 0;
function notice(msg, sticky = false) {
  statusEl.textContent = msg;
  clearTimeout(statusTimer);
  if (!sticky) statusTimer = setTimeout(() => { statusEl.textContent = ""; }, 7000);
}
function toast(msg, ms = 4200) {
  const el = $("toast");
  el.textContent = msg; el.style.display = "block";
  clearTimeout(el._t); el._t = setTimeout(() => { el.style.display = "none"; }, ms);
}

/* ---------- Renderer / Scene / Camera ---------- */
const canvas = $("scene");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false; // 靜態場景陰影只渲染一次，NPC/玩家用貼地假陰影
renderer.shadowMap.needsUpdate = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 1600);

// 共用電影光影管線：實際簽名 (renderer, camera) + render(scene)（文件三參數寫法是錯的）
let pipeline = null;
try {
  pipeline = createAincradCinemaPipeline(renderer, camera);
  if (pipeline) pipeline.setMood("dawn");
  else notice("光影管線不可用（非 WebGL2），以標準渲染運行", true);
} catch (e) {
  notice("光影管線啟用失敗，以標準渲染運行：" + e.message, true);
}

const town = buildTown(THREE, scene, notice);
const ecology = createEcologyState();
town.drawBoard(ecology);
town.setZoneBands(ecology);

/* ---------- 玩家（程序代理先行，共用 town-player 熱替換） ---------- */
const player = {
  pos: new THREE.Vector3(0, 0, 14),
  yaw: Math.PI,           // 面向北（告示板方向）
  speed: 0, walkPhase: 0,
  avatar: null, glb: null
};
{
  const { createNpcFigure: mk } = await import("./npc.js").catch(() => ({}));
  if (mk) {
    player.avatar = mk(THREE, { id: "player", name: "", role: "", color: 0x2e3a4a, accent: 0xc9cdd4, skin: 0xd9a37e, hair: 0x2a2018 });
    player.avatar.group.children = player.avatar.group.children.filter(c => !c.isSprite);
    scene.add(player.avatar.group);
  }
}
async function loadPlayerGlb() {
  try {
    const { loadTownPlayer } = await import("../floor-001/town-player.js");
    const loaded = await loadTownPlayer();
    if (!loaded) { notice("共用玩家模型不可用，保留程序化身"); return "null"; }
    if (player.avatar) scene.remove(player.avatar.group);
    player.glb = loaded;
    scene.add(loaded.group);
    return "ok";
  } catch (e) {
    notice("共用玩家模型載入失敗，保留程序化身：" + e.message);
    return "error: " + e.message;
  }
}

/* ---------- NPC：時程移動 ---------- */
const npcs = NPC_DEFS.map(def => {
  const fig = createNpcFigure(THREE, def);
  const start = LANDMARKS[def.route[0][0]];
  fig.group.position.set(start.x + 2.5, 0, start.z + 2.5);
  scene.add(fig.group);
  return {
    def, fig, pos: fig.group.position.clone(),
    routeIdx: 0, dwell: def.route[0][1] * 0.4, speed: 0, talking: false
  };
});
function updateNpcs(dt) {
  for (const npc of npcs) {
    if (npc.talking) { npc.speed = 0; npc.fig.update(dt, 0); continue; }
    if (npc.dwell > 0) {
      npc.dwell -= dt; npc.speed = 0;
    } else {
      const nextIdx = (npc.routeIdx + 1) % npc.def.route.length;
      const target = LANDMARKS[npc.def.route[nextIdx][0]];
      const tx = target.x + 2.5, tz = target.z + 2.5;
      const dx = tx - npc.pos.x, dz = tz - npc.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.6) {
        npc.routeIdx = nextIdx;
        npc.dwell = npc.def.route[nextIdx][1];
        npc.speed = 0;
      } else {
        npc.speed = 1.45;
        npc.pos.x += dx / dist * npc.speed * dt;
        npc.pos.z += dz / dist * npc.speed * dt;
        npc.fig.group.rotation.y = Math.atan2(dx, dz);
      }
    }
    npc.fig.group.position.copy(npc.pos);
    npc.fig.update(dt, npc.speed);
  }
}

/* ---------- 輸入：鍵盤 / 拖曳視角 / 觸控搖桿 ---------- */
const keys = {};
let camYaw = Math.PI, camPitch = 0.34, camDist = 9.5;
let dragging = false, lastPX = 0, lastPY = 0;
addEventListener("keydown", e => {
  keys[e.code] = true;
  if (e.code === "KeyE") interact();
  if (e.code === "Escape") closePanels();
});
addEventListener("keyup", e => { keys[e.code] = false; });
canvas.addEventListener("pointerdown", e => { dragging = true; lastPX = e.clientX; lastPY = e.clientY; });
addEventListener("pointerup", () => { dragging = false; });
addEventListener("pointermove", e => {
  if (!dragging) return;
  camYaw -= (e.clientX - lastPX) * 0.0052;
  camPitch = Math.max(0.05, Math.min(1.15, camPitch + (e.clientY - lastPY) * 0.004));
  lastPX = e.clientX; lastPY = e.clientY;
});
canvas.addEventListener("wheel", e => {
  camDist = Math.max(4.5, Math.min(17, camDist + Math.sign(e.deltaY) * 1.1));
}, { passive: true });
const joy = { x: 0, y: 0, active: false };
{
  const el = $("joystick"), knob = $("joystick-knob");
  const setKnob = (dx, dy) => { knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`; };
  el.addEventListener("pointerdown", e => { joy.active = true; el.setPointerCapture(e.pointerId); move(e); });
  el.addEventListener("pointermove", e => { if (joy.active) move(e); });
  el.addEventListener("pointerup", () => { joy.active = false; joy.x = joy.y = 0; setKnob(0, 0); });
  function move(e) {
    const r = el.getBoundingClientRect();
    let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    const len = Math.hypot(dx, dy), max = r.width / 2 - 8;
    if (len > max) { dx *= max / len; dy *= max / len; }
    joy.x = dx / max; joy.y = dy / max;
    setKnob(dx, dy);
  }
}

/* ---------- 碰撞 ---------- */
function resolveCollisions(pos) {
  for (const c of town.colliders) {
    const dx = pos.x - c.x, dz = pos.z - c.z;
    const d = Math.hypot(dx, dz), min = c.r + 0.45;
    if (d > 0.001 && d < min) {
      pos.x = c.x + dx / d * min;
      pos.z = c.z + dz / d * min;
    }
  }
  // 護欄環：出口開口外 clamp（第一期活動範圍鎮＋獸道口）
  const r = Math.hypot(pos.x, pos.z);
  const maxR = 196;
  if (r > maxR) { pos.x *= maxR / r; pos.z *= maxR / r; }
}

/* ---------- 遊戲狀態 / 主線第一幕 ---------- */
const flags = {};
let objectiveStage = 0;
function setObjective(text) { $("objective-text").textContent = text; }

/* ---------- 對話 ---------- */
let talkingNpc = null;
function openDialog(npc) {
  talkingNpc = npc; npc.talking = true;
  npc.fig.group.rotation.y = Math.atan2(player.pos.x - npc.pos.x, player.pos.z - npc.pos.z);
  $("dialog-name").textContent = npc.def.name;
  $("dialog-role").textContent = npc.def.role + "・第 34 層";
  $("dialog-line").textContent = npc.def.greet;
  renderChoices(npc);
  $("dialog-panel").classList.add("open");
}
function renderChoices(npc) {
  const wrap = $("dialog-choices");
  wrap.innerHTML = "";
  for (const topic of npc.def.topics) {
    if (topic.needFlag && !flags[topic.needFlag]) continue;
    const b = document.createElement("button");
    b.type = "button"; b.textContent = topic.label;
    b.onclick = () => {
      if (topic.quest) questLicense(npc);
      else $("dialog-line").textContent = topic.lines;
    };
    wrap.appendChild(b);
  }
  const close = document.createElement("button");
  close.type = "button"; close.className = "ghost"; close.textContent = "離開";
  close.onclick = closePanels;
  wrap.appendChild(close);
}
function questLicense(npc) {
  if (flags.flag_f034_hunting_license_issued) {
    $("dialog-line").textContent = "獵照印記在你身上，驅獸哨也發了。記住：獵照寫的是你在哪一區、用什么獵權獵的——系統在擊殺當下就寫死，秤重所改得了類別，改不了痕跡。\nC 區那個箭頭……有空去聽聽米拉怎麼說。";
    return;
  }
  $("dialog-line").textContent =
    "好。規則三條：一，獵照印記在擊殺當下由系統寫入獵區與獵權類別，走私品全塔標記，NPC 拒收；二，A 到 D 區獵權每週競標，散人 20% 配額抽籤，試獵照每日 300 Col 上下；三，E 區禁獵，自衛擊殺無經驗無掉落。\n這是驅獸哨，每人一支、不可交易。吹哨引怪有冷卻，獸群會適應哨音——省著用。\n最後選你的路：加入公會獵團、買試獵照，還是走散人聲望路線？";
  const wrap = $("dialog-choices");
  wrap.innerHTML = "";
  for (const [label, reply] of [
    ["加入公會獵團", "攻略團和守望會都在招人。記住防壟斷條款——單一公會最多兩區，誰想全包，競標所第一個不答應。"],
    ["買試獵照", "300 Col，今日 C 區指數低，試獵照限售。合法狩獵的憑證，別拿去洗白——秤重所的帳，我遲早會查。"],
    ["走散人聲望路線", "散人配額抽籤在競標所登記。聲望靠守鎮、休獵提案與合法獵獲累積，急不得。"]
  ]) {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = label;
    b.onclick = () => {
      flags.flag_f034_hunting_license_issued = true;
      objectiveStage = 1;
      setObjective("已領獵照與驅獸哨。到告示板結算一次生態，或去聽聽米拉、塞西、圖克、凜的說法（C 區帳目異常）。");
      $("dialog-line").textContent = reply + "\n\n獵照核發完成。數字不會說謊——但你替我留意，寫數字的人。";
      toast("取得：獵照（flag_f034_hunting_license_issued）＋驅獸哨");
      renderChoices(npc);
    };
    wrap.appendChild(b);
  }
}
function closePanels() {
  $("dialog-panel").classList.remove("open");
  $("board-panel").classList.remove("open");
  if (talkingNpc) { talkingNpc.talking = false; talkingNpc = null; }
}
document.querySelectorAll("[data-close]").forEach(b => b.onclick = closePanels);

/* ---------- 告示板面板（與 3D 板面、遠景色帶連動） ---------- */
const boardCards = {};
function buildBoardPanel() {
  const wrap = $("board-zones");
  for (const z of ZONE_DEFS) {
    const card = document.createElement("section");
    card.className = "zone";
    card.innerHTML =
      `<h3>${z.name}</h3><div class="meta">${z.compass}・${z.level}・${z.holder}</div>` +
      `<div><span class="popnum"></span><span class="band"></span></div>` +
      `<div class="bar"><i></i></div>` +
      (z.noHunting
        ? `<div class="note">禁獵緩衝帶：獵壓鎖定 0。指數繁盛是獸王的屏障。</div>`
        : `<label><span>獵壓（加權隻／日）</span><b class="killval"></b></label>
           <input type="range" min="0" max="400" step="5" aria-label="${z.name} 獵壓">
           <label class="restrow"><input type="checkbox">休獵（回復 ×2、獵壓歸零、不遷徙流出）</label>`);
    wrap.appendChild(card);
    const slider = card.querySelector("input[type=range]");
    const restBox = card.querySelector("input[type=checkbox]");
    boardCards[z.id] = { popnum: card.querySelector(".popnum"), band: card.querySelector(".band"),
      fill: card.querySelector(".bar i"), killval: card.querySelector(".killval"), slider, restBox };
    if (slider) slider.addEventListener("input", () => { ecology.kills[z.id] = Number(slider.value); syncEcologyUI(); });
    if (restBox) restBox.addEventListener("change", () => { ecology.rest[z.id] = restBox.checked; syncEcologyUI(); });
  }
}
function syncEcologyUI() {
  $("board-day").textContent = ecology.day;
  for (const z of ZONE_DEFS) {
    const c = boardCards[z.id], pop = ecology.pop[z.id], band = bandOf(pop);
    c.popnum.textContent = pop.toFixed(1);
    c.band.textContent = band.label;
    c.band.style.color = band.color;
    c.fill.style.width = pop + "%";
    c.fill.style.background = band.color;
    if (c.slider) {
      c.slider.value = ecology.kills[z.id];
      c.slider.disabled = ecology.rest[z.id];
      c.killval.textContent = ecology.rest[z.id] ? "休獵中" : ecology.kills[z.id] + " 加權隻";
    }
    if (c.restBox) {
      c.restBox.checked = ecology.rest[z.id];
      const eligible = pop < 40 && !ZONE_DEFS.some(o => o.id !== z.id && ecology.rest[o.id]);
      c.restBox.disabled = !ecology.rest[z.id] && !eligible;
    }
  }
  const route = bossRoute(ecology.pop, ecology.rest);
  const routeEl = $("route");
  routeEl.textContent = route.label;
  routeEl.className = route.key;
  town.drawBoard(ecology);
  town.setZoneBands(ecology);
}
function settle(days) {
  const lines = [];
  for (let i = 0; i < days; i++) {
    const prev = { ...ecology.pop };
    const result = settleDay(ecology.pop, ecology.kills, ecology.rest);
    ecology.pop = result.pop;
    ecology.day += 1;
    const notes = describeSettle(result, prev, ecology.pop);
    lines.push(`第 ${ecology.day} 天：` + ZONE_DEFS.map(z => `${z.id} ${ecology.pop[z.id].toFixed(1)}`).join("・") +
      (notes.length ? "<br>" + notes.join("<br>") : ""));
    if (result.collapsed.length) toast("⚠ 崩落警示：" + result.collapsed.join("、") + " 區跌破 20", 5200);
  }
  $("board-log").innerHTML = lines.join("<br>");
  syncEcologyUI();
}
$("settle1").onclick = () => settle(1);
$("settle7").onclick = () => settle(7);
$("board-reset").onclick = () => {
  Object.assign(ecology, createEcologyState());
  $("board-log").textContent = "告示板已擦掉重寫，回到初始指數（A62・B68・C44・D55・E71）。把 C 區獵壓拉到 300，約第 6 天崩落。";
  syncEcologyUI();
};
$("board-btn").onclick = () => { closePanels(); $("board-panel").classList.add("open"); };
buildBoardPanel();
syncEcologyUI();

/* ---------- 互動偵測 ---------- */
function nearestInteract() {
  let best = null, bestD = 4.2;
  for (const npc of npcs) {
    const d = Math.hypot(npc.pos.x - player.pos.x, npc.pos.z - player.pos.z);
    if (d < bestD) { bestD = d; best = { kind: "npc", npc, label: `與 ${npc.def.name} 對話` }; }
  }
  const bd = Math.hypot(LANDMARKS.board.x - player.pos.x, LANDMARKS.board.z - player.pos.z);
  if (bd < 5.2 && bd < bestD + 1) best = { kind: "board", label: "查看獵場告示板" };
  return best;
}
const isTouch = matchMedia("(pointer: coarse)").matches;
$("interact-btn").addEventListener("click", () => interact());
function interact() {
  if (!started) return;
  const hit = nearestInteract();
  if (!hit) return;
  closePanels();
  if (hit.kind === "npc") openDialog(hit.npc);
  else $("board-panel").classList.add("open");
}

/* ---------- 配樂 ---------- */
const audio = createTownAudio(msg => notice(msg));
$("music-btn").onclick = async () => {
  if (!audio.started) { await audio.start(); $("music-btn").textContent = "♪ 配樂：開"; return; }
  $("music-btn").textContent = audio.toggleMute() ? "♪ 配樂：關" : "♪ 配樂：開";
};

/* ---------- 畫質三檔＋FPS 動態像素比 ---------- */
const QUALITY = {
  high:   { pr: 1.5, shadow: 2048, veg: true,  pipe: true },
  medium: { pr: 1.25, shadow: 1024, veg: true, pipe: true },
  low:    { pr: 0.85, shadow: 0, veg: false, pipe: false }
};
let qualityMode = params.get("quality") || "auto";
let qualityLevel = "high";
function applyQuality(level) {
  qualityLevel = level;
  const q = QUALITY[level];
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, q.pr));
  renderer.shadowMap.enabled = q.shadow > 0;
  renderer.shadowMap.needsUpdate = true;
  scene.traverse(o => { if (o.material) o.material.needsUpdate = true; });
  town.setVegetationVisible(q.veg);
  resize();
  notice("畫質：" + { high: "精細", medium: "均衡", low: "流暢" }[level] +
    (q.pipe ? "（光影管線開）" : "（光影管線關，標準渲染）"));
}
$("quality").value = qualityMode;
$("quality").onchange = e => {
  qualityMode = e.target.value;
  if (qualityMode !== "auto") applyQuality(qualityMode);
};
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
addEventListener("resize", resize);
resize();
applyQuality(qualityMode === "auto" ? "high" : qualityMode);

/* ---------- 小地圖 ---------- */
const minimap = $("minimap").getContext("2d");
function drawMinimap() {
  const s = 264, c = s / 2, k = c / 205;
  minimap.clearRect(0, 0, s, s);
  minimap.strokeStyle = "rgba(255,255,255,.5)";
  minimap.beginPath(); minimap.arc(c, c, FENCE_R * k, 0, Math.PI * 2); minimap.stroke();
  const zonePos = { A: [-0.72, -0.69], B: [0, -1], C: [0.72, -0.69], D: [-0.72, 0.72], E: [0.28, 0.96] };
  for (const z of ZONE_DEFS) {
    const [dx, dz] = zonePos[z.id];
    minimap.fillStyle = bandOf(ecology.pop[z.id]).color;
    minimap.beginPath(); minimap.arc(c + dx * 185 * k, c + dz * 185 * k, 9, 0, Math.PI * 2); minimap.fill();
    minimap.fillStyle = "#10201a"; minimap.font = "700 13px sans-serif"; minimap.textAlign = "center";
    minimap.fillText(z.id, c + dx * 185 * k, c + dz * 185 * k + 4.5);
  }
  minimap.fillStyle = "#ffd98a";
  for (const npc of npcs) {
    minimap.beginPath(); minimap.arc(c + npc.pos.x * k, c + npc.pos.z * k, 3.4, 0, Math.PI * 2); minimap.fill();
  }
  minimap.fillStyle = "#ffffff";
  minimap.save();
  minimap.translate(c + player.pos.x * k, c + player.pos.z * k);
  minimap.rotate(Math.atan2(Math.sin(player.yaw), -Math.cos(player.yaw)) + Math.PI);
  minimap.beginPath(); minimap.moveTo(0, -8); minimap.lineTo(5.5, 6); minimap.lineTo(-5.5, 6); minimap.closePath(); minimap.fill();
  minimap.restore();
}

/* ---------- 主迴圈 ---------- */
let started = false;
let gameMinutes = 8 * 60;
let fpsFrames = 0, fpsTime = 0, fps = 0, autoCooldown = 0;
const clockEl = $("clock");
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const rawDt = (now - last) / 1000;
  const dt = Math.min(0.05, rawDt);
  last = now;
  fpsFrames++; fpsTime += rawDt;
  if (fpsTime >= 1) {
    fps = Math.round(fpsFrames / fpsTime);
    fpsFrames = 0; fpsTime = 0;
    if (qualityMode === "auto" && started && now > autoCooldown) {
      if (fps < 34 && qualityLevel === "high") { applyQuality("medium"); autoCooldown = now + 6000; }
      else if (fps < 28 && qualityLevel === "medium") { applyQuality("low"); autoCooldown = now + 6000; }
      else if (fps > 57 && qualityLevel === "low") { applyQuality("medium"); autoCooldown = now + 9000; }
      else if (fps > 57 && qualityLevel === "medium") { applyQuality("high"); autoCooldown = now + 9000; }
    }
  }
  if (started) {
    gameMinutes += dt * 1; // 1 秒 = 1 遊戲分鐘
    const hh = Math.floor(gameMinutes / 60) % 24, mm = Math.floor(gameMinutes % 60);
    clockEl.textContent = `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;

    // 移動（鏡頭相對）
    let ix = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + joy.x;
    let iz = (keys.KeyS ? 1 : 0) - (keys.KeyW ? 1 : 0) + joy.y;
    const len = Math.hypot(ix, iz);
    const panelOpen = document.querySelector(".panel.open");
    if (len > 0.12 && !panelOpen) {
      ix /= Math.max(1, len); iz /= Math.max(1, len);
      const sprint = keys.ShiftLeft || keys.ShiftRight;
      player.speed = sprint ? 7.4 : 4.1;
      const sin = Math.sin(camYaw), cos = Math.cos(camYaw);
      // 鏡頭相對：前進方向 = 鏡頭面向 (sin, cos)，右移 = (-cos, sin)；
      // 輸入 iz<0 為前進（W／搖桿上撥）、ix>0 為右移（D／搖桿右撥）
      const mx = -iz * sin - ix * cos;
      const mz = -iz * cos + ix * sin;
      player.pos.x += mx * player.speed * dt;
      player.pos.z += mz * player.speed * dt;
      const targetYaw = Math.atan2(mx, mz);
      let dy = targetYaw - player.yaw;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      player.yaw += dy * Math.min(1, dt * 12);
      player.walkPhase += dt * player.speed * 2.1;
    } else {
      player.speed = 0;
    }
    resolveCollisions(player.pos);
    // 出護欄切野外曲
    const r = Math.hypot(player.pos.x, player.pos.z);
    const zone = r > FENCE_R + 4 ? "field" : "town";
    if (audio.started && zone !== frame._zone) { frame._zone = zone; audio.play(zone); }

    const hit = panelOpen ? null : nearestInteract();
    const prompt = $("prompt");
    const ibtn = $("interact-btn");
    if (hit) {
      prompt.innerHTML = isTouch ? hit.label : `<b>E</b>　${hit.label}`;
      prompt.style.display = "block";
      ibtn.textContent = hit.kind === "npc" ? "對話" : "查看";
      ibtn.hidden = false;
    } else { prompt.style.display = "none"; ibtn.hidden = true; }
    drawMinimap();
  }
  updateNpcs(dt);
  town.update(dt);
  // 玩家化身
  const avatarGroup = player.glb ? player.glb.group : player.avatar?.group;
  if (avatarGroup) {
    avatarGroup.position.copy(player.pos);
    avatarGroup.rotation.y = player.yaw;
  }
  if (player.glb?.updatePose)
    player.glb.updatePose({ speed: player.speed, time: now / 1000, walkPhase: player.walkPhase, turnBank: 0 });
  else if (player.avatar) player.avatar.update(dt, player.speed);
  // 第三人稱鏡頭
  const cx = player.pos.x - Math.sin(camYaw) * Math.cos(camPitch) * camDist;
  const cz = player.pos.z - Math.cos(camYaw) * Math.cos(camPitch) * camDist;
  const cy = 1.7 + Math.sin(camPitch) * camDist;
  camera.position.set(cx, Math.max(1.2, cy), cz);
  camera.lookAt(player.pos.x, 1.65, player.pos.z);
  if (pipeline && QUALITY[qualityLevel].pipe) pipeline.render(scene);
  else renderer.render(scene, camera);
}
requestAnimationFrame(frame);

/* ---------- LINK START ---------- */
async function begin(playerId) {
  started = true;
  $("start-overlay").style.display = "none";
  for (const id of ["hud-topleft", "hud-topright", "objective", "toolbar", "controls-help"])
    $(id).hidden = false;
  $("player-id").textContent = (playerId || "PLAYER").toUpperCase();
  await audio.start();
  toast("歡迎來到哨站鎮。告示板在廣場東北側，哈洛通常在那附近。", 5200);
  // 首幀後延遲載入共用資產
  town.loadGlbs().then(() => { renderer.shadowMap.needsUpdate = true; });
  loadPlayerGlb().then(s => { window.__f034.playerGlb = s; });
}
$("link-start-btn").onclick = async () => {
  $("link-start-btn").disabled = true;
  try {
    const { playerId } = await launchLinkStartLogin({
      floorNumber: 34,
      floorTitle: "競獵之森與獸道哨站",
      floorSubtitle: "FLOOR 034 // HUNTING GROUNDS OF THE BEAST ROADS",
      allowCustomId: true
    });
    await begin(playerId);
  } catch (e) {
    notice("LINK START 序列失敗，直接進入：" + e.message, true);
    await begin("PLAYER");
  }
};
if (params.get("skipLogin") === "1") begin(params.get("playerId") || "TESTER");

/* 驗證用狀態出口（不影響遊玩） */
window.__f034 = {
  get started() { return started; },
  get fps() { return fps; },
  get quality() { return qualityLevel; },
  get pipeline() { return !!pipeline; },
  player, ecology, flags, npcs, audio, town,
  settle, interact, openDialog, begin, renderer, scene, camera,
  teleport(x, z, yaw) { player.pos.set(x, 0, z); if (yaw !== undefined) { player.yaw = yaw; camYaw = yaw + Math.PI; } },
  setCamera(yaw, pitch, dist) { camYaw = yaw; camPitch = pitch; camDist = dist; }
};
