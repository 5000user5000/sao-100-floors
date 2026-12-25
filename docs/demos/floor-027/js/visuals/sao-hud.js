/**
 * Floor 27 SAO HUD — aligned with Floor 74 (shared status-hud / frame) and
 * 《守燈廊》 floor-090 HUD (VISUAL_BENCHMARK_SPEC.md §5.2, §6.4).
 *
 * - Top-left: SAO HP/SP frame (守燈廊 skewed -38deg track, 45° cut corner,
 *   emerald left edge) with dynamic HP colour green/yellow/red, name + level,
 *   and the environmental sensor strip (zone badge, temperature, snowfall,
 *   visibility, lantern resonance, breath phase).
 * - Top-right: circular minimap (128 px, Floor 74 #minimap), north marker,
 *   player arrow, POIs, enemies / boss, zoom.
 * - Bottom: curved translucent skill hotbar with conic-gradient cooldown sweeps,
 *   SP cost, bilingual names, keybinds, active highlight.
 * - Bottom: 0–9 fixed camera preset bar (守燈廊 .f090-view-bar, Digit0–9).
 * - Full-floor teleport map modal with category filter chips + search, M toggle.
 *
 * Self-contained DOM/CSS injection; root has pointer-events:none, interactive
 * controls re-enable pointer events. dispose() removes everything.
 */

export const HUD_CATEGORIES = Object.freeze([
  { id: 'all', zh: '全部', en: 'All' },
  { id: 'landmark', zh: '地標', en: 'Landmarks' },
  { id: 'town', zh: '城鎮', en: 'Town' },
  { id: 'dungeon', zh: '迷宮', en: 'Dungeon' },
  { id: 'boss', zh: 'Boss', en: 'Boss' },
  { id: 'waypoint', zh: '傳送點', en: 'Waypoints' },
]);

/** Default Floor 27 points (js/core/zones.js ZONES, metre coordinates). */
export const DEFAULT_POINTS = Object.freeze([
  { id: 'plaza', zh: '隆貝爾廣場', en: 'Ronbaru Plaza', x: 0, z: 20, category: 'town', teleport: true },
  { id: 'watchtower', zh: '守望台', en: 'Vigil Watchtower', x: 34, z: 30, category: 'landmark', teleport: true },
  { id: 'thermo', zh: '測溫所', en: 'Thermometry Station', x: 50, z: -26, category: 'town', teleport: true },
  { id: 'guild', zh: '公會聯絡所', en: 'Guild Contact Office', x: 14, z: -30, category: 'town', teleport: true },
  { id: 'ravine', zh: '溪谷巡查', en: 'Valley Patrol', x: 90, z: 22, category: 'landmark', teleport: true },
  { id: 'corridor', zh: '龍眠迴廊', en: 'Dragon-Sleep Corridor', x: 130, z: 0, category: 'dungeon', teleport: true },
  { id: 'boss', zh: '守望台 Boss 房・磐瞳', en: 'Watchtower Boss Room · Pan-Tong', x: 174, z: 0, category: 'boss', teleport: false },
]);

/** 0–9 fixed camera presets (labels per spec §9.5; positions from zones.js VIEWS where available). */
export const DEFAULT_CAMERA_PRESETS = Object.freeze([
  { key: '0', id: 'snow-town-aerial', zh: '雪鎮鳥瞰', en: 'Snow Town Aerial', pos: [70, 70, 110], target: [80, 0, 0], fov: 50 },
  { key: '1', id: 'ronbaru-plaza', zh: '隆貝爾廣場', en: 'Ronbaru Plaza', pos: [-16, 18, 48], target: [1, 2, 18], fov: 48 },
  { key: '2', id: 'main-street-lamps', zh: '主街暖燈', en: 'Main Street Lamps', pos: [-7.4, 3.5, 10.4], target: [4.1, 2.1, -2.6], fov: 48 },
  { key: '3', id: 'stream-pavilion', zh: '溪聲亭', en: 'Stream Pavilion', pos: [0, 9, -50], target: [14, 3, -30], fov: 48 },
  { key: '4', id: 'arch-bridge-valley', zh: '拱橋與溪谷', en: 'Arch Bridge & Valley', pos: [72, 10, 44], target: [90, 2, 20], fov: 50 },
  { key: '5', id: 'vigil-watchtower', zh: '守望台', en: 'Vigil Watchtower', pos: [20, 12, 50], target: [34, 7, 30], fov: 48 },
  { key: '6', id: 'thermometry', zh: '測溫所', en: 'Thermometry', pos: [36, 9, -44], target: [50, 3, -26], fov: 48 },
  { key: '7', id: 'creek-night-patrol', zh: '溪岸夜巡', en: 'Creek Night Patrol', pos: [12.6, 3.5, 10.4], target: [24.1, 2.1, -2.6], fov: 48 },
  { key: '8', id: 'dragon-corridor', zh: '龍眠迴廊', en: 'Dragon Corridor', pos: [112, 7, 0], target: [134, 3, 0], fov: 52 },
  { key: '9', id: 'structure-top', zh: '結構俯視', en: 'Structure Top', pos: [80, 120, 60], target: [80, 0, 0], fov: 54 },
]);

