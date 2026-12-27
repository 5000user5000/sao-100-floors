import test from 'node:test';
import assert from 'node:assert/strict';
import { shortLabel } from '../danac-touch.js';

test('the touch button drops the remarks and the quotation marks of a label', () => {
  assert.equal(shortLabel('與「安迪・測風者（@andyy0216）」對話'), '與安迪・測風者對話');
  assert.equal(shortLabel('東北門・前往迷宮塔'), '東北門・前往迷宮塔');
});
