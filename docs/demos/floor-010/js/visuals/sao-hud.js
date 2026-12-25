/**
 * Floor 10 visuals — SAO HUD aligned with Floor 74 world/ + Floor 90 view bar.
 *
 *  - 左上 HP/SP: green -> yellow -> red thresholds, trailing damage bar, SP bar, name / level
 *  - 右上圓形小地圖: canvas, player heading arrow, N indicator, colour-coded markers
 *  - 底部弧形半透明技能快捷列: 1/2/3 key badges, conic-gradient cooldown sweep + percentage
 *  - 底部 0–9 固定機位快捷列: active highlight, click + Digit0–9 keys
 *  - 全層傳送地圖: M key / button, NPC / 任務 / 怪物 filters, click-to-teleport callback
 *
 * Scoped CSS (prefix .f10v-) injected once, removed by dispose(). No external assets.
 */

export const VISUALS_HUD_VERSION = '1.0.0';

const STYLE_ID = 'f10v-hud-style';
const ROOT_ID = 'f10v-hud';

export const MARKER_COLORS = Object.freeze({
  npc: '#9fe3c6',
  quest: '#ffd76a',
  monster: '#ef7a64',
  teleport: '#e9d9a6',
  service: '#e9d9a6',
});

/** Floor 10 world extent used by the existing minimap: x[-44,44], z[48,-90], north = -z. */
export const FLOOR10_BOUNDS = Object.freeze({ minX: -44, maxX: 44, minZ: -90, maxZ: 48 });

export const DEFAULT_CAMERA_PRESETS = Object.freeze([
  { key: '0', id: 'bamboo-bird', label: ['竹林鳥瞰', 'Bamboo Aerial'] },
  { key: '1', id: 'taketori-town', label: ['竹取町', 'Taketori Town'] },
  { key: '2', id: 'torii-approach', label: ['鳥居參道', 'Torii Approach'] },
  { key: '3', id: 'lantern-street', label: ['石燈籠街', 'Lantern Street'] },
  { key: '4', id: 'machiya-window', label: ['町屋暖窗', 'Machiya Windows'] },
  { key: '5', id: 'dojo', label: ['道場', 'Dojo'] },
  { key: '6', id: 'teahouse', label: ['茶屋', 'Teahouse'] },
  { key: '7', id: 'bamboo-labyrinth', label: ['竹海迷宮', 'Bamboo Maze'] },
  { key: '8', id: 'boss-arena', label: ['演武場', 'Boss Arena'] },
  { key: '9', id: 'structure-top', label: ['結構俯視', 'Structure Top'] },
]);

export const DEFAULT_SKILLS = Object.freeze([
  { id: 'skill', key: '1', name: ['劍技', 'Sword Skill'], icon: '⚔' },
  { id: 'burst', key: '2', name: ['爆發', 'Burst'], icon: '✦' },
  { id: 'feint', key: '3', name: ['佯攻', 'Feint'], icon: '◈' },
]);