export const DEFAULT_SKILLS = Object.freeze([
  { id: 'attack', key: 'E', zh: '水平斬', en: 'Horizontal', sp: 0, cooldown: 0.5 },
  { id: 'main', key: '1', zh: '水平四方斬', en: 'Horizontal Square', sp: 18, cooldown: 4 },
  { id: 'dash', key: '2', zh: '閃光突刺', en: 'Flash Thrust', sp: 14, cooldown: 6 },
  { id: 'guard', key: 'Q', zh: '彈反', en: 'Parry', sp: 6, cooldown: 1.2 },
  { id: 'dodge', key: 'Shift', zh: '翻滾', en: 'Roll', sp: 8, cooldown: 0.8 },
]);

const WORLD_DEFAULT = { minX: -46, maxX: 206, minZ: -66, maxZ: 66 };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const CSS = `
.f027v-hud{position:fixed;inset:0;pointer-events:none;z-index:32;font-family:"Noto Sans TC",system-ui,sans-serif;color:#ece8df;--amber:#f0a854;--emerald:#27c98f;--panel:rgba(10,17,30,.68);--border:rgba(200,212,224,.22)}
.f027v-hud *{box-sizing:border-box}
.f027v-tl{position:absolute;top:16px;left:18px;display:flex;flex-direction:column;gap:8px}
.f027v-hpframe{display:flex;align-items:center;gap:10px;padding:8px 18px 8px 12px;background:var(--panel);border:1px solid var(--border);border-left:3px solid var(--emerald);backdrop-filter:blur(10px);clip-path:polygon(0 0,calc(100% - 14px) 0,100% 14px,100% 100%,0 100%)}
.f027v-name{font-family:ui-monospace,Menlo,monospace;font-size:12px;font-weight:700;letter-spacing:.14em;color:#ece8df;white-space:nowrap}
.f027v-bars{display:flex;flex-direction:column;gap:4px}
.f027v-track{width:168px;height:9px;background:rgba(255,255,255,.14);transform:skewX(-38deg);overflow:hidden;border:1px solid rgba(255,255,255,.24);position:relative}
.f027v-track.sp{height:6px;width:140px}
.f027v-fill{height:100%;width:100%;transition:width .18s linear,background .3s}
.f027v-fill.hp{background:linear-gradient(90deg,#27c98f,#6bf2be)}
.f027v-fill.hp.warn{background:linear-gradient(90deg,#e0b23a,#f5d76e)}
.f027v-fill.hp.danger{background:linear-gradient(90deg,#d8402f,#ff7a66)}
.f027v-fill.sp{background:linear-gradient(90deg,#3f8fd8,#8fc7ff)}
.f027v-nums{font-family:ui-monospace,Menlo,monospace;font-size:10.5px;color:#c8d4e0;white-space:nowrap}
.f027v-lv{font-family:ui-monospace,Menlo,monospace;font-size:11px;color:var(--amber);letter-spacing:.08em;white-space:nowrap}
.f027v-env{display:inline-flex;align-items:center;gap:9px;align-self:flex-start;padding:6px 12px;background:rgba(10,17,30,.68);border:1px solid rgba(200,212,224,.2);backdrop-filter:blur(8px);font-size:11.5px;color:#c8d4e0}
.f027v-dot{width:8px;height:8px;border-radius:50%;background:var(--amber);box-shadow:0 0 10px var(--amber);flex:0 0 auto;animation:f027vpulse 2.4s ease-in-out infinite}
@keyframes f027vpulse{0%,100%{opacity:.55}50%{opacity:1}}
.f027v-zone{font-weight:600;color:#ece8df}
.f027v-climate{font-family:ui-monospace,Menlo,monospace;font-size:10.5px;color:#a8cce0}
.f027v-tr{position:absolute;top:14px;right:14px;display:flex;flex-direction:column;align-items:flex-end;gap:6px}
.f027v-mini{position:relative;width:128px;height:128px;border-radius:50%;overflow:hidden;border:2px solid rgba(201,178,122,.6);box-shadow:0 0 0 3px rgba(10,17,30,.55),0 4px 18px rgba(0,0,0,.45);background:rgba(12,22,36,.75)}
.f027v-mini canvas{display:block;width:128px;height:128px}
.f027v-north{position:absolute;top:2px;left:50%;transform:translateX(-50%);font:700 10px ui-monospace,monospace;color:#ffd76a;text-shadow:0 1px 2px #000}
.f027v-zoom{pointer-events:auto;display:flex;gap:4px}
.f027v-zoom button,.f027v-mapbtn{pointer-events:auto;cursor:pointer;border:1px solid var(--border);background:var(--panel);color:#ece8df;border-radius:4px;font-size:11px;padding:2px 7px}
.f027v-bottom{position:absolute;bottom:108px;left:50%;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:6px;width:min(58vw,640px);pointer-events:none}
.f027v-skills{position:absolute;right:16px;bottom:18px;display:flex;justify-content:center;align-items:flex-end;gap:8px;padding:12px 16px 10px;border-radius:50% 50% 22px 22px / 62% 62% 22px 22px;background:linear-gradient(180deg,rgba(12,20,34,.18),rgba(12,20,34,.55));border:1px solid rgba(200,212,224,.18);border-bottom:none;backdrop-filter:blur(8px);pointer-events:none}
.f027v-bossbars{position:absolute;top:12px;left:50%;transform:translateX(-50%);width:min(360px,42vw);display:none;flex-direction:column;gap:3px;pointer-events:none}
.f027v-bossbars.on{display:flex}
.f027v-bossbar{height:7px;background:rgba(20,28,38,.72);border:1px solid rgba(255,180,120,.35);border-radius:4px;overflow:hidden}
.f027v-bossbar>i{display:block;height:100%;width:100%;background:linear-gradient(90deg,#c0392b,#ff8a5a)}
.f027v-switch{position:absolute;left:50%;top:28%;transform:translateX(-50%);display:none;padding:8px 16px;border:1px solid #ffd27a;background:rgba(10,16,26,.78);color:#ffe6b0;font:700 18px "Noto Serif TC",serif;letter-spacing:.18em;text-shadow:0 0 12px rgba(255,210,122,.7)}
.f027v-switch.on{display:block}
.f027v-skill{pointer-events:auto;cursor:pointer;position:relative;width:60px;height:60px;border-radius:50%;border:1px solid rgba(201,178,122,.55);background:rgba(16,18,22,.72);color:#ece6d6;display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden;padding:0}
.f027v-skill .nm{font-size:9.5px;line-height:1.1;text-align:center;max-width:54px;overflow:hidden}
.f027v-skill .sp{font:600 9px ui-monospace,monospace;color:#8fc7ff}
.f027v-skill .key{position:absolute;top:2px;right:6px;font:700 9px ui-monospace,monospace;color:var(--amber)}
.f027v-skill .cd{position:absolute;inset:0;border-radius:50%;background:conic-gradient(rgba(0,0,0,.66) calc(var(--left,0)*1turn),rgba(0,0,0,0) 0);display:flex;align-items:center;justify-content:center;font:700 13px ui-monospace,monospace;color:#fff;opacity:0}
.f027v-skill.cooling .cd{opacity:1}
.f027v-skill.active{border-color:#8fd0ff;box-shadow:0 0 14px rgba(90,184,255,.75),inset 0 0 10px rgba(90,184,255,.35)}
.f027v-skill.poor{opacity:.55}
.f027v-cams{display:flex;flex-wrap:wrap;justify-content:center;gap:5px;padding:6px 10px;background:var(--panel);border:1px solid var(--border);backdrop-filter:blur(12px)}
.f027v-chip{pointer-events:auto;cursor:pointer;display:inline-flex;align-items:center;gap:5px;border:1px solid var(--border);background:rgba(255,255,255,.04);color:#ece8df;border-radius:4px;font-size:11px;padding:3px 8px}
.f027v-chip .k{font:700 10px ui-monospace,monospace;color:var(--amber)}
.f027v-chip.active{border-color:var(--amber);background:rgba(240,168,84,.2)}
.f027v-map{position:absolute;inset:0;display:none;align-items:center;justify-content:center;background:rgba(4,8,14,.55);pointer-events:auto}
.f027v-map.open{display:flex}
.f027v-mapcard{width:min(94vw,980px);max-height:90vh;display:grid;grid-template-columns:1fr 260px;gap:12px;padding:14px;background:rgba(12,18,30,.92);border:1px solid rgba(201,178,122,.5);border-radius:10px;box-shadow:0 20px 60px rgba(0,0,0,.6)}
.f027v-maphead{grid-column:1/-1;display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.f027v-maphead h2{margin:0;font:700 16px "Noto Serif TC",serif;letter-spacing:.12em;color:#f6f1e4;flex:1}
.f027v-filters{display:flex;gap:5px;flex-wrap:wrap}
.f027v-search{pointer-events:auto;background:rgba(255,255,255,.06);border:1px solid var(--border);color:#ece8df;border-radius:4px;padding:3px 8px;font-size:12px;width:150px}
.f027v-mapcanvas{width:100%;aspect-ratio:2/1;background:rgba(8,16,28,.8);border:1px solid var(--border);border-radius:6px;cursor:pointer}
.f027v-list{overflow:auto;max-height:60vh;display:flex;flex-direction:column;gap:4px}
.f027v-item{pointer-events:auto;cursor:pointer;text-align:left;border:1px solid var(--border);background:rgba(255,255,255,.03);color:#ece8df;border-radius:4px;padding:6px 8px;font-size:12px;display:flex;justify-content:space-between;gap:6px}
.f027v-item small{color:#a8cce0}
.f027v-item[disabled]{opacity:.5;cursor:not-allowed}
@media (max-width:900px),(pointer:coarse){.f027v-mapcard{grid-template-columns:1fr}.f027v-skill{width:44px;height:44px}.f027v-skill .nm{font-size:8px;max-width:40px}.f027v-cams{display:none}.f027v-track{width:108px}.f027v-mini{width:78px;height:78px}.f027v-mini canvas{width:78px;height:78px}.f027v-tl{top:8px;left:68px;gap:4px}.f027v-tr{top:8px;right:8px}.f027v-hpframe{padding:5px 10px 5px 8px;gap:6px}.f027v-env{font-size:10px;padding:4px 8px}.f027v-skills{left:200px;right:auto;bottom:8px;gap:5px;padding:8px 10px 8px}.f027v-bossbars{width:min(240px,46vw);top:8px}.f027v-bottom{width:min(70vw,420px);bottom:8px}}
@media (prefers-reduced-motion:reduce){.f027v-dot{animation:none}}
`;

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
const loc = (o, lang) => (lang === 'en' ? (o.en ?? o.zh) : (o.zh ?? o.en)) ?? '';

