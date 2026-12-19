// AI-assisted · market bindings. A proposed mapping can be injected in tests without changing saves.
export const marketBindings = Object.freeze({
  KeyW: 'forward', KeyA: 'left', KeyS: 'backward', KeyD: 'right',
  ArrowLeft: 'lookLeft', ArrowRight: 'lookRight', ArrowUp: 'lookUp', ArrowDown: 'lookDown',
  ShiftLeft: 'sprint', ShiftRight: 'sprint', KeyQ: 'walk', Space: 'jump',
  Escape: 'back', KeyM: 'menu', KeyI: 'storage', KeyK: 'skills', KeyJ: 'journal', KeyF: 'map',
  KeyE: 'interact', KeyP: 'pin', KeyH: 'hud', KeyV: 'view', KeyR: 'go-gate',
});

const directions = ['forward', 'backward', 'left', 'right'];
const motion = new Set([
  ...directions, 'lookLeft', 'lookRight', 'lookUp', 'lookDown',
  'sprint', 'walk',
]);
const pages = new Set(['profile', 'storage', 'skills', 'journal', 'map', 'settings']);
const shared = new Set(['pin', 'hud', 'view', 'go-gate']);
const activate = (code) => code === 'Space' || code === 'Enter' || code === 'NumpadEnter';

export function createMarketInput(readSlot, bindings = marketBindings) {
  const down = new Set();
  function conflicts() {
    return Object.keys(bindings).filter((k) => shared.has(bindings[k]) && readSlot(k) != null);
  }
  function release(e) {
    const action = bindings[e.code];
    if (action === 'sprint' && e.shiftKey) return false;
    return down.delete(action) && directions.includes(action) && !directions.some((k) => down.has(k));
  }
  function press(e, page = null) {
    const { code, target = {} } = e;
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.isComposing || e.keyCode === 229)
      return;
    const action = Object.hasOwn(bindings, code) ? bindings[code] : null;
    if (target.tagName === 'SELECT') return;
    if (activate(code) && target.closest?.('button, [role="button"]')) {
      // Native buttons own their first activation. Enter auto-repeat must not buy another item.
      if (e.repeat || target.id === 'sao-radar') e.preventDefault();
      if (target.id === 'sao-radar' && !e.repeat && page === null) return { action: 'map' };
      return;
    }
    const editing = target.isContentEditable || target.tagName === 'TEXTAREA' ||
      (target.tagName === 'INPUT' && target.type !== 'range');
    if (editing && page === null) return;
    if (action === 'back') {
      e.preventDefault();
      if (!e.repeat) return { action: page && pages.has(page) ? 'close' : 'menu' };
      return;
    }
    if (editing) {
      if (page && (code === 'Enter' || code === 'NumpadEnter') &&
          (target.id === 'memo' || target.id === 'vale-name')) {
        e.preventDefault();
        if (!e.repeat) return { action: target.id === 'memo' ? 'record' : 'rename' };
      }
      return;
    }
    if (page !== null) {
      if (e.repeat) return;
      if (action === 'menu') return { action: 'close' };
      if (pages.has(action)) return { action: action === page ? 'close' : action };
      return;
    }
    if (action === 'jump' || action === 'pin' || action?.startsWith('look')) e.preventDefault();
    // Never restart motion from browser auto-repeat after blur, a warp or a modal.
    if (e.repeat) return;
    if (motion.has(action)) {
      down.add(action);
      if (e.shiftKey) down.add('sprint');
      return;
    }
    if (!action || (shared.has(action) && !e.shiftKey)) {
      const slot = readSlot(code);
      if (slot != null) return { action: 'skill', slot };
    }
    if (action) return { action };
  }
  return { press, release, conflicts, clear: () => down.clear(), held: (action) => +down.has(action) };
}