const CSS = `
.f10v-root{position:fixed;inset:0;pointer-events:none;z-index:32;font-family:"Noto Sans TC","PingFang TC",system-ui,sans-serif;color:#ece6d6;--f10v-line:rgba(201,178,122,.55);--f10v-accent:#e3c987;--f10v-panel:rgba(14,17,22,.72)}
.f10v-root *{box-sizing:border-box}
.f10v-status{position:absolute;left:14px;top:12px;min-width:290px;padding:8px 14px 10px 12px;background:linear-gradient(90deg,rgba(12,15,20,.78),rgba(12,15,20,.35) 85%,rgba(12,15,20,0));border-left:3px solid var(--f10v-accent);clip-path:polygon(0 0,100% 0,96% 100%,0 100%)}
.f10v-status .row{display:flex;align-items:baseline;gap:8px;margin-bottom:4px}
.f10v-status .name{font-weight:700;font-size:15px;letter-spacing:.08em;color:#f6f1e4;text-shadow:0 1px 2px #000}
.f10v-status .lv{font-size:11px;color:var(--f10v-accent);letter-spacing:.1em}
.f10v-bar{position:relative;height:12px;background:rgba(0,0,0,.55);border:1px solid rgba(255,255,255,.22);transform:skewX(-18deg);overflow:hidden;margin:3px 0}
.f10v-bar.sp{height:7px;width:78%}
.f10v-bar i,.f10v-bar b{position:absolute;left:0;top:0;bottom:0;display:block;transition:width .18s linear}
.f10v-bar b{background:rgba(255,90,70,.75);transition:width .9s cubic-bezier(.2,.8,.2,1) .25s}
.f10v-bar i{background:linear-gradient(180deg,#b6f2a8,#5fcf6e 55%,#3aa652)}
.f10v-bar.mid i{background:linear-gradient(180deg,#fff1a0,#f0c83c 55%,#c99a1e)}
.f10v-bar.low i{background:linear-gradient(180deg,#ffb0a0,#ef5a48 55%,#b52a22);animation:f10v-pulse .7s infinite alternate}
.f10v-bar.sp i{background:linear-gradient(180deg,#bfe6ff,#5ab8ff 60%,#2f7fd0);transition:width .12s linear}
.f10v-nums{font-size:11px;letter-spacing:.06em;color:#d8d2c2;text-shadow:0 1px 2px #000}
@keyframes f10v-pulse{from{filter:brightness(1)}to{filter:brightness(1.35)}}
.f10v-minimap{position:absolute;right:14px;top:14px;width:136px;height:136px;border-radius:50%;pointer-events:auto;cursor:pointer;background:radial-gradient(circle at 50% 45%,rgba(30,40,48,.85),rgba(8,10,14,.9));border:2px solid var(--f10v-line);box-shadow:0 0 0 3px rgba(0,0,0,.35),0 4px 18px rgba(0,0,0,.45),inset 0 0 18px rgba(120,200,255,.12)}
.f10v-minimap canvas{width:100%;height:100%;border-radius:50%;display:block}
.f10v-minimap .tag{position:absolute;left:50%;bottom:-16px;transform:translateX(-50%);font-size:10px;letter-spacing:.14em;color:var(--f10v-accent);text-shadow:0 1px 2px #000;white-space:nowrap}
.f10v-skills{position:absolute;right:16px;bottom:86px;left:auto;transform:none;width:228px;height:196px;pointer-events:none}
.f10v-skill{position:absolute;width:74px;height:74px;border-radius:50%;pointer-events:auto;cursor:pointer;border:2px solid var(--f10v-line);background:radial-gradient(circle at 50% 35%,rgba(60,72,88,.55),rgba(12,15,20,.62));backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);display:flex;flex-direction:column;align-items:center;justify-content:center;color:#f6f1e4;box-shadow:0 4px 14px rgba(0,0,0,.4),inset 0 0 12px rgba(90,184,255,.12);padding:0;transition:transform .12s,border-color .12s}
.f10v-skill:hover{border-color:#bfe6ff;transform:translateY(-2px)}
.f10v-skill .ico{font-size:22px;line-height:1;color:#bfe6ff;text-shadow:0 0 8px rgba(90,184,255,.8)}
.f10v-skill .nm{font-size:10px;margin-top:2px;letter-spacing:.06em;max-width:64px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.f10v-skill .key{position:absolute;right:-4px;top:-6px;min-width:18px;height:18px;padding:0 4px;border-radius:9px;background:rgba(16,18,22,.9);border:1px solid var(--f10v-accent);font-size:11px;line-height:16px;color:var(--f10v-accent);text-align:center}
.f10v-skill .cd{position:absolute;inset:-2px;border-radius:50%;background:conic-gradient(rgba(0,0,0,.68) calc(var(--left,0)*1turn),rgba(0,0,0,0) 0);pointer-events:none;opacity:0;transition:opacity .1s}
.f10v-skill.cooling .cd{opacity:1}
.f10v-skill .pct{position:absolute;inset:0;display:none;align-items:center;justify-content:center;font-weight:800;font-size:16px;color:#fff;text-shadow:0 1px 3px #000;pointer-events:none}
.f10v-skill.cooling .pct{display:flex}
.f10v-skill.cooling .ico,.f10v-skill.cooling .nm{opacity:.35}
.f10v-skill.s0{right:8px;left:auto;bottom:0}
.f10v-skill.s1{right:82px;left:auto;bottom:46px;width:80px;height:80px}
.f10v-skill.s2{right:8px;left:auto;bottom:104px}
.f10v-views{position:absolute;left:50%;bottom:10px;transform:translateX(-50%);display:flex;flex-wrap:nowrap;white-space:nowrap;justify-content:center;gap:4px;max-width:min(96vw,1140px);padding:5px 8px;border-radius:10px;background:rgba(12,15,20,.55);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border:1px solid rgba(201,178,122,.35);pointer-events:auto}
.f10v-chip{display:flex;align-items:center;gap:4px;padding:3px 6px;border-radius:7px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.04);color:#d8d2c2;font-size:11px;cursor:pointer;line-height:1.3}
.f10v-chip .k{font-weight:800;color:var(--f10v-accent)}
.f10v-chip.active{border-color:rgba(240,168,84,.9);background:rgba(240,168,84,.2);color:#fff6e0;box-shadow:0 0 10px rgba(240,168,84,.35)}
.f10v-mapbtn{position:absolute;right:160px;top:18px;pointer-events:auto;padding:4px 10px;border-radius:8px;border:1px solid var(--f10v-line);background:var(--f10v-panel);color:#f6f1e4;font-size:12px;cursor:pointer}
.f10v-map{position:absolute;inset:0;display:none;align-items:center;justify-content:center;background:rgba(4,6,10,.55);pointer-events:auto}
.f10v-map.open{display:flex}
.f10v-map .panel{display:flex;gap:14px;padding:14px 16px;border-radius:12px;background:rgba(14,17,22,.9);border:1px solid var(--f10v-line);box-shadow:0 10px 40px rgba(0,0,0,.6);max-width:96vw;max-height:94vh}
.f10v-map header{display:flex;justify-content:space-between;align-items:center;grid-column:1/-1}
.f10v-map .wrap{display:flex;flex-direction:column;gap:8px}
.f10v-map h2{margin:0;font-size:16px;letter-spacing:.12em;color:#f6f1e4;font-weight:700}
.f10v-map h2 small{margin-left:8px;font-size:10px;color:var(--f10v-accent);letter-spacing:.2em}
.f10v-map .x{background:none;border:1px solid rgba(255,255,255,.2);color:#eee;border-radius:6px;cursor:pointer;padding:2px 8px}
.f10v-map canvas{width:min(62vh,560px);height:min(62vh,560px);background:#0d1418;border:1px solid rgba(255,255,255,.12);border-radius:6px;cursor:crosshair}
.f10v-side{width:190px;display:flex;flex-direction:column;gap:8px;font-size:12px}
.f10v-side h3{margin:6px 0 2px;font-size:12px;color:var(--f10v-accent);letter-spacing:.1em}
.f10v-filter{display:flex;align-items:center;gap:6px;cursor:pointer;padding:3px 6px;border-radius:6px;background:rgba(255,255,255,.04)}
.f10v-filter .dot{width:10px;height:10px;border-radius:50%;display:inline-block;border:1px solid #fff}
.f10v-list{list-style:none;margin:0;padding:0;overflow:auto;max-height:40vh}
.f10v-list button{width:100%;text-align:left;margin:2px 0;padding:4px 8px;border-radius:6px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.04);color:#ece6d6;cursor:pointer;font-size:12px}
.f10v-list button:hover{border-color:var(--f10v-accent)}
.f10v-hint{font-size:10px;color:#a9a394;line-height:1.4}
@media (max-width:900px),(pointer:coarse){
 .f10v-status{min-width:188px;transform:scale(.78);transform-origin:left top;left:8px;top:8px}
 .f10v-minimap{width:78px;height:78px;top:8px;right:8px}
 .f10v-mapbtn{right:92px;top:10px;padding:3px 8px;font-size:11px}
 .f10v-skills{right:6px;bottom:168px;width:156px;height:140px;transform:scale(.72);transform-origin:bottom right}
 .f10v-skill .nm{display:none}
 .f10v-views{bottom:4px;gap:2px;padding:3px 4px;max-width:min(58vw,520px)}
 .f10v-chip{padding:2px 5px;font-size:10px}
 .f10v-chip .lbl{display:none}
 .f10v-map .panel{flex-direction:column}
 .f10v-side{width:auto;flex-direction:row;flex-wrap:wrap}
}
`;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
function label(l, en) { if (l == null) return ''; if (Array.isArray(l)) return en ? (l[1] ?? l[0]) : l[0]; if (typeof l === 'object') return en ? (l.en ?? l.zh ?? '') : (l.zh ?? l.en ?? ''); return String(l); }
function pos(o) { if (!o) return null; const x = o.x ?? o.px ?? o.position?.x; const z = o.z ?? o.pz ?? o.position?.z; return Number.isFinite(x) && Number.isFinite(z) ? { x, z } : null; }