export function createSaoHud(ctx = {}) {
  if (typeof document === 'undefined') {
    const noop = () => {};
    return { update: noop, dispose: noop, setState: noop, toggleMap: noop, openMap: noop, closeMap: noop, setLang: noop, root: null };
  }
  const o = ctx.hud || {};
  let lang = ctx.lang || o.lang || 'zh-TW';
  const world = Object.assign({}, WORLD_DEFAULT, o.world || ctx.world || {});
  let points = (o.points || ctx.teleportPoints || DEFAULT_POINTS).map((q) => Object.assign({}, q));
  const presets = (o.cameraPresets || ctx.cameraPresets || DEFAULT_CAMERA_PRESETS).map((q) => Object.assign({}, q));
  let skills = (o.skills || ctx.skills || DEFAULT_SKILLS).map((q) => Object.assign({ cdLeft: 0 }, q));
  const cb = {
    onSkillTrigger: o.onSkillTrigger || ctx.onSkillTrigger || null,
    onCameraPreset: o.onCameraPreset || ctx.onCameraPreset || null,
    onTeleport: o.onTeleport || ctx.onTeleport || null,
  };
  const keyboard = o.keyboard !== false;
  const listeners = [];
  const on = (target, type, fn, opt) => { target.addEventListener(type, fn, opt); listeners.push(() => target.removeEventListener(type, fn, opt)); };

  const style = el('style');
  style.id = 'f027v-hud-style';
  style.textContent = CSS;
  document.head.appendChild(style);

  const root = el('div', 'f027v-hud');
  root.id = 'f027v-hud';
  root.dataset.floor = '27';

  /* top-left */
  const tl = el('div', 'f027v-tl');
  const frame = el('div', 'f027v-hpframe');
  const nameEl = el('span', 'f027v-name', 'KIRITO');
  const bars = el('div', 'f027v-bars');
  const hpTrack = el('div', 'f027v-track'); hpTrack.setAttribute('aria-label', 'HP');
  const hpFill = el('div', 'f027v-fill hp'); hpTrack.appendChild(hpFill);
  const spTrack = el('div', 'f027v-track sp'); spTrack.setAttribute('aria-label', 'SP');
  const spFill = el('div', 'f027v-fill sp'); spTrack.appendChild(spFill);
  bars.append(hpTrack, spTrack);
  const nums = el('span', 'f027v-nums', '');
  const lv = el('span', 'f027v-lv', 'LV.27 · F027');
  frame.append(nameEl, bars, nums, lv);
  const env = el('div', 'f027v-env');
  const dot = el('span', 'f027v-dot');
  const zoneEl = el('span', 'f027v-zone', lang === 'en' ? 'Ronbaru Snow Town' : '隆貝爾雪鎮');
  const climate = el('span', 'f027v-climate', '');
  env.append(dot, zoneEl, climate);
  tl.append(frame, env);

  /* top-right minimap */
  const tr = el('div', 'f027v-tr');
  const mini = el('div', 'f027v-mini');
  const miniCanvas = document.createElement('canvas');
  miniCanvas.width = 256; miniCanvas.height = 256;
  const north = el('span', 'f027v-north', 'N');
  mini.append(miniCanvas, north);
  const zoom = el('div', 'f027v-zoom');
  const zOut = el('button', null, '−'); zOut.type = 'button'; zOut.title = 'Zoom out';
  const zIn = el('button', null, '+'); zIn.type = 'button'; zIn.title = 'Zoom in';
  const mapBtn = el('button', 'f027v-mapbtn', 'M'); mapBtn.type = 'button';
  zoom.append(zOut, zIn, mapBtn);
  tr.append(mini, zoom);
  let miniScale = o.minimapScale ?? 1; // 1 = ~95 m radius like Floor 74; larger = zoomed in

  /* bottom */
  const bottom = el('div', 'f027v-bottom');
  const skillBar = el('div', 'f027v-skills');
  skillBar.setAttribute('role', 'toolbar');
  const camBar = el('div', 'f027v-cams');
  camBar.setAttribute('role', 'toolbar');
  bottom.append(camBar);
  const bossBars = el('div', 'f027v-bossbars');
  const bossBarFills = [];
  for (let i = 0; i < 5; i++) {
    const row = el('div', 'f027v-bossbar');
    const fill = el('i');
    row.appendChild(fill);
    bossBars.appendChild(row);
    bossBarFills.push(fill);
  }
  const switchEl = el('div', 'f027v-switch', 'Switch!');

  /* map modal */
  const map = el('div', 'f027v-map');
  map.setAttribute('role', 'dialog');
  const card = el('div', 'f027v-mapcard');
  const head = el('div', 'f027v-maphead');
  const title = el('h2');
  const filters = el('div', 'f027v-filters');
  const search = el('input', 'f027v-search'); search.type = 'search';
  const closeBtn = el('button', 'f027v-chip', '✕'); closeBtn.type = 'button';
  head.append(title, filters, search, closeBtn);
  const mapCanvas = document.createElement('canvas');
  mapCanvas.className = 'f027v-mapcanvas';
  mapCanvas.width = 1024; mapCanvas.height = 512;
  const list = el('div', 'f027v-list');
  card.append(head, mapCanvas, list);
  map.appendChild(card);

  root.append(tl, tr, bottom, skillBar, bossBars, switchEl, map);
  document.body.appendChild(root);

  let filter = 'all';
  let query = '';
  let activeCam = null;
  let activeSkill = null;
  const view = { player: { x: 0, z: 20, yaw: 0 }, enemies: [], pois: null, hp: 1, sp: 1 };

  function buildSkills() {
    skillBar.replaceChildren();
    skills.forEach((s, i) => {
      const b = el('button', 'f027v-skill'); b.type = 'button';
      b.dataset.skill = s.id;
      const arc = skills.length > 1 ? (i / (skills.length - 1) - 0.5) : 0;
      b.style.transform = 'translateY(' + (Math.abs(arc) * 14).toFixed(1) + 'px)';
      const key = el('span', 'key', s.key ?? '');
      const nm = el('span', 'nm', loc(s, lang));
      const sp = el('span', 'sp', s.sp ? 'SP ' + s.sp : '');
      const cd = el('span', 'cd');
      b.append(key, nm, sp, cd);
      on(b, 'click', () => triggerSkill(s.id));
      skillBar.appendChild(b);
    });
  }
  function triggerSkill(id) {
    const s = skills.find((q) => q.id === id);
    if (!s || s.cdLeft > 0) return false;
    activeSkill = id;
    if (cb.onSkillTrigger) cb.onSkillTrigger(s, id);
    return true;
  }
  function buildCams() {
    camBar.replaceChildren();
    for (const c of presets) {
      const b = el('button', 'f027v-chip'); b.type = 'button';
      b.dataset.camKey = c.key;
      b.title = (c.zh || '') + ' / ' + (c.en || '');
      b.append(el('span', 'k', c.key), document.createTextNode(loc(c, lang)));
      on(b, 'click', () => selectCam(c.key));
      camBar.appendChild(b);
    }
  }
  function selectCam(key) {
    const c = presets.find((q) => String(q.key) === String(key));
    if (!c) return false;
    activeCam = c.key;
    camBar.querySelectorAll('[data-cam-key]').forEach((b) => b.classList.toggle('active', b.dataset.camKey === String(c.key)));
    if (cb.onCameraPreset) cb.onCameraPreset(c, c.key);
    return true;
  }
  function buildFilters() {
    filters.replaceChildren();
    for (const f of HUD_CATEGORIES) {
      const b = el('button', 'f027v-chip' + (filter === f.id ? ' active' : ''), loc(f, lang));
      b.type = 'button'; b.dataset.filter = f.id;
      on(b, 'click', () => { filter = f.id; buildFilters(); renderList(); drawMap(); });
      filters.appendChild(b);
    }
  }
  function visiblePoints() {
    const q = query.trim().toLowerCase();
    return points.filter((pt) => (filter === 'all' || pt.category === filter || (filter === 'waypoint' && pt.teleport))
      && (!q || String(pt.zh || '').toLowerCase().includes(q) || String(pt.en || '').toLowerCase().includes(q) || String(pt.id).toLowerCase().includes(q)));
  }
  function teleport(pt) {
    if (!pt || pt.teleport === false) return false;
    if (cb.onTeleport) cb.onTeleport(pt, pt.id);
    closeMap();
    return true;
  }
  function renderList() {
    list.replaceChildren();
    for (const pt of visiblePoints()) {
      const b = el('button', 'f027v-item'); b.type = 'button';
      b.append(el('span', null, loc(pt, lang)), el('small', null, pt.teleport === false ? (lang === 'en' ? 'locked' : '不可傳送') : (lang === 'en' ? 'Teleport' : '傳送')));
      if (pt.teleport === false) b.disabled = true;
      on(b, 'click', () => teleport(pt));
      list.appendChild(b);
    }
  }
  function openMap() { map.classList.add('open'); renderList(); drawMap(); }
  function closeMap() { map.classList.remove('open'); }
  function toggleMap() { if (map.classList.contains('open')) closeMap(); else openMap(); }

  on(mapBtn, 'click', toggleMap);
  on(closeBtn, 'click', closeMap);
  on(map, 'click', (e) => { if (e.target === map) closeMap(); });
  on(search, 'input', () => { query = search.value; renderList(); drawMap(); });
  on(zIn, 'click', () => { miniScale = clamp(miniScale * 1.25, 0.4, 4); });
  on(zOut, 'click', () => { miniScale = clamp(miniScale / 1.25, 0.4, 4); });

  const project = (x, z, w, h, pad = 24) => ({
    x: pad + ((x - world.minX) / (world.maxX - world.minX)) * (w - pad * 2),
    y: pad + ((world.maxZ - z) / (world.maxZ - world.minZ)) * (h - pad * 2),
  });
  const CAT_COLOR = { landmark: '#ffd76a', town: '#9fe3c6', dungeon: '#b48cff', boss: '#ef7a64', waypoint: '#e9d9a6' };
  let mapHits = [];
  function drawMap() {
    const g = mapCanvas.getContext('2d');
    const w = mapCanvas.width, h = mapCanvas.height;
    g.clearRect(0, 0, w, h);
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#16243a'); bg.addColorStop(1, '#0c1624');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    // creek hint
    g.strokeStyle = 'rgba(120,170,210,.35)'; g.lineWidth = 10;
    g.beginPath();
    for (let x = -40; x <= 112; x += 4) { const q = project(x, Math.sin(x * 0.028) * 3.2, w, h); if (x === -40) g.moveTo(q.x, q.y); else g.lineTo(q.x, q.y); }
    g.stroke();
    g.strokeStyle = 'rgba(200,212,224,.12)'; g.lineWidth = 1;
    for (let i = 1; i < 8; i++) { g.beginPath(); g.moveTo((w * i) / 8, 0); g.lineTo((w * i) / 8, h); g.stroke(); }
    mapHits = [];
    for (const pt of visiblePoints()) {
      const q = project(pt.x, pt.z, w, h);
      const col = CAT_COLOR[pt.category] || '#e9d9a6';
      g.save(); g.translate(q.x, q.y); g.rotate(Math.PI / 4);
      g.fillStyle = pt.teleport === false ? 'rgba(239,122,100,.9)' : col;
      g.fillRect(-8, -8, 16, 16);
      g.strokeStyle = '#0c1624'; g.lineWidth = 2; g.strokeRect(-8, -8, 16, 16);
      g.restore();
      g.font = '600 18px "Noto Sans TC", sans-serif'; g.textAlign = 'center';
      g.fillStyle = '#ece8df'; g.fillText(loc(pt, lang), q.x, q.y - 16);
      mapHits.push({ pt, x: q.x, y: q.y });
    }
    const pp = project(view.player.x, view.player.z, w, h);
    g.save(); g.translate(pp.x, pp.y); g.rotate(view.player.yaw || 0);
    g.fillStyle = '#8fd0ff'; g.beginPath(); g.moveTo(0, -11); g.lineTo(8, 8); g.lineTo(0, 4); g.lineTo(-8, 8); g.closePath(); g.fill();
    g.restore();
  }
  on(mapCanvas, 'click', (e) => {
    const r = mapCanvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * mapCanvas.width;
    const y = ((e.clientY - r.top) / r.height) * mapCanvas.height;
    let best = null, bd = 22;
    for (const hpt of mapHits) { const d = Math.hypot(hpt.x - x, hpt.y - y); if (d < bd) { bd = d; best = hpt.pt; } }
    if (best) teleport(best);
  });

  function drawMini() {
    const g = miniCanvas.getContext('2d');
    const S = miniCanvas.width, R = S / 2;
    g.clearRect(0, 0, S, S);
    g.save();
    g.beginPath(); g.arc(R, R, R - 2, 0, Math.PI * 2); g.clip();
    g.fillStyle = 'rgba(14,26,40,.9)'; g.fillRect(0, 0, S, S);
    const pxPerM = (R / 95) * miniScale * (95 / 60);
    const px = view.player.x, pz = view.player.z;
    const toMini = (x, z) => ({ x: R + (x - px) * pxPerM, y: R - (z - pz) * pxPerM });
    // world bounds tint
    g.strokeStyle = 'rgba(120,170,210,.35)'; g.lineWidth = 6;
    g.beginPath();
    for (let x = -40; x <= 112; x += 4) { const q = toMini(x, Math.sin(x * 0.028) * 3.2); if (x === -40) g.moveTo(q.x, q.y); else g.lineTo(q.x, q.y); }
    g.stroke();
    const pois = view.pois || points;
    for (const pt of pois) {
      const q = toMini(pt.x, pt.z);
      g.fillStyle = CAT_COLOR[pt.category] || '#e9d9a6';
      g.save(); g.translate(q.x, q.y); g.rotate(Math.PI / 4); g.fillRect(-4, -4, 8, 8); g.restore();
    }
    for (const e of view.enemies || []) {
      if (e.alive === false) continue;
      const q = toMini(e.x, e.z);
      g.fillStyle = e.boss ? '#ff4a3a' : '#ef7a64';
      g.beginPath(); g.arc(q.x, q.y, e.boss ? 7 : 4, 0, Math.PI * 2); g.fill();
    }
    g.restore();
    // player arrow
    g.save(); g.translate(R, R); g.rotate(view.player.yaw || 0);
    g.fillStyle = '#8fd0ff'; g.strokeStyle = '#0c1624'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, -12); g.lineTo(8, 9); g.lineTo(0, 4); g.lineTo(-8, 9); g.closePath(); g.fill(); g.stroke();
    g.restore();
    // north marker rotates with nothing (north-up minimap)
  }

  if (keyboard) {
    on(window, 'keydown', (e) => {
      const tgt = e.target;
      if (tgt && (tgt.tagName === 'INPUT' || tgt.tagName === 'TEXTAREA' || tgt.isContentEditable)) return;
      if (e.code === 'KeyM' && !e.repeat) { toggleMap(); return; }
      if (e.code === 'Escape' && map.classList.contains('open')) { closeMap(); return; }
      const m = /^Digit([0-9])$/.exec(e.code || '');
      if (m && o.cameraKeys !== false) selectCam(m[1]);
    });
  }

  function relabel() {
    title.textContent = lang === 'en' ? 'Floor 027 Map · Teleport' : '第 27 層地圖・傳送';
    search.placeholder = lang === 'en' ? 'Search…' : '搜尋…';
    mapBtn.title = lang === 'en' ? 'Map (M)' : '地圖 (M)';
    buildSkills(); buildCams(); buildFilters();
    if (activeCam != null) camBar.querySelectorAll('[data-cam-key]').forEach((b) => b.classList.toggle('active', b.dataset.camKey === String(activeCam)));
  }
  relabel();

  function readPair(v, dfltNow, dfltMax) {
    if (v == null) return { now: dfltNow, max: dfltMax };
    if (typeof v === 'number') return { now: v, max: dfltMax };
    return { now: v.now ?? v.current ?? dfltNow, max: v.max ?? dfltMax };
  }

  function setState(state = {}) {
    const pl = state.player || {};
    const hp = readPair(state.hp ?? pl.hp, 7630, 7630);
    const sp = readPair(state.sp ?? pl.sp, 100, 100);
    const hpR = clamp(hp.max ? hp.now / hp.max : 0, 0, 1);
    const spR = clamp(sp.max ? sp.now / sp.max : 0, 0, 1);
    hpFill.style.width = (hpR * 100).toFixed(1) + '%';
    spFill.style.width = (spR * 100).toFixed(1) + '%';
    hpFill.classList.toggle('warn', hpR <= 0.5 && hpR > 0.25);
    hpFill.classList.toggle('danger', hpR <= 0.25);
    nums.textContent = Math.round(hp.now) + ' / ' + Math.round(hp.max);
    if (state.name || pl.name) nameEl.textContent = String(state.name || pl.name).toUpperCase();
    const level = state.level ?? pl.level;
    if (level != null) lv.textContent = 'LV.' + level + ' · F027';

    const envS = state.env || {};
    const zone = state.zone ?? envS.zone;
    if (zone) zoneEl.textContent = typeof zone === 'string' ? zone : loc(zone.name ? zone : { zh: zone.zh, en: zone.en }, lang);
    const parts = [];
    const temp = envS.temperature ?? envS.temp ?? state.temperature;
    if (temp != null) parts.push((temp > 0 ? '+' : '') + Number(temp).toFixed(1) + '°C');
    const snow = envS.snowfall ?? state.snowfall;
    if (snow != null) parts.push((lang === 'en' ? 'Snow ' : '降雪 ') + (typeof snow === 'number' ? Math.round(snow * (snow <= 1 ? 100 : 1)) + '%' : snow));
    const vis = envS.visibility ?? state.visibility;
    if (vis != null) parts.push((lang === 'en' ? 'Vis ' : '能見度 ') + (typeof vis === 'number' ? Math.round(vis) + ' m' : vis));
    const res = envS.lanternResonance ?? state.lanternResonance;
    if (res != null) parts.push((lang === 'en' ? 'Lantern ' : '燈火共鳴 ') + (typeof res === 'number' ? Math.round(res * (res <= 1 ? 100 : 1)) + '%' : res));
    const breath = envS.breath ?? state.breath;
    if (breath) parts.push(typeof breath === 'string' ? breath : loc(breath, lang));
    if (!parts.length) parts.push(lang === 'en' ? 'Snow night · −3.5°C' : '雪夜 · −3.5°C');
    climate.textContent = parts.join(' · ');

    const pos = pl.position || pl.pos || pl;
    if (pos && typeof pos.x === 'number') { view.player.x = pos.x; view.player.z = pos.z || 0; }
    const yaw = state.playerYaw ?? pl.yaw ?? pl.facing;
    if (typeof yaw === 'number') view.player.yaw = yaw;
    if (Array.isArray(state.enemies)) view.enemies = state.enemies;
    if (state.boss && typeof state.boss.x === 'number') view.enemies = [...(view.enemies || []).filter((e) => !e.boss), Object.assign({ boss: true }, state.boss)];
    const bossHud = state.bossHud || (state.boss && state.boss.hp != null ? state.boss : null);
    if (bossHud && Number.isFinite(bossHud.hp) && Number.isFinite(bossHud.maxHp || bossHud.hpMax)) {
      const maxHp = bossHud.maxHp ?? bossHud.hpMax;
      const ratio = clamp(bossHud.hp / Math.max(1, maxHp), 0, 1);
      bossBars.classList.add('on');
      for (let i = 0; i < 5; i++) {
        const seg = clamp(ratio * 5 - i, 0, 1);
        bossBarFills[i].style.width = (seg * 100).toFixed(1) + '%';
      }
    } else bossBars.classList.remove('on');
    const sw = state.switchPrompt;
    switchEl.classList.toggle('on', !!(sw && (sw.open || sw === true)));
    if (Array.isArray(state.pois)) view.pois = state.pois;
    if (Array.isArray(state.teleportPoints)) { points = state.teleportPoints.map((q) => Object.assign({}, q)); }
    if (state.minimapScale) miniScale = state.minimapScale;

    if (Array.isArray(state.skills)) {
      let changed = state.skills.length !== skills.length;
      state.skills.forEach((s, i) => { if (!skills[i] || skills[i].id !== s.id) changed = true; });
      if (changed) { skills = state.skills.map((s) => Object.assign({ cdLeft: 0 }, s)); buildSkills(); }
      else state.skills.forEach((s, i) => Object.assign(skills[i], s));
    }
    if (state.activeSkill !== undefined) activeSkill = state.activeSkill;
    if (state.activeCamera !== undefined) {
      activeCam = state.activeCamera;
      camBar.querySelectorAll('[data-cam-key]').forEach((b) => b.classList.toggle('active', b.dataset.camKey === String(activeCam)));
    }
    const spNow = sp.now;
    skillBar.querySelectorAll('.f027v-skill').forEach((b) => {
      const s = skills.find((q) => q.id === b.dataset.skill);
      if (!s) return;
      const left = s.cooldown ? clamp((s.cdLeft || 0) / s.cooldown, 0, 1) : 0;
      b.style.setProperty('--left', left.toFixed(3));
      b.classList.toggle('cooling', left > 0);
      b.querySelector('.cd').textContent = left > 0 ? (s.cdLeft >= 1 ? Math.ceil(s.cdLeft) : Math.round(left * 100) + '%') : '';
      b.classList.toggle('active', activeSkill === s.id || !!s.active);
      b.classList.toggle('poor', !!s.sp && spNow < s.sp);
    });
    drawMini();
    if (map.classList.contains('open')) drawMap();
  }

  function update(dt, state) {
    for (const s of skills) if (s.cdLeft > 0 && !s.externalCd) s.cdLeft = Math.max(0, s.cdLeft - (dt || 0));
    if (state) setState(state);
    else { drawMini(); }
  }

  function dispose() {
    for (const off of listeners) off();
    listeners.length = 0;
    root.remove();
    style.remove();
  }

  setState(ctx.initialState || {});

  return {
    root, update, setState, dispose, toggleMap, openMap, closeMap,
    selectCamera: selectCam, triggerSkill,
    setSkillCooldown(id, seconds) { const s = skills.find((q) => q.id === id); if (s) { s.cdLeft = seconds; s.externalCd = false; } },
    setLang(l) { lang = l || 'zh-TW'; relabel(); },
    get mapOpen() { return map.classList.contains('open'); },
    callbacks: cb,
  };
}
