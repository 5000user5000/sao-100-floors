// Shared HUD frame (part of S36): the frame around the status layer and the touch controls of the floor-024 look.
// The round icon buttons on the top right, the hero name box and place box on the top left, the quest box on the
// bottom left, the key help on the bottom right, the round attack, skill, dodge and guard buttons, the joystick, the
// party switch, the interact button, the minimap button, the SAO menu window and the guard against accidental zoom.
// Nothing here knows a floor: names, buttons, keys, skills and colours come from `config`.
// It builds plain nodes with the ids of floor 24 (#hero, #stick, #combat …) and the class `hf`; frame.css styles them.
// docs/shared/aincrad-hud stays separate: with <html data-hud="shared"> frame.css hides the parts it replaces.

export const FRAME_VERSION = '0.1.0';
export const DEFAULT_KEYS = {dash:'Q',main:'E',guard:'R',burst:'T'};
export const DEFAULT_FRAME_LABELS = {attack:'攻擊',dodge:'閃避',combo:'連擊',hero:'切換主角',minimap:'開啟全層地圖',locked:'未學'};
// What each round thumb button sends. guard is held; the others fire once.
export const THUMB_EVENTS = {attack:'combat.attack',dodge:'move.sprint',dash:'combat.dash',main:'combat.skill',burst:'combat.burst'};
const SKILL_SLOTS = ['dash','main','guard','burst'];

