// AI-assisted · floor 032 game adapter
import { marketAudio } from './sound.js';
import { createPlayerShade } from './shade.js';
import { createAincradCinemaPipeline } from '../floor-001/aincrad-lighting.js';
import * as T from 'three';
import {
  createMenu,
  settingsPanel,
  symbol,
  paintVolume,
  syncSettings,
} from '../../shared/aincrad-ui/menu.js';
import { launchLinkStartLogin } from '../../shared/link-start-login.js';
import { createMarketInput } from './controls.js';
import { mountBar, readSlot, lessons, highlight } from '../floor-001/palette.js';
import { t, language, setLanguage, tradeKey, loadMessage } from './i18n.js';
import {
  localizeShell,
  localizeSettings,
  localizeBar,
  shortcuts,
  skillName,
  editShortcuts,
} from './shared-ui.js';
import { chart, radarBase } from './charts.js';
import {
  outfit,
  defaultPrefs,
  lightNames,
  stops,
  count,
  trade,
  canStand,
  canTraverse,
  relocate,
  advance,
  clamp,
} from './state.js';
import { valley, shadeOutfit, prepareSkylight } from './world.js';
import { traveller } from './avatar.js';
import { openMarket } from './storage.js';
import { preview } from './portable.js';
import { fileLimit } from './save-schema.js';
import { saveLabels } from './save-labels.js';

let pipeline, playerShade;
const $ = (s) => document.querySelector(s),
  hud = $('#hud-layer'),
  sheet = $('#window'),
  canvas = $('#view');
function saveText(key, vars, lang = prefs.language) {
  const line = saveLabels[key]['name_' + lang];
  return vars ? line.replace(/\{(\w+)\}/g, (_, name) => vars[name]) : line;
}
function summary(game, lang) {
  const { player, local032 } = game.state;
  const text = saveText(
    'summary',
    {
      handle: player.handle,
      col: player.col,
      pins: local032.pins.length,
      baked: local032.baked,
    },
    lang,
  );
  if (!game.isolated) return text;
  const { handle, currentFloor, level, col } = game.profile;
  return text + '\n' + saveText('original', { handle: handle || '—', floor: currentFloor, level, col }, lang);
}
let storageClosed = () => {};
const slot = await openMarket({
  initialLanguage: new URLSearchParams(location.search).get('lang'),
  confirmLegacy(old) {
    const lang = old.state.local032.prefs.language;
    return confirm(summary(old, lang) + '\n' + saveText('migrate', null, lang));
  },
  onClosed: () => storageClosed(),
});
const s = slot.state;
function showAudioStatus() {
  const note = $('#mute-note');
  if (note) note.textContent = t(audio.unavailable ? 'musicUnavailable' : 'volumeHint');
}
const audio = marketAudio(showAudioStatus, () => {
  prefs.muted = true;
  if (sheet.open && sheet.dataset.page === 'settings') {
    syncSettings(sheet, prefs);
    $('#mute-note').textContent = t('soundError');
  } else if (ready) notify('soundError');
});
let soundBusy = false;
let problem = slot.issue,
  stored = !problem,
  chosen = 0,
  replacing = false;
storageClosed = () => saveFailure('closed');
const p = s.local032,
  eq = s.inventory.equipped,
  player = s.player;
const prefs = (p.prefs ??= { ...defaultPrefs });
prefs.language = setLanguage(prefs.language);
const requestedLight = new URLSearchParams(location.search).get('light');
let daylight = Object.hasOwn(lightNames, requestedLight) ? requestedLight : prefs.daylight;
let lastTab = 'profile',
  pending = null,
  zone = '',
  zoneTimer,
  boom = 3.45,
  ground = 0;
function saveFailure(code) {
  // An unsuccessful restore must not enable autosave for a temporary session.
  const reason = ['closed', 'conflict'].includes(code) ? code : 'write';
  problem = reason === 'write' ? slot.issue ?? reason : reason;
  stored = false;
  sheet.dataset.saveError = 'true';
  if (sheet.open) menu.mode(t('saveUnavailable'));
  const retry = $('[data-action="retry-save"]');
  if (retry) retry.disabled = problem !== 'write';
  const message = () => {
    if (!problem) return '';
    return problem === reason ? saveText(problem) : saveText(reason) + ' ' + saveText(problem);
  };
  if ($('#file-status')) $('#file-status').textContent = message();
  notify(message);
}
function snapshot() {
  Object.assign(p, { first, pitch, zoom });
}
async function save(options) {
  if (!stored || replacing) return false;
  snapshot();
  try {
    await slot.save(options);
    return true;
  } catch (error) {
    saveFailure(error.message);
    return false;
  }
}
const tabs = {
  profile: [t('profile'), 'STATUS'],
  storage: [t('storage'), 'EQUIPMENT'],
  skills: [t('skills'), 'SKILLS'],
  journal: [t('journal'), 'JOURNAL'],
  map: [t('map'), 'MAP'],
  settings: [t('settings'), 'SYSTEM'],
};
const menu = createMenu(sheet, tabs, '32');
function localizePage() {
  document.documentElement.lang = language() === 'en' ? 'en' : 'zh-Hant';
  for (const el of document.querySelectorAll('[data-text]')) el.textContent = t(el.dataset.text);
  for (const el of document.querySelectorAll('[data-label]'))
    el.setAttribute('aria-label', t(el.dataset.label));
  localizeShell(sheet, tabs);
}
localizePage();
const esc = (t) =>
  String(t)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
const coords = (o) => t('coords', { x: o.x.toFixed(1), y: o.y.toFixed(1) });
const gearName = (id) => t('gear_' + id);
const stopName = (id) => t('stop_' + id);
const row = (act, label, detail = '', disabled = false) =>
  '<button class="row" data-action="' +
  act +
  '" ' +
  (disabled ? 'disabled' : '') +
  '><span>' +
  esc(label) +
  '<small>' +
  esc(detail) +
  '</small></span><b aria-hidden="true">' +
  (disabled ? '·' : '›') +
  '</b></button>';
