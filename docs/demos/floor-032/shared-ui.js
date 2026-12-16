// AI-assisted · Local adapters for shared menu.js and palette.js (no locale option).
import { symbol, paintVolume } from '../../shared/aincrad-ui/menu.js';
import { readSlot, lessons, bindEditor, highlight } from '../floor-001/palette.js';
import { language, messages, t } from './i18n.js';

export function localizeShell(sheet, tabs) {
  const nav = sheet.querySelector('nav');
  nav.setAttribute('aria-label', t('menu'));
  for (const button of nav.children) {
    const id = button.dataset.action;
    const label = t(id);
    tabs[id][0] = label;
    button.setAttribute('aria-label', label);
    button.querySelector('span').textContent = label;
  }
  for (const id of ['back', 'close'])
    sheet.querySelector('[data-action=' + id + ']').setAttribute('aria-label', t(id));
}

// Only replace direct label nodes, retaining shared icons, sliders and switch semantics.
function label(element, key) {
  const text = [...element.childNodes].find((n) => n.nodeType === 3 && n.data.trim());
  if (text) text.data = t(key);
  if (element.hasAttribute('aria-label')) element.setAttribute('aria-label', t(key));
}
export function localizeSettings(sheet, lights, music) {
  const root = sheet.querySelector('.ac-settings');
  root.setAttribute('aria-label', t('preferences'));
  const login = root.querySelector('[data-action="home"]');
  login.insertAdjacentHTML(
    'afterend',
    '<button type="button" data-action="tower">' + symbol('home') + t('tower') + '</button>',
  );
  login.innerHTML = symbol('seal') + t('home');
  const quality = root.querySelector('.ac-choice');
  quality.setAttribute('aria-label', t('quality'));
  label(quality.parentElement, 'quality');
  for (const button of root.querySelectorAll('[data-action]'))
    label(button, button.dataset.action.replace(/^(toggle|quality)-/, ''));
  const volume = root.querySelector('.ac-audio');
  // Keep the native range, icon and output structure of the shared audio controls.
  const musicLine = volume.querySelector('[data-level=ambient]').parentElement.cloneNode(true);
  musicLine.querySelector('path').setAttribute(
    'd', 'M9 17V5l12-3v12M9 17a3.5 2.8 0 1 1-7 0 3.5 2.8 0 0 1 7 0M21 14a3.5 2.8 0 1 1-7 0 3.5 2.8 0 0 1 7 0',
  );
  const slider = musicLine.querySelector('input');
  slider.dataset.level = 'music';
  slider.value = music;
  paintVolume(slider);
  volume.append(musicLine);
  const mute = volume.querySelector('[data-action=toggle-muted]');
  mute.setAttribute('aria-label', t('muted'));
  mute.setAttribute('aria-describedby', 'mute-note');
  mute.insertAdjacentHTML('afterbegin', '<span id="mute-note">' + t('volumeHint') + '</span>');
  for (const slider of volume.querySelectorAll('[data-level]')) {
    const id = slider.dataset.level;
    slider.setAttribute('aria-label', t(id));
    slider.setAttribute('aria-describedby', 'mute-note');
    label(slider.parentElement, id);
  }
  // Keep quality as the first .ac-choice for syncSettings().
  function choices(icon, key, id, items) {
    return (
      '<div class="ac-line">' +
      symbol(icon) +
      (id === 'daylight'
        ? '<span>' + t(key) + '<small id="tower-stamp"></small></span>'
        : t(key)) +
      '<div class="ac-choice" id="' +
      id +
      '" role="group" aria-label="' +
      t(key) +
      '">' +
      items.join('') +
      '</div></div>'
    );
  }
  const lightButtons = lights.map(
    (id) => '<button type="button" data-action="light-' + id + '">' + t(id) + '</button>',
  );
  const languageButtons = ['zh', 'en'].map(
    (id) =>
      '<button type="button" lang="' +
      (id === 'zh' ? 'zh-Hant' : 'en') +
      '" data-action="language-' +
      id +
      '" aria-pressed="' +
      (language() === id) +
      '">' +
      t('language_' + id) +
      '</button>',
  );
  quality.parentElement.insertAdjacentHTML(
    'afterend',
    choices('ambient', 'lighting', 'daylight', lightButtons) +
      choices('seal', 'language', 'language', languageButtons),
  );
  const sync = root.querySelector('[data-action="light-sync"]');
  sync.title = t('syncHint');
  sync.setAttribute('aria-description', sync.title);
  root.querySelector('#language').style.setProperty('--choice', language() === 'en' ? 1 : 0);
}

