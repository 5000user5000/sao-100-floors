// Floor 049 core: shared state, scene registry, main loop, HUD shell. See CONTRACT.md.
// Features never import this file: they receive the game object G in install(G).
import {village,hunt,falls} from './render/lowlands.js';
import {court} from './render/north.js';
import {orchard,flax,training,crossing} from './scenes/hollow-layout.js';
import {lake,cave} from './render/basin.js';
import {sites} from './render/wilds.js';
import {place} from './walk3d.js';
import {loadSpec} from './world-data.js';
import {phaseAt, tempAt, stoneAt} from './world-engine.js';
import {walkEnd, terrainBounds, rampHeadX} from './render/terrain.js';
import * as I18N from './i18n.js';
import FEATURES from './features/manifest.js';
import {createApp3D} from './app3d.js';
import {loadDeps} from './deps3d.js';
import {mountTouch} from './touch3d.js';
import {mountMinimap} from './minimap.js';
import {mountMenu} from './menu.js';
import {launchLinkStartLogin} from '../../shared/link-start-login.js';

const listeners = {}, scenes = {}, flagDefaults = {};
let booted = false;
const query = new URLSearchParams(location.search);
const lowViews=new Map([['hollow',village],['hunt',hunt],['trade',{x:-316,z:88}],['falls',falls],['valleyfloor',{x:-372,z:144}]]);
const ridgeViews=new Map([['court',court],['orchard',orchard],['flax',flax],['training',training],['lake',lake],['cave',cave],['station',{x:crossing.west,z:crossing.z-20}],['moor',{x:60,z:-500}]]);
const vista=query.get('vista');
const preview=query.has('debug') && (lowViews.has(vista) || ridgeViews.has(vista) || ['gate','terrace','bridge','dock','grove','cascade'].includes(vista)
  ? {kind:vista} : sites.find(s=>(s.id||s.kind)===vista));
const $ = id => document.getElementById(id);

// ---- Save (CONTRACT.md "Save"): one core-owned key, written at key moments, never per frame. ----
export const SAVE_KEY = 'f049_save', SAVE_VERSION = 1;
const TRANSIENT_EXT = new Set(['boss', 'dialogue', 'hollow']);   // fight / open dialogue / place: always start fresh
const ENUMS = {quest: {stage: ['none', 'active', 'verified', 'done'], mode: [null, 'seal', 'publish', 'both']}};
const num = v => typeof v === 'number' && Number.isFinite(v);

/** The plain object that goes into localStorage. `scene` is the last non-boss scene. */
export function snapshot(s, scene){
  const ext = {};
  for (const [k, v] of Object.entries(s.ext)) if (!TRANSIENT_EXT.has(k)) ext[k] = {...v};
  return {v: SAVE_VERSION, scene, lamp: s.player.lamp, metres: s.player.metres, z: s.player.z, tMin: s.clock.tMin, flags: {...s.flags}, ext};
}

/** Apply a saved string onto a freshly reset `s`. Returns the scene id to enter, or null (nothing applied: bad or old save). */
export function restore(s, raw, {sceneIds, maxMetres, minMetres = 0}){
  let d;
  try { d = JSON.parse(raw); } catch (e) { return null; }
  if (!d || typeof d !== 'object' || d.v !== SAVE_VERSION || !num(d.metres) || !num(d.tMin)) return null;
  for (const [k, v] of Object.entries(d.flags || {})) if (k in s.flags && typeof v === typeof s.flags[k]) s.flags[k] = v;
  for (const [k, slice] of Object.entries(d.ext || {})){
    if (!s.ext[k] || TRANSIENT_EXT.has(k) || !slice || typeof slice !== 'object') continue;
    for (const f of Object.keys(s.ext[k])){
      const v = slice[f], en = ENUMS[k] && ENUMS[k][f];
      if (en ? en.includes(v) : typeof v === typeof s.ext[k][f]) s.ext[k][f] = v;
    }
  }
  if (['coloured', 'white', 'dark'].includes(d.lamp)) s.player.lamp = d.lamp;
  s.player.metres = Math.min(Math.max(d.metres, minMetres), maxMetres);   // minMetres is negative: the cargo ramp east of stone 1 is a place you can save on
  if (num(d.z)) s.player.z = d.z;   // older saves have no z: it stays null, walk3d puts the player on the road
  s.clock.tMin = Math.max(d.tMin, 0);
  return d.scene !== 'boss' && sceneIds.includes(d.scene) ? d.scene : 'valley';
}

