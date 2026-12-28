// 招式影像的檢查：目錄裡每一招都登記在資產清單，清單裡也沒有用不到的影片。無需瀏覽器。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { filmOf, foes } from './arts-plan.js';

const { files } = JSON.parse(readFileSync(new URL('./asset-manifest.json', import.meta.url), 'utf8'));
const films = foes.flatMap((f) => f.moves.map((m) => filmOf(f, m)));
assert.equal(foes.length, 18);
assert.equal(films.length, 68);
assert.equal(new Set(films).size, films.length, '有重複的影片');
assert.deepEqual([...films].sort(), Object.keys(files).filter((p) => p.startsWith('video/moves/')).sort());
for (const f of foes) for (const text of [f.name, ...f.moves.map((m) => m.slice(1))]) assert(text.length === 2 && text.every((t) => t.trim()), f.id);
// 點一下就要能看，單段不超過 5 MiB。
for (const p of films) assert(files[p].bytes < 5 * 1024 * 1024, `${p} 太大`);
console.log(`arts ok: ${foes.length} foes, ${films.length} films, ${(films.reduce((n, p) => n + files[p].bytes, 0) / 1048576).toFixed(1)} MiB`);