export const skillName = (id) => t(id == null ? 'skillEmpty' : 'skill' + id);
const bar = () => document.getElementById('skill-bar');
const keyOf = (button) => button.getAttribute('aria-keyshortcuts');
export function shortcuts() {
  return [...bar().children]
    .map((button) => {
      const key = keyOf(button);
      return key + ' ' + skillName(readSlot(key));
    })
    .join('　');
}
export function localizeBar() {
  const group = bar();
  group.setAttribute('aria-label', t('skillBar'));
  group.dataset.busy = t('previewBusy');
  for (const button of group.children) {
    const key = keyOf(button);
    const skill = skillName(readSlot(key));
    button.querySelector('span').textContent = skill;
    button.setAttribute('aria-label', key + '　' + skill);
    button.title = t('manage', { skill, key });
  }
}

// palette.js supplies localized confirmation text only, not structured action metadata.
// Translate only the module's fixed prompts. Keep the original if its format changes.
function confirmation(title, body, chosen) {
  if (language() === 'zh') return title + '\n' + body;
  const key = title.match(/\[(.)\]/)?.[1];
  const previous = body.match(/\[(.)\]/)?.[1];
  const replaced = lessons.findIndex(([, zh]) => body.includes(zh));
  const skill = skillName(chosen);
  if (title === '解除' + lessons[chosen][1] + '？')
    return t('clearSlot', { skill }) + '\n' + t('reassign');
  if (!key) return title + '\n' + body;
  const detail =
    replaced < 0
      ? t('useSlot')
      : previous
        ? t('swapSlot', { skill: skillName(replaced), key: previous })
        : t('replaceSlot', { skill: skillName(replaced) });
  return t('assignSlot', { skill, key }) + '\n' + detail;
}

// Floor 1 reads all three slots once and writes the whole palette on each edit.
// A stale market tab must not overwrite another tab's more recent configuration.
function storedPalette() {
  try {
    return localStorage.getItem('f001.palette.v1');
  } catch {
    return undefined;
  }
}
let paletteAtLoad = storedPalette();

export function editShortcuts(sheet, chosen) {
  const editor = sheet.querySelector('#slot-editor');
  const status = sheet.querySelector('#assignment');
  function current() {
    if (storedPalette() === paletteAtLoad) return true;
    for (const control of editor.querySelectorAll('select, button')) control.disabled = true;
    status.textContent = t('slotStale');
    return false;
  }
  for (const type of ['change', 'click', 'drop'])
    editor.addEventListener(type, (event) => {
      if (current()) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    }, true);
  bindEditor(
    sheet,
    () => chosen,
    (title, body, ok) => {
      if (confirm(confirmation(title, body, chosen)) && current()) ok();
    },
    () => highlight(null),
  );

  function sync() {
    localizeBar();
    let assigned;
    for (const button of editor.querySelectorAll('[data-bind]')) {
      const n = Number(button.dataset.bind) + 1;
      const select = button.nextElementSibling;
      const key = select.value;
      const skill = skillName(readSlot(key));
      button.textContent = skill;
      button.title = t('slotAction');
      button.setAttribute('aria-label', t('slotLabel', { n, skill }));
      select.setAttribute('aria-label', t('slotKey', { n }));
      if (readSlot(key) === chosen) assigned = key;
      for (const option of select.options) option.disabled = 'VRHP'.includes(option.value);
    }
    sheet.querySelector('#binding').textContent = assigned
      ? t('assigned', { key: assigned })
      : t('notAssigned');
    const saved = status.textContent.startsWith('已更新');
    if (saved) paletteAtLoad = storedPalette();
    status.textContent = saved
      ? t('slotChanged')
      : status.textContent === messages.slotTemporary.name_zh
        ? t('slotTemporary')
        : t('slotHint');
  }
  // The shared editor rebuilds the slot nodes on commits (including drops).
  // Run after its handlers. A cancelled confirmation leaves the controls untouched.
  for (const type of ['change', 'click', 'drop'])
    editor.addEventListener(type, (event) => {
      const target = event.target.closest('[data-bind],[data-remap]');
      if (!target || editor.contains(target)) return;
      sync();
      const attr = target.hasAttribute('data-remap') ? 'data-remap' : 'data-bind';
      editor
        .querySelector('[' + attr + '="' + target.getAttribute(attr) + '"]')
        ?.focus({ preventScroll: true });
    });
  sync();
  current();
}
