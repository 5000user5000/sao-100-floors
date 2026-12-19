// AI-assisted · node --test controls.test.mjs. No DOM, game data or player bindings are modified.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createMarketInput } from './controls.js';

const market = (slots = {}) => createMarketInput((code) => slots[code]);
function key(code, extra = {}) {
  return { code, target: {}, preventDefault() { this.defaultPrevented = true; }, ...extra };
}

test('M7 shortcuts still produce one action and suppress auto-repeat', () => {
  const input = market({ Digit1: 0, Numpad1: 0 });
  for (const [code, action] of Object.entries({
    KeyE: 'interact', KeyP: 'pin', KeyR: 'go-gate', KeyV: 'view', KeyH: 'hud',
    KeyI: 'storage', KeyJ: 'journal', KeyK: 'skills', KeyF: 'map', KeyM: 'menu',
    Escape: 'menu', Space: 'jump',
  })) {
    assert.deepEqual(input.press(key(code)), { action });
    assert.equal(input.press(key(code, { repeat: true })), undefined);
  }
  for (const code of ['Digit1', 'Numpad1']) {
    assert.deepEqual(input.press(key(code)), { action: 'skill', slot: 0 });
    assert.equal(input.press(key(code, { repeat: true })), undefined);
  }
});

test('held movement and look keys cancel on blur, panel or warp, even if the OS repeats', () => {
  const input = market();
  for (const [code, action] of Object.entries({
    KeyW: 'forward', KeyA: 'left', KeyS: 'backward', KeyD: 'right', KeyQ: 'walk',
    ArrowLeft: 'lookLeft', ArrowRight: 'lookRight', ArrowDown: 'lookDown', ArrowUp: 'lookUp',
    ShiftLeft: 'sprint', ShiftRight: 'sprint',
  })) {
    input.press(key(code));
    assert.equal(input.held(action), 1);
    input.clear();
    input.press(key(code, { repeat: true }));
    assert.equal(input.held(action), 0);
    input.release(key(code));
    input.press(key(code));
    assert.equal(input.held(action), 1);
    input.release(key(code));
    assert.equal(input.held(action), 0);
  }
  input.press(key('KeyW', { shiftKey: true }));
  input.release(key('ShiftLeft', { shiftKey: true }));
  assert.equal(input.held('sprint'), 1);
  input.release(key('ShiftRight'));
  assert.equal(input.held('sprint'), 0);
  assert.equal(input.held('forward'), 1);
});

test('legacy skills win overlaps, Shift keeps the exploration action reachable', () => {
  const slots = {};
  const input = market(slots);
  for (const [code, action] of Object.entries({
    KeyV: 'view', KeyP: 'pin', KeyH: 'hud', KeyR: 'go-gate',
  })) {
    slots[code] = 0;
    assert.deepEqual(input.conflicts(), [code]);
    assert.deepEqual(input.press(key(code)), { action: 'skill', slot: 0 });
    assert.deepEqual(input.press(key(code, { shiftKey: true })), { action });
    slots[code] = null;
    assert.deepEqual(input.conflicts(), []);
    assert.deepEqual(input.press(key(code)), { action });
  }
});

test('dialog navigation cannot leak movement, previews, trade or repeated Escape', () => {
  const input = market({ Digit1: 1 });
  for (const code of ['Digit1', 'KeyW', 'KeyP', 'KeyV', 'KeyE', 'Space']) {
    assert.equal(input.press(key(code), 'profile'), undefined);
  }
  assert.equal(input.held('forward'), 0);
  assert.deepEqual(input.press(key('KeyI'), 'profile'), { action: 'storage' });
  assert.deepEqual(input.press(key('KeyI'), 'storage'), { action: 'close' });
  assert.deepEqual(input.press(key('Escape'), 'pin'), { action: 'menu' });
  const repeat = key('Escape', { repeat: true });
  assert.equal(input.press(repeat, 'profile'), undefined);
  assert.equal(repeat.defaultPrevented, true);
  assert.deepEqual(input.press(key('Escape'), 'profile'), { action: 'close' });
});

test('forms, composition and browser shortcuts retain control', () => {
  const input = market({ Digit1: 2 });
  for (const target of [
    { tagName: 'INPUT' }, { tagName: 'TEXTAREA' }, { tagName: 'SELECT' }, { isContentEditable: true },
  ]) {
    for (const code of ['KeyM', 'KeyF', 'KeyW', 'KeyE', 'Digit1', 'Space']) {
      assert.equal(input.press(key(code, { target })), undefined);
      assert.equal(input.press(key(code, { target }), 'profile'), undefined);
    }
  }
  for (const [id, action] of [['memo', 'record'], ['vale-name', 'rename']]) {
    const target = { tagName: 'INPUT', id };
    assert.deepEqual(input.press(key('Enter', { target }), 'pin'), { action });
    for (const flag of [{ isComposing: true }, { keyCode: 229 }, { repeat: true }])
      assert.equal(input.press(key('Enter', { target, ...flag }), 'pin'), undefined);
  }
  for (const flag of ['isComposing', 'ctrlKey', 'metaKey', 'altKey', 'defaultPrevented']) {
    for (const code of ['KeyM', 'KeyE', 'KeyW', 'Digit1'])
      assert.equal(input.press(key(code, { [flag]: true })), undefined);
  }
  assert.equal(input.held('forward'), 0);
});

test('button activation stays native, radar only opens the map, scene Space does not scroll', () => {
  const input = market();
  const target = { closest: () => true };
  for (const code of ['Space', 'Enter']) {
    const normal = key(code, { target });
    assert.equal(input.press(normal), undefined);
    assert.ok(!normal.defaultPrevented);
    const repeat = key(code, { target, repeat: true });
    input.press(repeat);
    assert.equal(repeat.defaultPrevented, true);
    const radar = key(code, { target: { ...target, id: 'sao-radar' } });
    assert.deepEqual(input.press(radar), { action: 'map' });
    assert.equal(radar.defaultPrevented, true);
  }
  const space = key('Space');
  assert.deepEqual(input.press(space), { action: 'jump' });
  assert.equal(space.defaultPrevented, true);
});

test('RFC-0004 v0.8 smoke test only: inject supported actions with the old palette disabled', () => {
  const draft = createMarketInput(() => null, {
    KeyW: 'forward', KeyA: 'left', KeyS: 'backward', KeyD: 'right', Space: 'jump',
    KeyF: 'interact', KeyB: 'storage', KeyC: 'profile', KeyM: 'map', Escape: 'back',
  });
  for (const [code, action] of Object.entries({
    KeyF: 'interact', KeyB: 'storage', KeyC: 'profile', KeyM: 'map', Escape: 'menu', Space: 'jump',
  })) assert.deepEqual(draft.press(key(code)), { action });
  for (const code of ['KeyE', 'KeyQ', 'KeyP', 'KeyV', 'KeyR', 'Digit1'])
    assert.equal(draft.press(key(code)), undefined);
  assert.equal(draft.held('walk'), 0);
  assert.deepEqual(market().press(key('KeyF')), { action: 'map' });
});

test('only releasing the last held movement key signals a stop', () => {
  const input = market();
  input.press(key('KeyW'));
  input.press(key('KeyA'));
  input.press(key('ArrowRight'));
  input.press(key('ShiftLeft'));
  for (const code of ['ShiftLeft', 'KeyA', 'ArrowRight']) assert.ok(!input.release(key(code)));
  assert.equal(input.release(key('KeyW')), true);
  assert.ok(!input.release(key('KeyW')));
  input.press(key('KeyS'));
  input.clear();
  assert.ok(!input.release(key('KeyS')));
});