const store = {
  read(){ try { return localStorage.getItem(SAVE_KEY); } catch (e) { return null; } },
  write(o){ try { localStorage.setItem(SAVE_KEY, JSON.stringify(o)); } catch (e) { /* storage blocked: progress lasts for this page only */ } },
  clear(){ try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* nothing to clear */ } }
};
let safeScene = 'valley', saveQueued = false;
function save(){
  saveQueued = false;
  if (!preview && booted && G.state && G.state.scene) store.write(snapshot(G.state, safeScene));
}
function saveSoon(){ if (!saveQueued){ saveQueued = true; queueMicrotask(() => setTimeout(save)); } }   // after the feature handlers of the same event ran

let app3d = null;           // set in boot(); never created at import time (selftest imports this file)

export const G = {
  spec: null,                 // parsed environment.yaml (or FALLBACK)
  source: {kind:'loading'},   // where spec came from
  state: null,                // shared mutable state, see CONTRACT.md for who may write what
  frame: {dtReal:0, dtSim:0, phase:null},
  size: {w:0, h:0},
  t: I18N.t, i18n: I18N,

  on(ev, fn){ (listeners[ev] ||= []).push(fn); },
  emit(ev, data){ (listeners[ev] || []).forEach(f => f(data)); },

  /** 3D side of a scene (see CONTRACT.md): same id as the logic scene registered with registerScene. */
  registerScene3D: def => app3d && app3d.registerScene3D(def),
  registerScene(sc){
    if (!sc.id || scenes[sc.id]) throw new Error('scene id missing or duplicated: ' + sc.id);
    scenes[sc.id] = sc;
  },
  sceneIds: () => Object.keys(scenes),
  setScene(id, params){
    if (!booted) throw new Error('setScene is not available during install(); call it from an event or a scene hook');
    const next = scenes[id];
    if (!next) throw new Error('unknown scene: ' + id);
    const prev = scenes[G.state.scene];
    if (prev && prev.leave) prev.leave(G);
    G.state.scene = id;
    if (id !== 'boss') safeScene = id;
    document.body.dataset.scene = id;
    document.querySelectorAll('[data-scene]').forEach(el => el.classList.toggle('hidden', el.dataset.scene !== id));
    if (next.enter) next.enter(G, params);
    if (app3d) app3d.setScene3D(id, params);
    G.emit('scene:change', {from: prev && prev.id, to: id});
  },

  getFlag: name => G.state.flags[name],
  setFlag(name, value = true){
    if (!(name in G.state.flags)) throw new Error('unregistered flag: ' + name);
    if (G.state.flags[name] === value) return;
    G.state.flags[name] = value;
    G.emit('flag:set', {name, value});
  },

  setLamp(lamp){ G.state.player.lamp = lamp; G.emit('lamp:change', lamp); },
  setClock(tMin){ G.state.clock.tMin = tMin; },
  /** The one message line. Pass a string key (+ params) so it follows the language switch; null clears. */
  setMsg(key, params){ G.state.msg = key ? {key, params} : null; },

  /** Extra HUD panel in the right column. scene: show only in that scene. Returns the div. */
  panel(id, scene){
    const el = document.createElement('div');
    el.className = 'panel'; el.id = 'panel-' + id;
    if (scene) el.dataset.scene = scene;
    if (scene && scene !== G.state.scene) el.classList.add('hidden');
    $('side').appendChild(el);
    return el;
  },
  /** Full-screen overlay (dialogue box, boss defeat overlay ...). Starts hidden. */
  mountOverlay(id, el){
    el.id = id; el.classList.add('overlay', 'hidden');
    $('overlay-root').appendChild(el);
    I18N.applyDom(el);
    return el;
  },
  showOverlay: id => $(id).classList.remove('hidden'),
  hideOverlay: id => $(id).classList.add('hidden'),

  reset(){
    const speed = 60;
    G.state = {
      scene: G.state ? G.state.scene : null,
      clock: {tMin:0, speed},
      player: {lamp:'coloured', metres:0, z:null, moving:false, glare:0, lost:0},
      flags: {...flagDefaults},
      msg: null,
      ext: {}
    };
    G.emit('reset');
    if (booted && !preview) store.clear();    // restart = new game; only the language (f049_lang) survives
  }
};

