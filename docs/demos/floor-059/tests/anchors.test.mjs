import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const source = (name) => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');
test('what belongs to the elm is placed from ELM, so that it moves along with the tree', () => {
  assert.match(source('danac-quests.js'), /id: 'elm',\s+pos: new THREE\.Vector3\(ELM\.x, 0, ELM\.z\)/); assert.match(source('danac-world.js'), /KLAUS_ELM_POS\s+= new THREE\.Vector3\(ELM\.x/);
});
