// AI-assisted · reload position only, with an in-memory tab and no player data.
import assert from 'node:assert/strict';
import test from 'node:test';
import { reloadPosition } from './reload.js';

function tab() {
  const records = new Map();
  return {
    records,
    navigation: { currentEntry: { key: 'entry-032' } },
    performance: { getEntriesByType: () => [{ type: 'reload' }] },
    sessionStorage: {
      getItem: (k) => records.get(k) ?? null,
      setItem: (k, v) => records.set(k, v),
      removeItem: (k) => records.delete(k),
    },
  };
}
const saved = { revision: 2, reloadId: '4d556b71-c0c6-427d-85e4-185b1347ce19' };
const writing = { revision: 3, reloadId: '9b557d76-f436-4cd3-93cb-2a7a6b0f8238' };
const final = { x: 0, y: 156.4, yaw: 0.42 };

test('same entry resumes only its last position against the actual surviving write', () => {
  for (const record of [saved, writing]) {
    const page = tab();
    reloadPosition(page).remember({ ...final, baked: 1, pins: ['private'] }, saved, writing);
    assert(!JSON.stringify([...page.records]).includes('private'));
    const point = reloadPosition(page).read(record);
    assert.deepEqual(point, final);
    reloadPosition(page).clear();
    assert.equal(reloadPosition(page).read(record), null);
  }
});

test('foreign data in a legacy record must never be copied into the tab', () => {
  const page = tab();
  reloadPosition(page).remember(final, { revision: 1, reloadId: 'private' });
  assert.equal(page.records.size, 0);
});

test('a different writer, revision, history entry or navigation cannot reuse the position', () => {
  const page = tab();
  const hint = reloadPosition(page);
  hint.remember(final, saved, writing);
  assert.equal(hint.read({ ...saved, reloadId: writing.reloadId }), null);
  assert.equal(hint.read({ ...saved, revision: 4 }), null);
  assert.equal(hint.read(undefined), null);
  for (const type of ['navigate', 'back_forward']) {
    page.performance.getEntriesByType = () => [{ type }];
    assert.equal(hint.read(saved), null);
  }
  page.performance = tab().performance;
  page.navigation.currentEntry.key = 'different-entry';
  assert.equal(hint.read(saved), null);
});

test('stale, malformed and obstructed positions cannot replace a valid save', () => {
  const page = tab();
  const hint = reloadPosition(page);
  hint.remember(final, saved);
  const [[key, raw]] = page.records;
  for (const patch of [
    { at: Date.now() - 31_000 }, { at: Date.now() + 60_000 }, { at: null },
    { versions: [[saved.revision, saved.reloadId, 'extra']] },
    { x: '0' }, { y: 200 }, { x: -1.36, y: 29.65 }, { yaw: 1e6 },
  ]) {
    page.records.set(key, JSON.stringify({ ...JSON.parse(raw), ...patch }));
    assert.equal(hint.read(saved), null, JSON.stringify(patch));
  }
  for (const invalid of ['{', 'null', ' '.repeat(512) + raw]) {
    page.records.set(key, invalid);
    assert.equal(hint.read(saved), null);
  }
});

test('unavailable session storage does not block saving or reopening', () => {
  const page = tab();
  Object.defineProperty(page, 'sessionStorage', { get() { throw Error('denied'); } });
  const hint = reloadPosition(page);
  hint.remember(final, saved);
  assert.equal(hint.read(saved), null);
  hint.clear();
});