function hud(p){
  const s = G.state, t = I18N.t;
  const pk = 'core.phase.' + p.phase;
  $('phase').textContent = I18N.has(pk) ? t(pk) : p.name;
  $('clock').textContent = t('core.hud.clock', {n: p.intoMin.toFixed(0), total: p.min});
  $('temp').textContent = tempAt(G.spec, s.clock.tMin).toFixed(1) + '°C';
  $('vis').textContent = p.vis + ' m';
  $('lamp').innerHTML = `<span class="lamp-${{coloured:'amber', white:'white', dark:'dark'}[s.player.lamp]}">${t('core.lamp.' + s.player.lamp)}</span>`;
  const src = G.source.kind === 'live' ? t('core.src.live')
    : G.source.kind === 'fallback' ? t('core.src.fallback', {err: G.source.err}) : t('core.src.loading');
  $('src').textContent = t('core.hud.src', {src});
  // Position is core state, shown in every scene; the boss arena is not on the valley path, so it shows a dash there.
  // East of stone 1 x is negative: on the valley side that stretch is the cargo ramp, and above it Myujen's street, so neither reads as a milestone.
  const onRidge = s.scene === 'white-lamp-hollow' && s.ext.hollow && s.ext.hollow.place === 'ridge';
  $('pos').textContent = s.scene === 'boss' ? '—'
    : onRidge ? t('core.hud.posRidge', {m: (s.player.metres - rampHeadX()).toFixed(0)})
    : s.player.metres < 0 ? t('core.hud.posRamp', {m: (-s.player.metres).toFixed(0)})
    : t('core.hud.posValue', {stone: stoneAt(G.spec, s.player.metres), m: s.player.metres.toFixed(0), steps: Math.round(s.player.metres / G.spec.stepM)});
  $('msg').textContent = s.msg ? t(s.msg.key, s.msg.params) : '';
}

/** One logic step (clock, scene update, HUD, 'tick'). Called by app3d's loop; drawing is app3d's job. */
G.tick = function(dtReal){
  const sc = scenes[G.state.scene], s = G.state;
  const dtSim = dtReal * s.clock.speed;
  if (!sc.pauseClock) s.clock.tMin += dtSim / 60;
  const phase = phaseAt(G.spec, s.clock.tMin);
  G.frame = {dtReal, dtSim, phase};
  if (sc.update) sc.update(G, G.frame);
  hud(phase);
  if (sc.hud) sc.hud(G, G.frame);
  G.emit('tick', G.frame);
};

let introOn = false;   // the LINK START login is on screen: its ID field must not drive the game (Space, digits, F ...)
addEventListener('keydown', e => {
  if (introOn) return;
  if (!G.state) return;
  G.emit('key', e);
  const sc = scenes[G.state.scene];
  if (sc && sc.key) sc.key(G, e);
});

/** The shared LINK START login in front of the world. The game underneath is inert until it ends; it is started below, after the world is ready, so the 60x clock does not run while the player types an ID. */
function startLogin(){
  const shell = ['stage', 'ui', 'overlay-root', 'sao-seo-backlink'].map($);
  introOn = true; shell.forEach(el => { el.inert = true; });
  return launchLinkStartLogin({floorNumber: 49, floorTitle: I18N.t('core.login.title'), allowCustomId: true, muted: true})
    .finally(() => { introOn = false; shell.forEach(el => { el.inert = false; }); });
}