export function createSaoHud(ctx = {}, opts = {}) {
  const doc = ctx?.document || (typeof document !== 'undefined' ? document : null);
  const noopApi = { ok: false, reason: 'document missing', update() {}, dispose() {}, setVisible() {}, toggleMap() {}, setLocale() {} };
  if (!doc?.body) return noopApi;
  const o = { ...(ctx?.visualsOptions?.hud || {}), ...opts };
  let en = (o.locale || ctx?.locale || 'zh-TW') === 'en';
  const bounds = { ...FLOOR10_BOUNDS, ...(o.bounds || {}) };
  const callbacks = {
    onSkill: o.onSkill || ctx?.onSkill || null,
    onCameraPreset: o.onCameraPreset || ctx?.onCameraPreset || null,
    onTeleport: o.onTeleport || ctx?.onTeleport || null,
    onMapToggle: o.onMapToggle || null,
  };
  const listeners = [];
  const on = (target, type, fn, opt) => { target.addEventListener(type, fn, opt); listeners.push(() => target.removeEventListener(type, fn, opt)); };
  const emit = (type, payload) => {
    try { ctx?.onVisualsEvent?.(type, payload); } catch (err) { console.error('[f10 visuals] onVisualsEvent failed', err); }
    try { doc.dispatchEvent(new CustomEvent('floor10visuals:' + type, { detail: payload })); } catch (err) { console.error('[f10 visuals] event dispatch failed', err); }
  };

  // CSS once
  let style = doc.getElementById(STYLE_ID);
  let ownsStyle = false;
  if (!style) {
    style = doc.createElement('style');
    style.id = STYLE_ID;
    style.textContent = CSS;
    doc.head.appendChild(style);
    ownsStyle = true;
  }
  doc.getElementById(ROOT_ID)?.remove();

  const root = doc.createElement('div');
  root.id = ROOT_ID;
  root.className = 'f10v-root';
  root.setAttribute('aria-live', 'off');

  // ---- status
  const status = doc.createElement('div');
  status.className = 'f10v-status';
  status.innerHTML = '<div class="row"><span class="name"></span><span class="lv"></span></div>'
    + '<div class="f10v-bar hp"><b></b><i></i></div><div class="f10v-bar sp"><i></i></div><div class="f10v-nums"></div>';
  const elName = status.querySelector('.name'), elLv = status.querySelector('.lv');
  const hpBar = status.querySelector('.f10v-bar.hp'), hpFill = hpBar.querySelector('i'), hpTrail = hpBar.querySelector('b');
  const spFill = status.querySelector('.f10v-bar.sp i'), elNums = status.querySelector('.f10v-nums');
  root.appendChild(status);

  // ---- minimap
  const mini = doc.createElement('div');
  mini.className = 'f10v-minimap';
  mini.title = 'M';
  const miniCv = doc.createElement('canvas');
  miniCv.width = 272; miniCv.height = 272;
  const miniTag = doc.createElement('div');
  miniTag.className = 'tag';
  mini.append(miniCv, miniTag);
  root.appendChild(mini);
  const mapBtn = doc.createElement('button');
  mapBtn.type = 'button';
  mapBtn.className = 'f10v-mapbtn';
  root.appendChild(mapBtn);

  // ---- skills
  const skillsWrap = doc.createElement('div');
  skillsWrap.className = 'f10v-skills';
  root.appendChild(skillsWrap);
  let skills = (o.skills || DEFAULT_SKILLS).slice(0, 3);
  let skillEls = [];
  function buildSkills() {
    skillsWrap.innerHTML = '';
    skillEls = skills.map((s, i) => {
      const b = doc.createElement('button');
      b.type = 'button';
      b.className = 'f10v-skill s' + i;
      b.dataset.skillId = s.id;
      b.innerHTML = '<span class="cd"></span><span class="ico"></span><span class="nm"></span><span class="key"></span><span class="pct"></span>';
      b.querySelector('.ico').textContent = s.icon || '⚔';
      b.querySelector('.key').textContent = s.key ?? String(i + 1);
      on(b, 'click', (e) => { e.stopPropagation(); fireSkill(s, i); });
      skillsWrap.appendChild(b);
      return b;
    });
    paintSkillLabels();
  }
  function paintSkillLabels() {
    skillEls.forEach((b, i) => { b.querySelector('.nm').textContent = label(skills[i].name ?? skills[i].label, en); });
  }
  function fireSkill(s, i) {
    try { callbacks.onSkill?.(s.id, i, s); } catch (e) { console.warn('[f10 visuals] onSkill', e); }
    emit('skill', { id: s.id, index: i });
  }

  // ---- camera presets
  const views = doc.createElement('div');
  views.className = 'f10v-views';
  root.appendChild(views);
  let presets = (o.cameraPresets || ctx?.cameraPresets || DEFAULT_CAMERA_PRESETS).slice(0, 10);
  let activeView = null;
  function buildViews() {
    views.innerHTML = '';
    presets.forEach((p) => {
      const b = doc.createElement('button');
      b.type = 'button';
      b.className = 'f10v-chip' + (String(p.key) === String(activeView) ? ' active' : '');
      b.dataset.camKey = String(p.key);
      b.innerHTML = '<span class="k"></span><span class="lbl"></span>';
      b.querySelector('.k').textContent = String(p.key);
      b.querySelector('.lbl').textContent = label(p.label ?? p.titleZh ?? p.id, en);
      b.title = label(p.titleZh ?? p.label ?? p.id, en);
      on(b, 'click', (e) => { e.stopPropagation(); selectView(String(p.key)); });
      views.appendChild(b);
    });
  }
  function selectView(key) {
    const p = presets.find((v) => String(v.key) === String(key));
    if (!p) return false;
    activeView = String(key);
    views.querySelectorAll('[data-cam-key]').forEach((b) => b.classList.toggle('active', b.dataset.camKey === activeView));
    try { callbacks.onCameraPreset?.(p, activeView); } catch (e) { console.warn('[f10 visuals] onCameraPreset', e); }
    emit('cameraPreset', { key: activeView, preset: p });
    return true;
  }

  // ---- full-floor map
  const map = doc.createElement('div');
  map.className = 'f10v-map';
  map.innerHTML = '<div class="panel"><div class="wrap"><header><h2><span class="t"></span><small>FLOOR 010</small></h2><button type="button" class="x">✕</button></header><canvas width="640" height="640"></canvas></div>'
    + '<div class="f10v-side"><h3 class="fh"></h3><div class="filters"></div><h3 class="th"></h3><ul class="f10v-list"></ul><div class="f10v-hint"></div></div></div>';
  root.appendChild(map);
  const mapCv = map.querySelector('canvas');
  const filtersEl = map.querySelector('.filters');
  const listEl = map.querySelector('.f10v-list');
  const filters = { npc: true, quest: true, monster: true };
  const filterDefs = [['npc', ['NPC', 'NPC']], ['quest', ['任務', 'Quest']], ['monster', ['怪物', 'Monster']]];
  const filterInputs = {};
  for (const [k, lab] of filterDefs) {
    const l = doc.createElement('label');
    l.className = 'f10v-filter';
    l.innerHTML = '<input type="checkbox" checked><span class="dot"></span><span class="tx"></span>';
    l.querySelector('.dot').style.background = MARKER_COLORS[k];
    const inp = l.querySelector('input');
    filterInputs[k] = { inp, tx: l.querySelector('.tx'), lab };
    on(inp, 'change', () => { filters[k] = inp.checked; drawMap(); emit('mapFilter', { kind: k, shown: inp.checked }); });
    filtersEl.appendChild(l);
  }

  let data = { npcs: [], quests: [], monsters: [], teleports: [] };
  let player = { x: 0, z: 44, yaw: Math.PI };
  let mapOpen = false;
  let hits = [];

  function normalizeMarkers(state) {
    const m = state?.map || {};
    const pick = (a, b) => (Array.isArray(a) ? a : Array.isArray(b) ? b : null);
    const npcs = pick(state?.npcs, m.npcs);
    const quests = pick(state?.quests, m.quests) || pick(state?.questMarkers, null);
    const monsters = pick(state?.monsters, m.monsters) || pick(state?.enemies, null);
    const teleports = pick(state?.teleports, m.teleports) || pick(state?.teleportPoints, null);
    if (npcs) data.npcs = npcs;
    if (quests) data.quests = quests;
    if (monsters) data.monsters = monsters;
    if (teleports) data.teleports = teleports;
  }

  function project(b, W, H, pad, x, z) {
    const sx = (W - pad * 2) / (b.maxX - b.minX), sz = (H - pad * 2) / (b.maxZ - b.minZ);
    const s = Math.min(sx, sz);
    const cx = W / 2 - ((b.minX + b.maxX) / 2) * s;
    const cy = H / 2 + ((b.minZ + b.maxZ) / 2) * s;
    return [cx + x * s, cy - z * s, s];
  }

  function drawZones(g, W, H, pad) {
    const bands = [
      [48, 26, 'rgba(70,110,70,.55)', ['竹取町', 'Town']],
      [26, 14, 'rgba(80,100,70,.45)', ['近郊', 'Outskirts']],
      [14, -12, 'rgba(140,70,55,.45)', ['參道', 'Approach']],
      [-12, -56, 'rgba(40,90,60,.55)', ['竹海迷宮', 'Labyrinth']],
      [-56, -90, 'rgba(70,70,110,.5)', ['演武場', 'Arena']],
    ];
    for (const [a, b, c, t] of bands) {
      const [, y0] = project(bounds, W, H, pad, 0, a);
      const [, y1] = project(bounds, W, H, pad, 0, b);
      g.fillStyle = c;
      g.fillRect(pad * 0.5, y0, W - pad, y1 - y0);
      g.fillStyle = 'rgba(236,230,214,.75)';
      g.font = '600 ' + Math.round(W / 42) + 'px sans-serif';
      g.fillText(en ? t[1] : t[0], pad * 0.7, y0 + W / 32);
    }
    // main street
    const [x0, ya] = project(bounds, W, H, pad, 0, 48);
    const [, yb] = project(bounds, W, H, pad, 0, -90);
    g.strokeStyle = 'rgba(230,220,190,.35)';
    g.setLineDash([4, 4]);
    g.beginPath(); g.moveTo(x0, ya); g.lineTo(x0, yb); g.stroke();
    g.setLineDash([]);
  }

  function markerShape(g, kind, x, y, r) {
    g.fillStyle = MARKER_COLORS[kind] || '#fff';
    g.strokeStyle = 'rgba(0,0,0,.75)';
    g.lineWidth = 1.5;
    g.beginPath();
    if (kind === 'quest') { g.moveTo(x, y - r * 1.2); g.lineTo(x + r, y); g.lineTo(x, y + r * 1.2); g.lineTo(x - r, y); g.closePath(); }
    else if (kind === 'monster') { g.moveTo(x, y - r); g.lineTo(x + r, y + r * 0.8); g.lineTo(x - r, y + r * 0.8); g.closePath(); }
    else if (kind === 'teleport') { g.rect(x - r * 0.8, y - r * 0.8, r * 1.6, r * 1.6); }
    else g.arc(x, y, r, 0, Math.PI * 2);
    g.fill(); g.stroke();
  }

  function drawPlayer(g, x, y, yaw, size) {
    const hx = Math.sin(yaw), hy = -Math.cos(yaw);
    g.save();
    g.fillStyle = '#ffffff'; g.strokeStyle = '#276749'; g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x + hx * size, y + hy * size);
    g.lineTo(x - hy * size * 0.6 - hx * size * 0.6, y + hx * size * 0.6 - hy * size * 0.6);
    g.lineTo(x + hy * size * 0.6 - hx * size * 0.6, y - hx * size * 0.6 - hy * size * 0.6);
    g.closePath(); g.fill(); g.stroke();
    g.restore();
  }

  function drawMini() {
    const g = miniCv.getContext('2d');
    const W = miniCv.width, H = miniCv.height, R = W / 2;
    g.clearRect(0, 0, W, H);
    g.save();
    g.beginPath(); g.arc(R, R, R - 2, 0, Math.PI * 2); g.clip();
    g.fillStyle = '#16241c'; g.fillRect(0, 0, W, H);
    // player-centred, north-up, radius ~32 m
    const range = o.minimapRange || 32;
    const s = (R - 6) / range;
    const toXY = (x, z) => [R + (x - player.x) * s, R - (z - player.z) * s];
    const bands = [[48, 26, 'rgba(70,110,70,.6)'], [26, 14, 'rgba(80,100,70,.5)'], [14, -12, 'rgba(140,70,55,.5)'], [-12, -56, 'rgba(40,90,60,.6)'], [-56, -90, 'rgba(70,70,110,.55)']];
    for (const [a, b, c] of bands) {
      const [, y0] = toXY(0, a), [, y1] = toXY(0, b);
      g.fillStyle = c; g.fillRect(0, y0, W, y1 - y0);
    }
    const draw = (list, kind) => {
      for (const m of list || []) {
        const p = pos(m); if (!p) continue;
        const [x, y] = toXY(p.x, p.z);
        if (Math.hypot(x - R, y - R) > R - 6) continue;
        markerShape(g, kind, x, y, 5.5);
      }
    };
    draw(data.teleports, 'teleport');
    if (filters.npc) draw(data.npcs, 'npc');
    if (filters.quest) draw(data.quests, 'quest');
    if (filters.monster) draw(data.monsters, 'monster');
    drawPlayer(g, R, R, player.yaw, 11);
    g.restore();
    // compass ring + N
    g.strokeStyle = 'rgba(227,201,135,.7)'; g.lineWidth = 2;
    g.beginPath(); g.arc(R, R, R - 3, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#ffdf8a'; g.font = 'bold 18px sans-serif'; g.textAlign = 'center';
    g.fillText('N', R, 22);
    g.beginPath(); g.moveTo(R, 26); g.lineTo(R - 5, 34); g.lineTo(R + 5, 34); g.closePath(); g.fill();
  }

  function drawMap() {
    if (!mapOpen) return;
    const g = mapCv.getContext('2d');
    const W = mapCv.width, H = mapCv.height, pad = 26;
    g.clearRect(0, 0, W, H);
    g.fillStyle = '#0d1418'; g.fillRect(0, 0, W, H);
    drawZones(g, W, H, pad);
    hits = [];
    const draw = (list, kind) => {
      for (const m of list || []) {
        const p = pos(m); if (!p) continue;
        const [x, y] = project(bounds, W, H, pad, p.x, p.z);
        markerShape(g, kind, x, y, 8);
        const nm = label(m.name ?? m.label ?? m.id, en);
        if (nm) {
          g.font = '12px sans-serif'; g.fillStyle = 'rgba(246,241,228,.9)'; g.textAlign = 'left';
          g.fillText(nm, x + 11, y + 4);
        }
        hits.push({ x, y, kind, ref: m });
      }
    };
    draw(data.teleports, 'teleport');
    if (filters.npc) draw(data.npcs, 'npc');
    if (filters.quest) draw(data.quests, 'quest');
    if (filters.monster) draw(data.monsters, 'monster');
    const [px, py] = project(bounds, W, H, pad, player.x, player.z);
    drawPlayer(g, px, py, player.yaw, 12);
    g.fillStyle = '#ffdf8a'; g.font = 'bold 16px sans-serif'; g.textAlign = 'center';
    g.fillText(en ? 'N ↑' : '北 ↑', W - 36, 22);
    buildTeleportList();
  }

  function buildTeleportList() {
    listEl.innerHTML = '';
    for (const t of data.teleports || []) {
      const li = doc.createElement('li');
      const b = doc.createElement('button');
      b.type = 'button';
      b.textContent = '◇ ' + label(t.name ?? t.label ?? t.id, en);
      on(b, 'click', () => teleport(t));
      li.appendChild(b);
      listEl.appendChild(li);
    }
  }

  function teleport(target) {
    try { callbacks.onTeleport?.(target); } catch (e) { console.warn('[f10 visuals] onTeleport', e); }
    emit('teleport', target);
    if (o.closeMapOnTeleport !== false) toggleMap(false);
  }

  on(mapCv, 'click', (e) => {
    const rect = mapCv.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (mapCv.width / rect.width);
    const y = (e.clientY - rect.top) * (mapCv.height / rect.height);
    let best = null, bd = 18;
    for (const h of hits) {
      if (h.kind === 'monster') continue;
      const d = Math.hypot(h.x - x, h.y - y);
      if (d < bd) { bd = d; best = h; }
    }
    if (best) teleport(best.ref);
  });

  function toggleMap(force) {
    mapOpen = typeof force === 'boolean' ? force : !mapOpen;
    map.classList.toggle('open', mapOpen);
    if (mapOpen) drawMap();
    try { callbacks.onMapToggle?.(mapOpen); } catch (err) { console.error('[f10 visuals] onMapToggle failed', err); }
    emit('mapToggle', { open: mapOpen });
    return mapOpen;
  }
  on(mapBtn, 'click', (e) => { e.stopPropagation(); toggleMap(); });
  on(mini, 'click', (e) => { e.stopPropagation(); toggleMap(true); });
  on(map.querySelector('.x'), 'click', () => toggleMap(false));
  on(map, 'click', (e) => { if (e.target === map) toggleMap(false); });

  function typing(e) {
    const t = e.target;
    return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
  }
  if (o.keyboard !== false) {
    on(globalThis, 'keydown', (e) => {
      if (typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'KeyM' && o.mapKey !== false) { toggleMap(); return; }
      if (e.code === 'Escape' && mapOpen) { toggleMap(false); return; }
      if (o.cameraKeys !== false && /^Digit[0-9]$/.test(e.code) && !e.repeat) {
        if (selectView(e.code.slice(5))) return;
      }
      if (o.skillKeys) {
        const i = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code);
        if (i >= 0 && skills[i]) fireSkill(skills[i], i);
      }
    });
  }

  function paintStatic() {
    map.querySelector('h2 .t').textContent = en ? 'Floor 10 Teleport Map' : '第 10 層傳送地圖';
    map.querySelector('.fh').textContent = en ? 'Filters' : '篩選';
    map.querySelector('.th').textContent = en ? 'Teleport points' : '傳送點';
    map.querySelector('.f10v-hint').textContent = en ? 'Click a teleport point, NPC or quest marker to travel. M / Esc to close.' : '點擊傳送點、NPC 或任務標記即可傳送。M／Esc 關閉。';
    for (const k of Object.keys(filterInputs)) filterInputs[k].tx.textContent = label(filterInputs[k].lab, en);
    mapBtn.textContent = en ? 'Map [M]' : '地圖 [M]';
    miniTag.textContent = en ? 'MAP [M]' : '地圖 [M]';
    paintSkillLabels();
    buildViews();
  }

  buildSkills();
  paintStatic();
  (ctx?.hudRoot || doc.body).appendChild(root);

  let lastHp = null;
  function update(dt = 0, state = {}) {
    if (!state) state = {};
    if (state.locale) { const want = state.locale === 'en'; if (want !== en) { en = want; paintStatic(); } }
    const st = state.player || state;
    const hpNow = state.hp?.now ?? state.hp ?? st.php ?? st.hp;
    const hpMax = state.hp?.max ?? state.maxHp ?? 100;
    if (Number.isFinite(hpNow)) {
      const r = clamp(hpNow / (hpMax || 1), 0, 1);
      hpFill.style.width = (r * 100).toFixed(1) + '%';
      if (lastHp === null || hpNow >= lastHp) hpTrail.style.width = (r * 100).toFixed(1) + '%';
      else hpTrail.style.width = (clamp(lastHp / (hpMax || 1), 0, 1) * 100).toFixed(1) + '%';
      // trailing bar catches up after its CSS delay
      if (lastHp !== null && hpNow < lastHp) {
        const target = (r * 100).toFixed(1) + '%';
        setTimeout(() => { hpTrail.style.width = target; }, 60);
      }
      lastHp = hpNow;
      hpBar.classList.toggle('mid', r <= 0.5 && r > 0.25);
      hpBar.classList.toggle('low', r <= 0.25);
      const spNow = state.sp?.now ?? state.sp ?? st.sp;
      const spMax = state.sp?.max ?? state.maxSp ?? 100;
      const spR = Number.isFinite(spNow) ? clamp(spNow / (spMax || 1), 0, 1) : 1;
      spFill.style.width = (spR * 100).toFixed(1) + '%';
      elNums.textContent = 'HP ' + Math.ceil(hpNow) + ' / ' + hpMax + (Number.isFinite(spNow) ? '　SP ' + Math.ceil(spNow) + ' / ' + spMax : '');
    }
    elName.textContent = label(state.playerName ?? state.name ?? o.playerName ?? ['桐人', 'Kirito'], en);
    const lv = state.level ?? st.level ?? o.level;
    elLv.textContent = Number.isFinite(lv) ? 'Lv.' + lv : (o.levelText ?? 'Lv.19');

    // skills cooldown: accepts cooldown (remaining fraction 0..1), or {left,total} seconds, or cd/cooldown seconds
    const list = Array.isArray(state.skills) ? state.skills : null;
    skillEls.forEach((b, i) => {
      const s = list ? (list.find((q) => q && (q.id === skills[i].id || q.key === skills[i].key)) || list[i]) : null;
      let left = 0;
      if (s) {
        if (Number.isFinite(s.cooldown) && s.cooldown <= 1 && !Number.isFinite(s.total)) left = s.cooldown;
        else if (Number.isFinite(s.left) && Number.isFinite(s.total) && s.total > 0) left = s.left / s.total;
        else if (Number.isFinite(s.remaining) && Number.isFinite(s.duration) && s.duration > 0) left = s.remaining / s.duration;
        else if (Number.isFinite(s.cooldownPct)) left = s.cooldownPct / 100;
      } else if (skills[i].id === 'burst' && Number.isFinite(st.burstT)) {
        left = clamp(st.burstT / 6, 0, 1);
      }
      left = clamp(left, 0, 1);
      b.style.setProperty('--left', left.toFixed(3));
      b.classList.toggle('cooling', left > 0.001);
      b.querySelector('.pct').textContent = left > 0.001 ? Math.ceil(left * 100) + '%' : '';
    });

    const p = pos(st) || pos(state);
    if (p) { player.x = p.x; player.z = p.z; }
    const yaw = st.yaw ?? state.yaw;
    if (Number.isFinite(yaw)) player.yaw = yaw;
    normalizeMarkers(state);
    if (state.activeCameraKey !== undefined && state.activeCameraKey !== null && String(state.activeCameraKey) !== activeView) {
      activeView = String(state.activeCameraKey);
      views.querySelectorAll('[data-cam-key]').forEach((b) => b.classList.toggle('active', b.dataset.camKey === activeView));
    }
    if (root.style.display !== 'none') {
      drawMini();
      if (mapOpen) drawMap();
    }
  }

  return {
    ok: true,
    root,
    update,
    toggleMap,
    get mapOpen() { return mapOpen; },
    selectView,
    setVisible(v) { root.style.display = v ? '' : 'none'; },
    setLocale(l) { en = l === 'en'; paintStatic(); },
    setSkills(list) { if (Array.isArray(list) && list.length) { skills = list.slice(0, 3); buildSkills(); } },
    setCameraPresets(list) { if (Array.isArray(list) && list.length) { presets = list.slice(0, 10); buildViews(); } },
    setMarkers(m = {}) { normalizeMarkers(m); },
    setFilters(f = {}) { for (const k of Object.keys(filters)) if (typeof f[k] === 'boolean') { filters[k] = f[k]; filterInputs[k].inp.checked = f[k]; } },
    dispose() {
      for (const off of listeners) { try { off(); } catch (err) { console.error('[f10 visuals] listener cleanup failed', err); } }
      listeners.length = 0;
      root.remove();
      if (ownsStyle) style?.remove();
    },
  };
}

export default createSaoHud;
