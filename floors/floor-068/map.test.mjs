// The written map against the built one · MIT · AI-assisted · @5000user5000
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { city } from '../../docs/demos/floor-068/level/index.js';
import { fires } from '../../docs/demos/floor-068/areas.js';
import { initial } from '../../docs/demos/floor-068/progress.js';

const read = name => readFileSync(new URL(name, import.meta.url), 'utf8');
const map = read('map.yaml'), air = read('environment.yaml');
const flags = Object.keys(initial()).filter(k => k.startsWith('f068_')).sort();

test('every place on the map stands where the city has it', () => {
  let placed = 0;
  for (const line of map.split('\n')) {
    const id = /\bsite: (\w+)/.exec(line)?.[1]; if (!id) continue;
    assert.ok(city.sites[id], 'no such site: ' + id);
    const xyz = /xyz: \[([^\]]+)\]/.exec(line)?.[1]; if (!xyz) continue;
    xyz.split(',').map(Number).forEach((v, i) => assert.ok(Math.abs(v - city.sites[id][i]) <= 0.051, `${id}: ${xyz}`)); placed++;
  }
  assert.ok(placed > 30);
});
test('the map names every fire, every quarter, and nothing the city lacks', () => {
  for (const f of Object.values(fires)) if (f.flag) assert.ok(map.includes('flag: ' + f.flag + '}'), f.flag);
  const zones = new Set(city.zones.map(z => z.id));
  const listed = [...map.slice(map.indexOf('locations:'), map.indexOf('routes:')).matchAll(/^ {2}(\w+): \{name/gm)].map(m => m[1]);
  assert.deepEqual(listed.sort(), [...zones].sort());
  for (const [, id] of map.matchAll(/\bat: (\w+)/g)) assert.ok(zones.has(id), 'no such quarter: ' + id);
  for (const [, path] of map.matchAll(/\[([a-z]+(?:, [a-z]+)+)\]/g)) for (const id of path.split(', ')) assert.ok(zones.has(id), 'no such quarter: ' + id);
});
test('flags in the documents are the ones the save keeps', () => {
  const known = new Set(flags);
  for (const [flag] of map.matchAll(/f068_\w+/g)) assert.ok(known.has(flag), 'no such flag: ' + flag);
  const written = [...air.slice(air.indexOf('world_flags:')).matchAll(/^ {2}(f068_\w+): false\b/gm)].map(m => m[1]).sort();
  assert.deepEqual(written, flags);
});
