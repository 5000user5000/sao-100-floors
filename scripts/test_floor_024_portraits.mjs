// Every item has an icon file, and every named speaker resolves to a portrait file or to none, never to a missing file.
import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync } from 'node:fs';
import { items } from '../docs/demos/floor-024/drops-data.js';
import { hasIcon, iconFile } from '../docs/demos/floor-024/icon-data.js';
import { people, portraitOf } from '../docs/demos/floor-024/portraits.js';
import { givers } from '../docs/demos/floor-024/board-data.js';
import { shops } from '../docs/demos/floor-024/gear-data.js';
import { herbalist } from '../docs/demos/floor-024/herb-data.js';

const demo = new URL('../docs/demos/floor-024/',import.meta.url);
const there = file => existsSync(new URL(file,demo));

test('every item id has an icon file', () => {
  const missing = Object.keys(items).filter(id => !hasIcon(id) || !there(iconFile(id)));
  assert.deepEqual(missing,[]);
  for (const id of ['winter-wick','winter-horn','winter-shade','winter-soup','winter-lamp']) assert.ok(there(iconFile(id)),id);
});

test('named speakers resolve to a portrait, the rest fall back to none', () => {
  for (const [id,name] of Object.entries(people)) { assert.equal(portraitOf(name),'portraits/'+id+'.webp'); assert.ok(there('portraits/'+id+'.webp'),id); }
  assert.equal(portraitOf(herbalist.name+'｜藥草攤'),'portraits/geyun.webp');
  assert.equal(portraitOf('藥師棠梨｜代調藥水'),'portraits/tangli.webp');
  assert.equal(portraitOf(shops.smithy.name+'｜訂製'),'portraits/daiheng.webp');
  assert.equal(portraitOf(shops.tailor.name),'portraits/qianxu.webp');
  for (const title of ['任務板','旅行商人','　','','獲得：航簿',undefined,'桐人','亞絲娜']) assert.equal(portraitOf(title),null,String(title));
  for (const g of Object.values(givers)) { const p = portraitOf(g.name); assert.ok(p === null || there(p),g.name); }
});