const discovered = () => stops.filter((a) => s.world_flags[a[0]]).length;
function status() {
  $('.sao-hp-name').textContent = player.handle;
  $('.sao-hp-num').textContent = player.hp + ' / ' + player.hp_max;
  $('.sao-hp-lv').textContent = t('levelShort', { level: player.level });
  const ratio = player.hp / player.hp_max,
    fill = $('.sao-bar-fill');
  fill.style.width = 100 * ratio + '%';
  fill.style.background =
    ratio < 0.25 ? '#cf3546' : ratio < 0.5 ? '#ebb343' : 'linear-gradient(#a8f6a6,#4ca76e)';
}
function region() {
  const title =
    p.y < -29 ? 'zoneGate' : p.y < 32 ? 'zoneMarket' : p.y < 106 ? 'zoneBridge' : 'zoneTrail';
  if (zone === title) return;
  zone = title;
  $('#zb-title').textContent = t(zone);
  clearTimeout(zoneTimer);
  $('#zone-banner').classList.add('show');
  zoneTimer = setTimeout(() => $('#zone-banner').classList.remove('show'), 1650);
}
const keys = createMarketInput(readSlot),
  coverage = { value: 1 },
  scene = new T.Scene(),
  cam = new T.PerspectiveCamera(62, 1, 0.035, 510);
let rig,
  renderer,
  light,
  near,
  noticeTimer,
  guideTimer,
  ready = false,
  stopped = false,
  time = 0,
  phase = 0,
  zoom = p.zoom,
  pitch = p.pitch,
  first = p.first,
  drag,
  jump = 0,
  vy = 0,
  until = 0;