export async function boot(loading){
  I18N.initLangToggle();
  I18N.applyDom();
  const q = new URLSearchParams(location.search);
  await loading.stage(12, '讀取樓層資料', 'Reading floor data');
  const {spec, source} = await loadSpec();
  G.spec = spec; G.source = source;
  G.size = {w: 0, h: 0};
  await loading.stage(25, '載入 3D 引擎', 'Loading 3D engine');
  const THREE = await import('three');
  const deps = await loadDeps(THREE);
  await loading.stage(42, '準備光影與角色', 'Preparing lighting and characters');
  app3d = createApp3D(G, THREE, deps);
  G.app3d = app3d;                // exposed for inspection (scene, camera, renderer)
  const ids = new Set();
  for (const f of FEATURES){
    if (ids.has(f.id)) throw new Error('duplicate feature id: ' + f.id);
    ids.add(f.id);
    for (const k of Object.keys(f.flags || {})){
      if (k in flagDefaults) throw new Error('duplicate flag: ' + k);
      flagDefaults[k] = f.flags[k];
    }
  }
  G.reset();                      // state exists (scene null) before any install(), so panel/setFlag/setMsg are safe there
  for (const f of FEATURES) f.install(G);
  I18N.onChange(l => G.emit('lang:change', l));
  G.reset();                      // wipes whatever install() set: install registers, it does not play
  await loading.stage(55, '建構地形與建築', 'Building terrain and settlements');
  const raw = preview ? null : store.read();
  const sc = raw && restore(G.state, raw, {sceneIds: Object.keys(scenes), maxMetres: walkEnd(G.spec), minMetres: terrainBounds(G.spec).x0});
  if (raw && !sc) store.clear();  // unreadable or old-format save: start a new game quietly
  booted = true;
  // Only fresh arrivals start at the south gate.
  if (preview?.kind==='gate'){
    G.setScene('white-lamp-hollow',{from:'start'});
    document.title='[Preview] '+document.title;
  } else if(preview?.kind==='cascade'){
    G.state.clock.tMin=75;
    G.state.clock.speed=1;
    G.setScene('white-lamp-hollow',{from:'valley'});
    G.state.ext.hollow.brink=true;
    G.setMsg(null);
    place(G,400,-38);
    app3d.cam.heading=-Math.PI/2;
    app3d.cam.look.pitch=.76;
    document.title='[Preview] '+document.title;
  } else if(preview && lowViews.has(preview.kind)){
    const kind=preview.kind,{x,z}=lowViews.get(kind);
    G.state.clock.tMin=75;
    G.setScene('white-lamp-hollow',{from:'valley'});
    G.state.ext.hollow.brink=true;
    G.setMsg(null);
    const [px,pz,h]=({hollow:[village.x,63,206],hunt:[hunt.x,hunt.z,204],trade:[-311,79,166],falls:[-622,81,455],valleyfloor:[-311,79,637]})[kind];
    place(G,px,pz);
    app3d.cam.heading=kind==='hollow'?Math.PI/2:kind==='falls'?2.36:0;
    app3d.cam.toggleGod();
    Object.assign(app3d.cam.god,{x,y:kind==='falls'?165:0,z,h,yaw:kind==='falls'?-1.08:-Math.PI/2});
    document.title='[Preview] '+document.title;
  } else if(preview && ridgeViews.has(preview.kind)){
    const kind=preview.kind, {x,z}=ridgeViews.get(kind);
    G.state.clock.tMin=75;
    G.setScene('white-lamp-hollow',{from:'start'});
    G.state.ext.hollow.brink=true;
    G.setMsg(null);
    const [dx,dz]=({training:[0,-21],lake:[-20,-87],cave:[0,-23],station:[0,24],orchard:[-22,7],flax:[-6,-62],moor:[0,0],court:[0,0]})[kind];
    place(G,x+dx,z+dz);
    app3d.cam.heading=kind==='station'?-Math.PI/2:Math.PI/2;
    app3d.cam.look.pitch=kind==='cave'?.14:.02;
    if(!['cave','lake','training'].includes(kind)){
      app3d.cam.toggleGod();
      Object.assign(app3d.cam.god,{x,y:kind==='orchard'||kind==='flax'?510:484,z,h:kind==='court'?106:kind==='moor'?314:kind==='station'?123:157,yaw:-Math.PI/2});
    }
    document.title='[Preview] '+document.title;
  } else if (preview && ['terrace','bridge','dock','grove'].includes(preview.kind)){
    G.state.clock.tMin=75;
    G.state.clock.speed=1;
    G.setScene('white-lamp-hollow',{from:'start'});
    place(G,preview.kind==='dock'?150:-250,597.2);
    G.state.ext.hollow.brink=true;
    G.setMsg(null);
    app3d.cam.heading=-Math.PI/2;
    app3d.cam.look.pitch=-.43;
    app3d.cam.toggleGod();
    Object.assign(app3d.cam.god,{
      terrace:{x:-199,y:440,z:542,h:86,yaw:1.24},
      bridge:{x:-250,y:350,z:142,h:870,yaw:0},
      dock:{x:150,y:480,z:551,h:78,yaw:.48},
      grove:{x:1400,y:12,z:124,h:315,yaw:1.57}
    }[preview.kind]);
    document.title='[Preview] '+document.title;
  } else if (preview){
    // Inspection only. No progress is loaded, cleared or written in this tab.
    const dist = {mill:32, camp:17, mine:23, arches:20}[preview.kind];
    const approach=preview.kind==='mill' ? -15 : 0;
    place(G,preview.x+approach,preview.z-dist);
    G.state.clock.tMin=75;
    G.state.clock.speed=1;
    G.setScene('valley');
    app3d.cam.heading=Math.atan2(dist,-approach);
    app3d.cam.look.pitch={camp:.18,mill:.42,arches:.34,mine:.405}[preview.kind];
    document.title='[Preview] '+document.title;
  } else if (sc) G.setScene(sc); else G.setScene('white-lamp-hollow', {from: 'start'});
  for (const ev of ['flag:set', 'scene:change', 'lamp:change', 'quest:accept', 'quest:verify', 'quest:turnin']) G.on(ev, saveSoon);
  addEventListener('pagehide', save);
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
  mountTouch(G);
  mountMinimap(G, app3d.cam);
  mountMenu(G);
  const skipLogin = q.get('linkstart') === '0' || q.has('debug');
  if (!skipLogin) {
    loading.hide();
    const login = startLogin();
    await login;
  }
  await loading.stage(90, '繪製首幀', 'Rendering first frame');
  await app3d.start();
}