const esc = s => String(s ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const svg = icon => `<svg viewBox="0 0 24 24">${String(icon ?? '').startsWith('<') ? icon : `<path d="${esc(icon)}"/>`}</svg>`;

// One round button of the top-right row. `toggle` makes it a switch with a hidden real button inside a label, as the
// sound switch of floor 24; `solo` hides it while the shared touch HUD is on.
export function buttonMarkup(b) {
  const cls = 'round'+(b.solo ? ' hf-solo' : '');
  if (b.toggle) return `<label class="${cls}">${svg(b.icon)}<button id="${esc(b.id)}" aria-pressed="${b.pressed === false ? 'false' : 'true'}">${esc(b.pressed === false ? b.toggle[1] : b.toggle[0])}</button></label>`;
  if (b.href) return `<a class="${cls}" id="${esc(b.id)}" href="${esc(b.href)}" aria-label="${esc(b.label)}">${svg(b.icon)}</a>`;
  return `<button class="${cls}" id="${esc(b.id)}" aria-label="${esc(b.label)}"${b.pressed !== undefined ? ` aria-pressed="${b.pressed}"` : ''}>${svg(b.icon)}</button>`;
}

// The markup of the whole frame, in the order floor 24 had it. Pure, so it is tested in node.
export function frameMarkup(config = {}) {
  const labels = {...DEFAULT_FRAME_LABELS,...config.labels}, keys = {...DEFAULT_KEYS,...config.keys};
  const slots = (config.slots ?? []).map(id => `<div id="${esc(id)}"></div>`).join('');
  const extra = (config.asideButtons ?? []).map(b => `<button hidden id="${esc(b.id)}">${esc(b.text)}</button>`).join('');
  const cell = slot => `<button data-act="${slot}"><kbd>${esc(keys[slot])}</kbd><span></span><b></b></button>`;
  return {
    main:`<div id="stick" class="hf"><i></i></div>`
      +`<header class="hf"><button id="hero" title="${esc(labels.hero)}">${esc(config.hero)}</button><h1>${esc(config.place)}</h1>`
      +`<div hidden id="lv"><b></b><i></i><small></small></div><div hidden id="hp"><span>HP</span><i></i><b></b></div><div hidden id="fx" role="status" aria-label="狀態效果"></div></header>`
      +`<nav class="hf">${(config.buttons ?? []).map(buttonMarkup).join('')}</nav>`
      +`<aside class="hf"><strong>${esc(config.title)}</strong>${slots}<div id="summary"></div><div id="heroMessage" role="status"></div>${extra}</aside>`
      +`<div id="foes" class="hf"></div><div id="hits" class="hf"></div><div hidden id="combo" class="hf"><b></b>${esc(labels.combo)}<i></i></div>`
      +`<div hidden id="combat" class="hf">${SKILL_SLOTS.map(cell).join('')}<button data-act="attack">${esc(labels.attack)}</button><button data-act="dodge">${esc(labels.dodge)}</button></div>`
      +`<div hidden id="skillName" class="hf"></div><div hidden id="quick" class="hf"><b></b></div>`
      +`<button hidden id="inspect" class="hf"></button><output class="hf" aria-live="polite">${esc(config.loading)}</output>`,
    minimap:`<button id="minimap" class="hf" aria-label="${esc(labels.minimap)}"></button>`
  };
}

// The text over a skill button: the seconds left, the energy, or a lock.
export function skillCell({left,seconds,locked,full}, labels = DEFAULT_FRAME_LABELS) {
  return {over:locked ? labels.locked : left ? String(seconds) : full < 1 ? Math.floor(full*100)+'%' : '',
    left:locked ? 1 : full === undefined ? left : 1-full, ready:full === 1 && !locked, locked:Boolean(locked)};
}
// The next hero for the switch button: the first one not playing.
export const nextHero = party => party?.find(p => !p.active);

const place = (doc, html, before) => {
  const box = doc.createElement('template');
  box.innerHTML = html;
  const anchor = typeof before === 'string' ? doc.querySelector(before) : before;
  if (anchor) anchor.before(box.content); else doc.body.append(box.content);
};

/** Builds the frame once; a second call finds the nodes already there. Returns the nodes by name.
 *  `build: false` only finds them, for a page that built the frame itself before its scripts ran. */
export function buildHudFrame(config = {}) {
  const doc = config.document ?? globalThis.document;
  if (config.build !== false && !doc.documentElement.hasAttribute('data-hud-frame')) {
    const {main,minimap} = frameMarkup(config);
    place(doc,main,config.before);
    if (config.minimap !== false) place(doc,minimap,config.minimapBefore);
    doc.documentElement.setAttribute('data-hud-frame',config.name ?? '');
    for (const [k,v] of Object.entries(config.colors ?? {})) doc.documentElement.style.setProperty('--hf-'+k,v);
  }
  const find = s => doc.querySelector(s);
  return {stick:find('#stick'),header:find('header.hf'),hero:find('#hero'),nav:find('nav.hf'),aside:find('aside.hf'),combat:find('#combat'),
    inspect:find('#inspect'),output:find('output.hf'),minimap:find('#minimap'),
    // The parts createStatusHud draws into (its `nodes`).
    status:{place:find('header.hf h1'),objective:find('#summary'),message:find('#heroMessage'),hints:find('output.hf'),hp:find('#hp'),
      level:find('#lv'),effects:find('#fx'),quick:find('#quick'),foes:find('#foes'),hits:find('#hits'),combo:find('#combo'),skillName:find('#skillName')}};
}

/** The joystick: sends move.* start with a value from 0 to 1, or stop. Returns release(). */
export function joystick(stick, send, reach = 36) {
  let thumb;
  const knob = stick.firstElementChild;
  function push(x,y) {
    for (const [id,value] of [['move.right',x],['move.left',-x],['move.forward',y],['move.back',-y]]) {
      send(value > 0 ? {id,phase:'start',value} : {id,phase:'stop'});
    }
  }
  stick.onpointerdown = e => {
    stick.setPointerCapture(e.pointerId);
    thumb = e.pointerId;
    stick.onpointermove(e);
  };
  stick.onpointermove = e => {
    if (thumb !== e.pointerId) return;
    const rect = stick.getBoundingClientRect();
    let x = (e.clientX-rect.left-rect.width/2)/reach;
    let y = (rect.top+rect.height/2-e.clientY)/reach;
    const length = Math.max(1,Math.hypot(x,y));
    x /= length;
    y /= length;
    push(x,y);
    knob.style.transform = `translate(${x*reach}px,${-y*reach}px)`;
  };
  function release() {
    if (thumb === undefined) return;
    thumb = undefined;
    knob.style.transform = '';
    push(0,0);
  }
  stick.onlostpointercapture = release;
  return release;
}

/** The round thumb buttons. Each finger is followed on its own, so they work together with the stick. Returns release(). */
export function thumbButtons(box, send, events = THUMB_EVENTS) {
  for (const [name,id] of Object.entries(events)) {
    const button = box.querySelector('[data-act='+name+']');
    if (button) button.onpointerdown = () => send({id});
  }
  const shield = box.querySelector('[data-act=guard]');
  let finger;
  shield.onpointerdown = e => {
    if (finger !== undefined) return;
    finger = e.pointerId;
    shield.setPointerCapture(finger);
    send({id:'combat.parry',phase:'start'});
  };
  function release() {
    if (finger === undefined) return;
    finger = undefined;
    send({id:'combat.parry',phase:'stop'});
  }
  shield.onlostpointercapture = release;
  box.addEventListener('contextmenu',e => e.preventDefault());
  return release;
}

/** Keeps a phone from zooming on a double tap or a pinch over the interface (the picture handles its own pinch). */
export function guardZoom(doc = globalThis.document) {
  const meta = doc.querySelector('meta[name=viewport]');
  if (meta && !/user-scalable=no/.test(meta.content)) meta.content = meta.content.replace(/\s*$/,',user-scalable=no');
  // iOS ignores user-scalable=no for pinches; its gesture events can still be cancelled. A double tap is kept from
  // zooming by touch-action in frame.css.
  for (const type of ['gesturestart','gesturechange']) doc.addEventListener(type,e => e.preventDefault(),{passive:false});
  doc.documentElement.dataset.hfZoom = 'off';
}

/**
 * Builds (or finds) the frame and wires its buttons.
 * @param {object} config
 * @param {(event:object)=>any} config.send  receives the events of the buttons, the stick and the thumb buttons
 * @param {Array} [config.buttons]  [{id,label,icon,event,toggle,pressed,solo,href,party}] for the top-right row
 * @param {object} [config.keys]    key letters over the skill buttons (DEFAULT_KEYS)
 * @param {object} [config.events]  what each thumb button sends (THUMB_EVENTS)
 * @param {string} [config.interactKey]  letter before the interact label (default F)
 * @param {(id:string)=>Node|null} [config.icon]  picture of an item shown on the interact button
 */
export function createHudFrame(config = {}) {
  const nodes = buildHudFrame(config), send = config.send ?? (() => {});
  const labels = {...DEFAULT_FRAME_LABELS,...config.labels}, icon = config.icon ?? (() => null), key = config.interactKey ?? 'F';
  const centre = joystick(nodes.stick,send), lower = thumbButtons(nodes.combat,send,config.events ?? THUMB_EVENTS);
  let party = [];
  const swap = () => { const hero = nextHero(party); if (hero) send({id:'party.select',slot:hero.slot}); };
  nodes.hero.onclick = swap;
  for (const b of config.buttons ?? []) {
    const node = nodes.nav.querySelector('#'+b.id);
    if (!node || b.href) continue;
    node.onclick = b.party ? swap : () => send(b.event ?? {id:b.id});
  }
  nodes.minimap && (nodes.minimap.onclick = () => send(config.minimapEvent ?? {id:'ui.map'}));
  nodes.inspect.onclick = () => send({id:'world.interact'});
  if (config.guardZoom) guardZoom(config.document);
  const cells = SKILL_SLOTS.map(slot => [slot,nodes.combat.querySelector('[data-act='+slot+']')]);
  const text = (node, value = '') => { if (node.textContent !== value) node.textContent = value; };
  return {
    nodes,
    /** Lets go of the stick and the guard, as when a panel opens. */
    drop() { centre(); lower(); },
    setToggle(id, on, words) {
      const node = nodes.nav.querySelector('#'+id);
      if (!node) return;
      if (words) text(node,on ? words[0] : words[1]);
      node.setAttribute('aria-pressed',String(Boolean(on)));
    },
    /** [{slot:'dash'|'main'|'guard'|'burst',name,left,seconds,locked,full}]; slots not listed are hidden. */
    setSkills(list) {
      for (const [slot,cell] of cells) cell.hidden = !list.some(s => s.slot === slot);
      for (const s of list) {
        const cell = cells.find(c => c[0] === s.slot)?.[1];
        if (!cell) continue;
        const [,label,over] = cell.children, view = skillCell(s,labels);
        label.textContent = s.name;
        over.textContent = view.over;
        cell.style.setProperty('--left',view.left);
        cell.classList.toggle('ready',view.ready);
        cell.classList.toggle('locked',view.locked);
      }
    },
    /** `state` as floor 24 renders it: {party,prompt:{label,item},combat:{ready,skills},minimap}. */
    render(state) {
      if (state.party) { party = state.party; text(nodes.hero,party.find(p => p.active)?.name); }
      const inspect = nodes.inspect, words = state.prompt ? key+' · '+state.prompt.label : '', mark = words+'|'+(state.prompt?.item ?? '');
      if (inspect.dataset.shown !== mark) {
        inspect.dataset.shown = mark;
        inspect.textContent = words;
        const pic = state.prompt?.item && icon(state.prompt.item);
        if (pic) inspect.prepend(pic);
      }
      inspect.hidden = !state.prompt;
      nodes.combat.hidden = !state.combat?.ready;
      if (state.combat?.skills) this.setSkills(state.combat.skills);
      if (nodes.minimap) nodes.minimap.hidden = state.minimap === false;
    },
    setMinimap(node) { nodes.minimap?.replaceChildren(node); }
  };
}