const exportFailure = () => t('exportError');
let currentNotice;
function notify(key, vars) {
  clearTimeout(noticeTimer);
  currentNotice =
    typeof key === 'function' ? key : () => t(key, typeof vars === 'function' ? vars() : vars);
  const message = currentNotice();
  // A modal makes the HUD inert. Keep errors visible and announced inside it.
  const feedback = sheet.open && sheet.querySelector('.vale-feedback');
  if (feedback) feedback.textContent = message;
  $('#notice').textContent = message;
  $('#notice').classList.add('visible');
  noticeTimer = setTimeout(() => $('#notice').classList.remove('visible'), 3200);
}
function resize() {
  document.body.classList.toggle('still', prefs.quiet);
  $('.sao-radar-wrap').hidden = !prefs.radar;
  $('#readout').hidden = !prefs.show;
  if (ready) repaint.resize = true;
  else resizeWorld();
}
function resizeWorld() {
  const width = Math.max(1, innerWidth),
    height = Math.max(1, innerHeight);
  const requested =
    prefs.quality === 'detail'
      ? Math.min(matchMedia('(pointer:coarse)').matches ? 1.25 : 1.55, devicePixelRatio)
      : prefs.quality === 'smooth'
        ? 0.72
        : 1;
  // Bound the cinema colour, depth and bloom textures, including on HiDPI displays.
  // CSS dimensions and the HUD remain native. A single resize avoids an oversized interim canvas.
  const ratio = Math.min(
    requested,
    Math.sqrt(5_000_000 / (width * height)),
    4096 / width,
    4096 / height,
  );
  renderer.setDrawingBufferSize(width, height, ratio);
  cam.aspect = width / height;
  cam.updateProjectionMatrix();
  renderer.shadowMap.enabled = prefs.quality !== 'smooth';
  if (renderer.shadowMap.enabled && !pipeline) {
    pipeline = createAincradCinemaPipeline(renderer, cam);
  } else if (!renderer.shadowMap.enabled && pipeline) {
    pipeline.dispose();
    pipeline = null;
    light.shadow.dispose();
    light.shadow.map = null;
    light.shadow.needsUpdate = true;
  }
  checkGL = true;
}
function portrait() {
  repaint.portrait = true;
}
function paintPortrait(target) {
  // Reuse the same rig, equipment and GL context, then restore the paused view.
  const ctx = target.getContext('2d');
  if (!ctx) return;
  const eye = cam.clone(),
    group = rig.group;
  const show = new T.Scene(),
    lamp = new T.DirectionalLight(0xffebda, 2.1);
  lamp.position.set(2, 4, 4).applyQuaternion(group.quaternion);
  show.add(lamp, new T.HemisphereLight(0xfffaff, 0xe1d4c0, 1.62));
  show.background = new T.Color(0xe4edf2);
  const was = group.visible,
    priorCoverage = coverage.value;
  try {
    coverage.value = 1;
    group.visible = true;
    show.add(group);
    const focus = group.position.clone().add(new T.Vector3(0, 0.88, 0));
    eye.position.set(0.42, 0.16, 1.73).applyQuaternion(group.quaternion).add(focus);
    eye.lookAt(focus);
    eye.fov = 62;
    eye.updateProjectionMatrix();
    renderer.render(show, eye);
    const h = canvas.height,
      w = h * 0.69;
    ctx.drawImage(canvas, (canvas.width - w) / 2, 0, w, h, 0, 0, target.width, target.height);
  } finally {
    scene.add(group);
    group.visible = was;
    coverage.value = priorCoverage;
  }
}
// Event handlers only request work. Consume the latest settings once in the existing RAF.
function flushDisplay() {
  const { resize, light: relight, portrait } = repaint;
  repaint.resize = repaint.light = repaint.portrait = false;
  if (resize) resizeWorld();
  if (!sheet.open) return; // Gameplay updates the pose, shade and scene below.
  if (relight) playerShade.update();
  const target = portrait && $('#portrait');
  if (target && (resize || relight) && renderer.shadowMap.enabled && light.shadow.needsUpdate) {
    // Keep portrait triangles separate from the one-off static shadow pass.
    repaint.portrait = true;
  } else if (target) paintPortrait(target);
  if (resize || relight || target) draw();
}
class DisplayError extends Error {}
let checkGL = true;
function draw() {
  pipeline?.setMood(light.mood());
  renderer.shadowMap.needsUpdate = light.shadow.needsUpdate;
  if (prefs.quality === 'smooth') renderer.render(scene, cam);
  else pipeline.render(scene, cam);
  if (checkGL) {
    checkGL = false;
    const gl = renderer.getContext();
    const error = gl.getError();
    if (error !== gl.NO_ERROR) {
      const message = t('drawError', { code: error });
      if (!ready) throw new DisplayError(message);
      showFailure(message);
    }
  }
}
// Independent of the 3D view, so even an unsaved session can be recovered after a GPU reset.
function exportSave(action = 'export') {
  const backup =
    action === 'export-previous'
      ? slot.previous
      : action === 'export-recovery'
        ? slot.recovery
        : null;
  snapshot();
  try {
    const link = document.createElement('a');
    const file = new Blob([backup ?? slot.exportJSON()], { type: 'application/json' });
    link.href = URL.createObjectURL(file);
    link.download = backup ? 'Vale032-' + action.slice(7) + '.sao.json' : 'Vale032.sao.json';
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
    link.click();
    return true;
  } catch {
    return false;
  }
}
function backupDetail(raw) {
  const game = preview(raw, 'database');
  const detail = summary(game).replace('\n', ' · ');
  return game.isolated ? detail + ' · ' + t('exportPrivacy') : detail;
}
function importedCharacter(profile) {
  if (!profile) return '';
  const stats = t('sourceStats', { floor: profile.currentFloor, level: profile.level });
  const hp = t('hp', { hp: profile.hp, max: profile.hp_max });
  const preview = profile.mainHand ? t('sourcePreview', { gear: gearName(profile.mainHand) }) : '';
  return `<details class="source-character">
    <summary>${t('sourceProfile')}　<strong><bdi>${esc(profile.handle || '—')}</bdi></strong></summary>
    <p>${stats}<br>${hp}　·　${profile.col} Col${preview ? '<br>' + preview : ''}</p>
    <small>${t('sourceHint')}${profile.unsupported ? ' ' + t('sourcePreserved') : ''}</small>
  </details>`;
}
function panel(id) {
  if (Object.hasOwn(tabs, id)) lastTab = id;
  keys.clear();
  drag = null;
  let h = '',
    opt = {};
  const subpage = (caption) => ({ heading: [t(id), caption], nav: false, hasBack: true });
  switch (id) {
    case 'profile':
      h =
        `<div class="character"><button class="figure-slot" data-action="storage" aria-label="${t('gearView')}"><canvas width="270" height="392" id="portrait"></canvas></button>
        <div><div class="label">${slot.profile ? t('trialProfile') + ' · ' : ''}${t('level')}　${player.level}</div><strong>${esc(player.handle)}</strong>
        <p>${t('hp', { hp: player.hp, max: player.hp_max })}<br>${t('experience', { exp: player.exp, col: player.col })}<br>${t('explore')}　${discovered()} / 8</p>
        <span class="safe">◇　${t('safe')}</span>　${t(zone)}</div></div>` +
        importedCharacter(slot.profile) +
        row('storage', gearName(eq.main_hand), t('equipped')) +
        row('skills', t('skillBar'), shortcuts()) +
        row('journal', t('explorationLog'), t('pinCount', { n: p.pins.length })) +
        row('files', t('files'), t('fileActions'));
      break;
    case 'files':
      opt = subpage('LOCAL SAVE');
      h =
        `<p>${t('fileIntro')}</p>` +
        (slot.isolated ? '<p>' + saveText('isolated') + '</p>' : '') +
        `<label>${t('nickname')} <input id="vale-name" maxlength="18" value="${esc(player.handle)}"></label>` +
        row('rename', t('rename'), t('floorOnly')) +
        row('export', t('export'), t(slot.isolated ? 'exportPrivacy' : 'exportHint')) +
        row('import', t('import'), saveText('importHint'), !slot.canWrite) +
        row('undo', t('undo'), t('undoHint'), !slot.canWrite || !slot.previous) +
        (slot.recovery ? row('recover', saveText('recovery'), '', !slot.canWrite) : '') +
        (slot.previous
          ? row('export-previous', saveText('downloadPrevious'), backupDetail(slot.previous))
          : '') +
        (slot.recovery
          ? row('export-recovery', saveText('downloadRecovery'), backupDetail(slot.recovery))
          : '') +
        (problem === 'write' ? row('retry-save', saveText('retry')) : '') +
        '<p id="file-status" role="status">' +
        (problem ? saveText(problem) : '') +
        '</p>';
      break;
    case 'storage':
      h =
        `<div class="label">${t('carried')}　／　${s.inventory.items.length}</div>` +
        ['sword', 'rapier']
          .map((k) =>
            row(
              k,
              gearName(k),
              t(eq.main_hand === k ? 'primaryEquipped' : 'primarySwitch'),
              eq.main_hand === k,
            ),
          )
          .join('') +
        row('coat', gearName('coat'), t('fixedCoat'), true) +
        `<p>${t('slots', { boots: gearName('boots') })}</p><div class="label">${t('bag', { n: count(s, 'herb') })}</div>` +
        row('eat', t('pears', { n: count(s, 'pear') }), t('eat'), !count(s, 'pear'));
      break;
    case 'equipment':
      opt = subpage('EQUIPMENT');
      h =
        `<h3>${gearName(pending)}</h3><p>${t('primaryCurrent')}　${gearName(eq.main_hand)}</p>` +
        row('equip', t('equip')) +
        row('storage', t('cancel'));
      break;
    case 'skills':
      h =
        `<h3>${t('sharedSlots')}</h3><p>${t('sharedHint')}<br>${t('chooseHint')}</p>` +
        lessons
          .map(([en], i) =>
            row(
              'choose' + i,
              skillName(i),
              i === chosen ? t('selected') : language() === 'zh' ? en : '',
            ),
          )
          .join('') +
        '<p id="binding"></p><div id="slot-editor"></div><p id="assignment" role="status"></p>' +
        row('preview' + chosen, t('preview', { skill: skillName(chosen) }));
      break;
    case 'journal':
      h =
        `<h3>${t('journalTitle')}</h3><p>${p.baked ? t('baked', { n: p.baked }) : t(count(s, 'herb') ? 'withHerb' : 'noHerb')}</p>
        <p>${t('visited', { eaten: p.eaten, seen: discovered() })}</p>` +
        row('map', t('landmarks'), t('landmarksHint')) +
        row('pin', t('addPin'), coords(p)) +
        p.pins
          .map((a, i) =>
            row('pin' + i, a.note || t('autoPin', { n: p.pins.length - i }), coords(a)),
          )
          .join('') +
        row('export', t('exportPins'), slot.isolated ? t('exportPrivacy') : '') +
        row('help', t('help'));
      break;
    case 'map':
      h =
        `<div class="label">${t('vale')}　／　${coords(p)}</div><div class="atlas">${chart(s)}<div>` +
        stops
          .slice()
          .reverse()
          .map(([k, , x, y]) =>
            row(
              'go-' + k,
              stopName(k),
              Math.round(Math.hypot(x - p.x, y - p.y)) +
                ' m　' +
                t(s.world_flags[k] ? 'travel' : 'unseen'),
              !s.world_flags[k],
            ),
          )
          .join('') +
        `</div></div><small>${t('mapHint')}</small>`;
      break;
    case 'settings':
      h = settingsPanel(prefs);
      break;
    case 'pin':
      opt = subpage('FIELD NOTES');
      h =
        `<p>${coords(p)}</p><input id="memo" maxlength="64" aria-label="${t('note')}" placeholder="${t('noteHint')}">` +
        row('record', t('record'));
      break;
    case 'help':
      opt = subpage('CONTROLS');
      h = `<h3>${t('walk')}</h3><p>${['move', 'view', 'interact', 'open', 'pages', 'mark', 'hide'].map((k) => t(k)).join('<br>')}</p>
        <p>${t('routeHint')} ${t('keyConflict')}</p><p>${t('localOnly')}</p>`;
      break;
  }
  if (!stored) sheet.dataset.saveError = 'true';
  const [title, caption] = opt.heading ?? tabs[id];
  menu.render({
    id,
    html: id === 'settings' ? h : '<div class="vale">' + h + '</div>',
    info: t(stored ? 'prototype' : 'saveUnavailable'),
    animate: !prefs.quiet,
    ...opt,
    heading: [title, language() === 'en' ? '' : caption],
  });
  // The shared menu scrolls its body independently. A page owns its live region
  // so delayed file reads cannot update a different page after navigation.
  sheet.querySelector('.vale-feedback')?.remove();
  const feedback = $('#file-status') ?? document.createElement('div');
  feedback.className = 'vale-feedback';
  feedback.setAttribute('role', 'status');
  $('#body-panel').after(feedback);
  if (id === 'profile') portrait();
  if (id === 'settings') {
    localizeSettings(sheet, Object.keys(lightNames), prefs.music);
    showAudioStatus();
    syncDaylight();
  }
  if (id === 'skills') {
    editShortcuts(sheet, chosen);
    sheet
      .querySelector('[data-action="choose' + chosen + '"]')
      .setAttribute('aria-current', 'true');
  }
  if (!sheet.open) sheet.showModal();
  if (id === 'pin') $('#memo').focus();
  else if (opt.hasBack) sheet.querySelector('.back').focus({ preventScroll: true });
  else if (Object.hasOwn(tabs, id))
    sheet.querySelector('nav [data-action="' + id + '"]').focus({ preventScroll: true });
}
function warp(o) {
  if (!canStand(o.x, o.y)) return notify('blocked');
  Object.assign(p, { x: o.x, y: o.y, yaw: o.yaw ?? 0 });
  const adjusted = relocate(p);
  first = o.first ?? false;
  pitch = o.pitch ?? 0.19;
  zoom = o.zoom ?? 3.45;
  facing = Math.PI - p.yaw;
  vy = jump = motion = remainder = 0;
  posed = false;
  clearPreview();
  rig.resetContacts?.();
  ground = scene.userData.ground(p.x, p.y);
  keys.clear();
  sheet.close();
  radar();
  if (adjusted) notify('relocated');
  save();
}
function syncDaylight() {
  const group = $('#daylight');
  const stamp = $('#tower-stamp');
  const sky = light.describe();
  stamp.textContent = sky.domeTime + ' JST';
  stamp.title = sky.iso;
  group.style.setProperty('--choice', Object.keys(lightNames).indexOf(daylight));
  for (const button of group.children)
    button.setAttribute('aria-pressed', String(button.dataset.action === 'light-' + daylight));
}
async function act(a) {
  if (replacing) return;
  if (a === 'language-en' || a === 'language-zh') {
    const next = a.slice(9);
    if (next === language()) return;
    prefs.language = setLanguage(next);
    localizePage();
    localizeBar();
    status();
    $('#zb-title').textContent = t(zone);
    if (currentNotice) $('#notice').textContent = currentNotice();
    for (const [i, dot] of dots.entries()) dot.title = stopName(stops[i][0]);
    updatePrompt(near);
    $('#coords-text').textContent = coords(p);
    $('#readout').textContent = '';
    panel('settings');
    sheet.querySelector('[data-action="' + a + '"]').focus({ preventScroll: true });
    save();
    return;
  }
  if (a.startsWith('light-')) {
    const next = a.slice(6);
    if (!Object.hasOwn(lightNames, next)) return;
    if (next !== daylight) {
      light.setDaylight(next);
      audio.locate(p.y, light.mood() === 'night');
      checkGL = true;
      repaint.light = true;
    }
    daylight = prefs.daylight = next;
    syncDaylight();
    save();
    // A test link overrides the preference only until an explicit choice.
    if (new URLSearchParams(location.search).has('light')) {
      const url = new URL(location.href);
      url.searchParams.delete('light');
      history.replaceState(history.state, '', url);
    }
    return;
  }
  if (Object.hasOwn(tabs, a)) return panel(a);
  if (a === 'close') return sheet.close();
  if (a === 'back') return panel(lastTab);
  if (a === 'tools') return panel('journal');
  if (['help', 'pin', 'files'].includes(a)) return panel(a);
  if (a === 'rename') {
    const handle = $('#vale-name').value.trim();
    if (!/^[\p{L}\p{N} _.-]{1,18}$/u.test(handle)) {
      $('#file-status').textContent = t('renameInvalid');
      return;
    }
    player.handle = handle;
    status();
    const message = $('#file-status');
    message.textContent = (await save({ verify: true }))
      ? t('renameSaved')
      : problem
        ? saveText(problem)
        : t('renameTemporary');
    return;
  }
  if (a === 'import') return $('#load-save').click();
  if (a === 'undo') return load(slot.previous);
  if (a === 'recover') return load(slot.recovery);
  if (a === 'retry-save') {
    stored = true;
    if (await save({ verify: true })) {
      problem = undefined;
      delete sheet.dataset.saveError;
      if ($('#file-status')) panel('files');
    }
    return;
  }
  if (a === 'equip') {
    outfit(s, pending);
    rig.equip(eq);
    save();
    return panel('storage');
  }
  if (a === 'record') {
    if (p.pins.length >= 1000) return alert(t('pinFull'));
    const { x, y, yaw } = p;
    p.pins.unshift({
      x,
      y,
      yaw,
      pitch,
      first,
      zoom,
      note: $('#memo').value.trim(),
    });
    save();
    return panel('journal');
  }
  if (a.startsWith('pin')) return warp(p.pins[Number(a.slice(3))]);
  if (a.startsWith('go-')) {
    const [id, , x, y] = stops.find((k) => k[0] === a.slice(3));
    if (s.world_flags[id])
      warp({ x: x * 0.53, y: id === 'gate' ? -33 : y, yaw: (Math.sign(x) * Math.PI) / 2 });
    return;
  }
  if (a === 'export' || a === 'export-previous' || a === 'export-recovery') {
    if (!exportSave(a)) notify(exportFailure);
    else {
      const status = $('.vale-feedback');
      if (status?.textContent === t('exportError')) status.textContent = '';
      // An immediate retry can succeed while the HUD still announces the previous failure.
      if (currentNotice === exportFailure) {
        clearTimeout(noticeTimer);
        currentNotice = undefined;
        const notice = $('#notice');
        notice.classList.remove('visible');
        notice.textContent = '';
      }
    }
    return;
  }
  if (a === 'home' || a === 'tower') {
    if (a === 'home') prefs.skip = false;
    if (!(await save({ verify: true }))) {
      notify(() => saveText(problem || 'write'));
      return;
    }
    if (a === 'home') location.reload();
    else {
      const path = language() === 'en' ? '../../en/' : '../../';
      location.assign(new URL(path + '?floor=32#d-code', import.meta.url));
    }
    return;
  }
  if (a.startsWith('choose')) {
    chosen = Number(a.slice(-1));
    panel('skills');
    sheet.querySelector('[data-action="' + a + '"]').focus({ preventScroll: true });
    return;
  }
  if (a.startsWith('preview')) {
    clearPreview();
    sheet.close();
    return skill(Number(a.slice(-1)));
  }
  if (a === 'toggle-muted') {
    if (soundBusy) return;
    if (prefs.muted) {
      soundBusy = true;
      const enabled = await audio.enable(prefs);
      soundBusy = false;
      if (!enabled) {
        const note = $('#mute-note');
        if (note) note.textContent = t('soundError');
        return;
      }
      prefs.muted = false;
    } else {
      prefs.muted = true;
      audio.close();
    }
    showAudioStatus();
    syncSettings(sheet, prefs);
    return;
  }
  if (a.startsWith('quality-') || a.startsWith('toggle-')) {
    if (a.startsWith('quality-')) prefs.quality = a.slice(8);
    else prefs[a.slice(7)] = !prefs[a.slice(7)];
    resize();
    save();
    return syncSettings(sheet, prefs);
  }
  if (a === 'eat') {
    if (count(s, 'pear')) audio.ring();
    notify(tradeKey(trade(s, 'eat')));
    status();
    sheet.close();
  }
  if (['sword', 'rapier'].includes(a)) {
    pending = a;
    return panel('equipment');
  }
  save();
}
async function load(raw, source) {
  const message = $('#file-status');
  if (!message || replacing) return;
  let next;
  try {
    next = preview(raw, source);
    next.exportJSON();
  } catch {
    message.textContent = saveText('invalid');
    return;
  }
  const question = saveText(slot.issue === 'corrupt' ? 'recoverCompare' : 'compare', {
    current: summary(slot),
    next: summary(next),
  });
  if (!confirm((next.isolated ? saveText('isolated') + '\n' : '') + question)) return;
  snapshot();
  replacing = sheet.inert = true;
  try {
    try {
      await slot.replace(next);
    } catch (error) {
      if (error.message === 'recoverFirst') {
        message.textContent = saveText('recoverFirst');
        replacing = sheet.inert = false;
        return;
      }
      if (error.message !== 'capacity') throw error;
      const oldest = summary(preview(error.oldest, 'database'));
      if (!confirm(saveText('discardOldest', { oldest }))) {
        message.textContent = saveText('capacity');
        replacing = sheet.inert = false;
        return;
      }
      await slot.replace(next, { discardOldest: error.oldest });
    }
    location.reload();
  } catch (error) {
    replacing = sheet.inert = false;
    saveFailure(error.message);
  }
}
$('#load-save').onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  const message = $('#file-status');
  if (!file || !message) return;
  try {
    if (file.size > fileLimit) throw Error('size');
    const raw = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer());
    // M5 only exported Vale032.json. Treat ambiguous names, including a
    // browser's "save.sao (1).json", as a separate character by default.
    const legacyName = /^Vale032(?: ?\(\d+\)| \d+|-\d+)?\.json$/i.test(file.name);
    if (message.isConnected) await load(raw, legacyName ? 'file' : 'portable');
  } catch {
    message.textContent = saveText('invalid');
  }
};
function interact() {
  radar();
  if (!near) return;
  const [id] = near;
  if (id === 'gate') return panel('map');
  if (id === 'flower' && count(s, 'herb')) return notify('alreadyHerb');
  if (id === 'pear' && !count(s, 'herb')) return notify('needHerb');
  audio.ring();
  notify(['flower', 'pear'].includes(id) ? tradeKey(trade(s, id)) : 'desc_' + id);
  save();
}
const effect = new T.Mesh(
  new T.TorusGeometry(0.88, 0.021, 6, 56, 3.5),
  new T.MeshBasicMaterial({ transparent: true }),
);
scene.add(effect);
effect.visible = false;
function clearPreview() {
  if (!until) return;
  until = 0;
  effect.visible = false;
  $('#skill-bar').classList.remove('busy');
  highlight(null);
}
function skill(i) {
  if (time < until) return;
  const [, , angle, ms, , color] = lessons[i];
  until = time + ms / 1000;
  $('#skill-bar').classList.add('busy');
  highlight(i);
  notify('previewZone', () => ({ skill: skillName(i) }));
  effect.material.color.set(color);
  effect.rotation.set(Math.PI / 2, (angle * Math.PI) / 180, -p.yaw);
  effect.position.set(p.x, ground + jump + 1, -p.y);
  effect.visible = !prefs.quiet;
}
function wrapYaw(angle) {
  return Math.abs(angle) <= Math.PI ? angle : Math.atan2(Math.sin(angle), Math.cos(angle));
}
function controls() {
  sheet.addEventListener('input', (e) => {
    if (e.target.dataset.level) {
      prefs[e.target.dataset.level] = Number(e.target.value);
      paintVolume(e.target);
      audio.adjust(prefs);
      showAudioStatus();
      save();
    }
  });
  sheet.addEventListener('cancel', (e) => {
    if (replacing) return e.preventDefault();
    if (!Object.hasOwn(tabs, sheet.dataset.page)) {
      e.preventDefault();
      panel(lastTab);
    }
  });
  let overlaps = keys.conflicts().join();
  sheet.addEventListener('close', () => {
    const next = keys.conflicts().join();
    if (ready && next && next !== overlaps) notify('keyConflict');
    overlaps = next;
  });
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-action]');
    if (ready && a) act(a.dataset.action);
  });
  $('#interact-prompt').onclick = interact;
  $('#jump').onclick = () => {
    if (!jump) vy = 4;
  };
  addEventListener('keydown', (e) => {
    if (!ready || replacing || document.hidden) return;
    const cmd = keys.press(e, sheet.open ? sheet.dataset.page : null);
    if (!cmd) return;
    const { action } = cmd;
    if (action === 'skill') skill(cmd.slot);
    else if (action === 'menu') panel(lastTab);
    else if (action === 'pin' || Object.hasOwn(tabs, action)) panel(action);
    else if (action === 'interact') interact();
    else if (action === 'hud') hud.hidden = !hud.hidden;
    else if (action === 'view') {
      first = !first;
      pitch = first ? 0 : 0.19;
    } else if (action === 'jump') {
      if (!jump) vy = 4;
    } else act(action);
  });
  addEventListener('keyup', (e) => {
    if (keys.release(e) && ready) save();
  });
  function suspend() {
    remainder = 0;
    keys.clear();
    drag = null;
    save();
  }
  addEventListener('blur', suspend);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) suspend();
    audio.pause(document.hidden);
  });
  canvas.oncontextmenu = (e) => e.preventDefault();
  canvas.onpointerdown = (e) => {
    if (ready) {
      drag = e;
      canvas.setPointerCapture(e.pointerId);
    }
  };
  canvas.onlostpointercapture = () => (drag = null);
  canvas.onpointermove = (e) => {
    if (!drag) return;
    if (drag.button === 2) {
      if (e.clientY - drag.clientY >= 54) {
        drag = null;
        panel(lastTab);
      }
      return;
    }
    p.yaw = wrapYaw(p.yaw + (e.clientX - drag.clientX) * 0.005);
    pitch = clamp(pitch + (e.clientY - drag.clientY) * 0.004, -0.8, 1.21);
    drag = e;
  };
  canvas.onwheel = (e) => {
    zoom = clamp(zoom + e.deltaY * 0.005, 1.2, 5.2);
  };
}
const dots = stops.map(([id]) => {
  const d = document.createElement('span');
  d.className = 'radar-blip';
  d.title = stopName(id);
  $('#sao-radar').append(d);
  return d;
});
function updatePrompt(next) {
  const prompt = $('#interact-prompt');
  prompt.disabled = !next;
  prompt.classList.toggle('show', !!next);
  const id = next?.[0];
  prompt.textContent = id
    ? t('prompt', {
        name: stopName(id),
        action: t({ flower: 'gather', pear: 'roast', gate: 'map' }[id] ?? 'inspect'),
      })
    : '';
}
// Keep the map geometry fixed. Pan its SVG viewport instead of parsing a new map as we move.
const radarPlan = $('#radar-plan');
radarPlan.innerHTML = radarBase(0, 0);
let radarX, radarY, radarYaw;
function radar() {
  region();
  if (radarYaw !== p.yaw) {
    $('#radar-player').style.transform = 'translate(-50%,-50%) rotate(' + p.yaw + 'rad)';
    radarYaw = p.yaw;
  }
  if (radarX === p.x && radarY === p.y) return;
  radarX = p.x;
  radarY = p.y;
  radarPlan.setAttribute('viewBox', 2.2 * p.x + ' ' + -2.2 * p.y + ' 100 100');
  let closest = Infinity,
    next = null;
  stops.forEach((a, i) => {
    const [id, , x, y] = a,
      dx = x - p.x,
      dy = y - p.y,
      d = Math.hypot(dx, dy),
      dot = dots[i];
    if (dot.hidden !== d > 20) dot.hidden = d > 20;
    if (!dot.hidden) {
      dot.style.left = 50 + dx * 2.2 + '%';
      dot.style.top = 50 - dy * 2.2 + '%';
    }
    const shop = id === 'flower' || id === 'pear';
    if (d < (shop ? 3.75 : 4.5) && !s.world_flags[id]) {
      s.world_flags[id] = true;
      notify('arrived', () => ({ name: stopName(id) }));
      save();
    }
    if (d < (shop ? 2.25 : 2.65) && d < closest) {
      closest = d;
      next = a;
    }
  });
  if (near !== next) {
    updatePrompt(next);
    near = next;
  }
  $('#coords-text').textContent = coords(p);
}
let facing = Math.PI - p.yaw,
  motion = 0,
  currentPace = 0;
const timer = new T.Timer();
timer.connect(document);
const marker = new T.Vector3();
const cursor = $('#cursor');
const physicsStep = 1 / 120;
let remainder = 0;
let posed = false;
const repaint = { resize: false, light: false, portrait: false };
let animation,
  frames = 0,
  interval = 0,
  lastRadar = -1;
const shadow = new T.Mesh(
  new T.CircleGeometry(0.31, 32),
  new T.MeshBasicMaterial({ color: 0x1d1820, transparent: true, opacity: 0.32 }),
);
shadow.rotation.x = -Math.PI / 2;
scene.add(shadow);
function movePlayer(held, dt) {
  p.yaw = wrapYaw(p.yaw + (held('lookRight') - held('lookLeft')) * dt * 2);
  pitch = clamp(pitch + (held('lookDown') - held('lookUp')) * dt, -0.8, 1.21);
  const x = p.x,
    y = p.y,
    c = Math.cos(p.yaw),
    b = Math.sin(p.yaw);
  const w = held('forward') - held('backward'),
    a = held('right') - held('left'),
    run = held('sprint');
  const speed = held('walk') ? 1.65 : run ? 8.4 : 4.6;
  const desired = Math.PI - p.yaw - Math.atan2(a, w);
  if (w || a) {
    const angle = Math.atan2(Math.sin(desired - facing), Math.cos(desired - facing));
    // Keep quick reversals within a planted pivot, even after a slow frame.
    facing += clamp(angle * (1 - Math.exp(-dt * 23)), -dt * 13, dt * 13);
    // Push off from the nearer supporting leg. Start the stride with a short
    // weight transfer instead of warping from idle into a mid-air running pose.
    if (motion < 0.001) {
      const halfStep = Math.round(phase / Math.PI - 0.18);
      phase = (halfStep + 0.18) * Math.PI;
    }
    const pace = Math.min(0.6, speed / 6);
    const drive = Math.min(1, motion / pace + 7.5 * dt);
    const step = dt * speed * drive * Math.max(0, Math.cos(desired - facing));
    // Follow the requested heading on sharp reversals, avoiding cumulative side drift.
    const travel =
      Math.abs(angle) > 0.14 || (!held('lookLeft') && !held('lookRight')) ? desired : facing;
    advance(p, Math.sin(travel) * step, -Math.cos(travel) * step);
  }
  const dist = Math.hypot(x - p.x, y - p.y);
  phase += (dist * 2 * Math.PI) / (speed === 1.65 ? 1.32 : run ? 3.32 : 2.75);
  if (jump || vy > 0) {
    // Integrate constant gravity over the entire step, independent of refresh rate.
    jump = Math.max(0, jump + (vy - 5 * dt) * dt);
    if (jump < 1e-8) jump = 0;
    vy = jump ? vy - 10 * dt : 0;
  }
  const desiredMotion = dist > 0.0001 ? Math.min(0.6, speed / 6) : 0;
  motion += Math.min(
    4.2 * dt,
    (desiredMotion - motion) * (1 - Math.exp(-dt * (desiredMotion ? 18 : 10))),
  );
  if (dist > 0.0001) currentPace = speed;
  const height = scene.userData.ground;
  let floor =
    (height(p.x + 0.16 * c, p.y - 0.16 * b) + height(p.x - 0.16 * c, p.y + 0.16 * b)) * 0.5;
  // Lift the centre of mass in advance of the leading boot and keep it up
  // until the trailing boot clears the bay sill, independently of camera yaw.
  const bay = Math.abs(p.y - 69) < 4 && Math.abs(Math.abs(p.x) - 4.19) < 1;
  if (bay) {
    const edge = Math.abs(Math.abs(p.x) - 4.19);
    const ramp = clamp((0.67 - edge) / 0.34, 0, 1);
    const rise = ramp * ramp * (3 - 2 * ramp);
    floor = Math.max(floor, rise * 0.18);
  }
  ground += (floor - ground) * (1 - Math.exp(-dt * 22));
  if (bay) ground = Math.max(ground, floor);
}
function frame(now) {
  if (stopped) return;
  if (ready) animation = requestAnimationFrame(frame);
  timer.update(now);
  if (!document.hidden && (repaint.resize || repaint.light || repaint.portrait)) flushDisplay();
  if (sheet.open || document.hidden) {
    remainder = 0;
    interval = now;
    frames = 0;
    return;
  }
  const dt = Math.max(0, Math.min(0.05, timer.getDelta()));
  time += dt;
  // At most six physics steps per frame. Carry sub-step time between visible frames only.
  remainder += dt;
  const stepped = remainder + 1e-10 >= physicsStep;
  while (remainder + 1e-10 >= physicsStep) {
    movePlayer(keys.held, physicsStep);
    remainder -= physicsStep;
  }
  const b = Math.sin(p.yaw),
    c = Math.cos(p.yaw);
  rig.group.position.set(p.x, ground + jump, -p.y);
  rig.group.rotation.y = facing;
  // A render between physics ticks must preserve the supporting foot during a pivot.
  // The initial frame and a warp always need a fresh pose, even at zero delta.
  if (stepped || !posed) {
    posed = true;
    rig.updatePose({
      speed: motion,
      time,
      walkPhase: phase,
      turnBank: 0,
      jump,
      velocity: currentPace,
    });
    if (!jump) rig.followGround(scene.userData.surface);
  }
  shadow.position.set(p.x, ground + 0.01, -p.y);
  shadow.material.opacity = 0.19 * (1 - jump);
  const look = first ? 1.62 : 1.24;
  // Sweep a narrow fan so the camera starts retracting before the central
  // ray enters a corner. Never ease through an obstruction on the main ray.
  const slope = Math.tan(pitch);
  function clearance(angle, limit) {
    const dx = Math.sin(angle),
      dy = Math.cos(angle);
    const max = slope < 0 ? Math.min(limit, (look + jump - 0.27) / -slope) : limit;
    const samples = Math.ceil(max / 0.08);
    for (let i = 1; i <= samples; i++) {
      const t = (max * i) / samples;
      const x = p.x - dx * t,
        y = p.y - dy * t;
      const h = look + jump + ground + slope * t;
      // High orbits must stay below the arch and the lookout roof. The
      // horizontal clearance alone cannot detect these overhead surfaces.
      if (
        !canTraverse(x, y, 0.13) ||
        (Math.abs(y + 34.85) < 1.02 && h > 5.95 - 0.2 * x * x) ||
        (Math.abs(y - 69) < 4.4 && Math.abs(x) > 3.53 && h > 2.43)
      )
        return (max * (i - 1)) / samples;
    }
    return max;
  }
  let length = first ? 0 : clearance(p.yaw, zoom);
  if (!first && length > 0.75) {
    for (let offset = 0.055; offset < 0.56; offset += 0.055) {
      const margin = offset * zoom * 1.85;
      if (margin >= length) break;
      length = Math.min(length, clearance(p.yaw + offset, length - margin) + margin);
      if (margin >= length) break;
      length = Math.min(length, clearance(p.yaw - offset, length - margin) + margin);
    }
  }
  boom = length < boom ? length : boom + (length - boom) * (1 - Math.exp(-dt * 9));
  length = boom;
  rig.group.visible = length > 0.75;
  // Ease into first person near a wall, but preserve an intentional close zoom.
  coverage.value = T.MathUtils.smoothstep(length, 0.75, Math.min(zoom, 1.72));
  cursor.hidden = !rig.group.visible;
  cursor.style.opacity = String(coverage.value);
  cam.position.set(
    p.x - b * length,
    look + ground + jump + length * Math.tan(pitch),
    -p.y + c * length,
  );
  cam.lookAt(cam.position.x + b, cam.position.y - Math.tan(pitch), cam.position.z - c);
  marker.set(p.x, ground + jump + 1.98, -p.y);
  cam.updateMatrixWorld();
  marker.project(cam);
  cursor.style.transform =
    'translate(-50%,-50%) translate(' +
    ((marker.x + 1) * innerWidth) / 2 +
    'px,' +
    ((1 - marker.y) * innerHeight) / 2 +
    'px) rotate(45deg)';
  light(p.y, prefs.quiet ? 0 : time);
  audio.locate(p.y, light.mood() === 'night');
  playerShade.update();
  if (until) {
    const el = $('#skill-bar .lit');
    if (el) el.dataset.seconds = (until - time).toFixed(1);
  }
  if (until && time >= until) clearPreview();
  effect.material.opacity = clamp((until - time) * 1.2, 0, 1);
  if (time - lastRadar > 0.085) {
    radar();
    lastRadar = time;
  }
  frames++;
  if (!interval) interval = now;
  if (now - interval >= 1000) {
    if (prefs.show)
      $('#readout').textContent = t('readout', {
        fps: Math.round((1000 * frames) / (now - interval)),
        coords: coords(p),
        angle: Math.round((p.yaw * 180) / Math.PI),
      });
    interval = now;
    frames = 0;
    save();
  }
  draw();
}
function loading(stage, message) {
  if (stopped) return;
  $('#boot').dataset.stage = stage;
  $('#boot-stage').textContent = message;
}
function showFailure(message) {
  if (stopped) return;
  const playing = ready;
  stopPlayback();
  $('#boot').hidden = false;
  $('#boot-stage').textContent = playing ? t('recoverDisplay') : message;
  $('#boot-retry').hidden = false;
  if (playing) {
    const rescue = $('#boot-export');
    const notice = slot.isolated ? ' ' + t('exportPrivacy') : '';
    $('#boot-stage').textContent += notice;
    rescue.hidden = false;
    rescue.onclick = () => {
      $('#boot-stage').textContent = t(exportSave() ? 'checkDownload' : 'exportError') + notice;
    };
    rescue.focus({ preventScroll: true });
  }
}
async function start() {
  renderer = new T.WebGLRenderer({ canvas, antialias: true });
  if (!renderer.extensions.has('EXT_color_buffer_float') &&
      !renderer.extensions.has('EXT_color_buffer_half_float'))
    throw new DisplayError(t('skyRequired'));
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.type = T.PCFShadowMap;
  loading(2, t('bootTerrain'));
  // Start both downloads together. Show the character stage only while it is pending.
  let avatarReady = false;
  const terrain = valley(scene, daylight, () => loading(3, t('bootMaterials')), renderer, cam).then((update) => {
    if (!avatarReady) loading(4, t('bootPlayer'));
    return update;
  });
  const avatar = traveller().then((body) => {
    avatarReady = true;
    return body;
  });
  // Prefilter the sky while the two GLB and landscape requests are in flight.
  const skyTime = document.timeline.currentTime;
  prepareSkylight(scene, renderer);
  [light, rig] = await Promise.all([terrain, avatar]);
  // Even a warm cache must leave the sky prefilter and first shadow pass on separate frames.
  if (!stopped && scene.environment && document.timeline.currentTime === skyTime)
    await new Promise(requestAnimationFrame);
  if (stopped) return;
  loading(5, t('bootLighting'));
  shadeOutfit(rig.group, coverage, light.night);
  scene.add(rig.group);
  playerShade = createPlayerShade(scene, rig);
  rig.equip(eq);
  hud.insertAdjacentHTML('beforeend', '<div id="readout"></div>');
  resize();
  addEventListener('resize', resize);
  const icons = { menu: 'M4 5h16M6 11h12M9 17l3 3 3-3', jump: 'm5 11 7-7 7 7M12 4v12M5 20h14' };
  for (const el of document.querySelectorAll('[data-icon]')) {
    const id = el.dataset.icon;
    el.innerHTML = icons[id]
      ? '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' + icons[id] + '"/></svg>'
      : symbol(id);
  }
  mountBar(skill, (i) => {
    chosen = i ?? 0;
    panel('skills');
  });
  localizeBar();
  const adjusted = relocate(p);
  // Upload the initial scene and compile shaders before accepting movement input.
  ground = scene.userData.ground(p.x, p.y);
  frame(performance.now());
  // Let the GPU finish the first draw without blocking the UI thread.
  const gl = renderer.getContext();
  const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (fence) {
    try {
      gl.flush();
      const deadline = performance.now() + 15000;
      while (!stopped) {
        const result = gl.clientWaitSync(fence, 0, 0);
        if (result === gl.WAIT_FAILED) throw new DisplayError(t('syncError'));
        if (result !== gl.TIMEOUT_EXPIRED) break;
        if (performance.now() >= deadline) throw new DisplayError(t('timeoutError'));
        await new Promise(requestAnimationFrame);
      }
    } finally {
      gl.deleteSync(fence);
    }
  }
  if (stopped) return;
  if (gl.isContextLost?.()) throw new DisplayError(t('contextError'));
  $('#boot').hidden = true;
  if (!prefs.skip) {
    // The shared editable login writes sao_player_id across floors. Edit locally in Files.
    await launchLinkStartLogin({
      floorNumber: 32,
      floorTitle: t('floorName'),
      floorSubtitle: t('subtitle'),
      playerId: player.handle,
      allowCustomId: false,
      muted: true,
    });
    if (stopped) return;
  }
  status();
  hud.inert = false;
  hud.classList.add('visible');
  if (keys.conflicts().length) notify('keyConflict');
  $('#guide').classList.add('visible');
  guideTimer = setTimeout(() => $('#guide').classList.remove('visible'), 18000);
  if (!scene.environment) notify('skyFallback');
  if (adjusted) notify('relocated');
  if (problem) notify(() => (problem ? saveText(problem) : ''));
  timer.reset();
  frames = interval = 0;
  ready = true;
  controls();
  save();
  animation = requestAnimationFrame(frame);
}
function stopPlayback() {
  stopped = true;
  ready = false;
  keys.clear();
  drag = null;
  hud.inert = true;
  if (sheet.open) sheet.close();
  window.removeEventListener('resize', resize);
  cancelAnimationFrame(animation);
  timer.dispose();
  audio.close();
  clearTimeout(guideTimer);
  clearTimeout(noticeTimer);
  clearTimeout(zoneTimer);
}
addEventListener('pagehide', (event) => {
  if (ready) save({ leaving: !event.persisted });
  if (event.persisted) return;
  stopPlayback();
  const freed = new Set();
  function release(resource) {
    if (!resource || freed.has(resource)) return;
    freed.add(resource);
    resource.dispose?.();
  }
  release(light);
  scene.traverse((obj) => {
    release(obj.geometry);
    release(obj.skeleton);
    release(obj.shadow);
    for (const material of [obj.material].flat()) {
      if (!material) continue;
      for (const value of Object.values(material)) if (value?.isTexture) release(value);
      release(material);
    }
  });
  release(scene.userData.reflection);
  release(playerShade);
  release(pipeline);
  release(renderer);
});
canvas.addEventListener('webglcontextlost', () => {
  showFailure(t('contextError'));
});
start().catch((e) => {
  if (stopped) return;
  showFailure(e instanceof DisplayError ? e.message : loadMessage(e));
  console.error(e);
});
