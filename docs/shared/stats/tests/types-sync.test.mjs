// Keeps the hand-written .d.ts files in step with the modules: every runtime export must be
// declared, every declared value must exist, and each declared function must take the same number of
// required parameters as the JS function (Function.length). No TypeScript install needed.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as core from '../stats-core.js';
import * as legacy from '../legacy.js';

// split a parameter list at top-level commas (generics and object types may contain commas)
function splitParams(list) {
  const out = [];
  let depth = 0, cur = '';
  for (const ch of list) {
    if ('<{(['.includes(ch)) depth++;
    if ('>})]'.includes(ch)) depth--;
    if (ch === ',' && depth === 0) { out.push(cur); cur = ''; } else cur += ch;
  }
  out.push(cur);
  return out.map((p) => p.trim()).filter(Boolean);
}

function declared(file) {
  const src = fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
  const out = new Map();
  for (const m of src.matchAll(/export declare function (\w+)(?:<[^>]*>)?\(([^)]*)\)/g)) {
    const params = splitParams(m[2]);
    out.set(m[1], { kind: 'function', required: params.filter((p) => !/^\w+\?/.test(p)).length });
  }
  for (const m of src.matchAll(/export declare const (\w+)/g)) out.set(m[1], { kind: 'const' });
  return out;
}

for (const [file, mod] of [['stats-core.d.ts', core], ['legacy.d.ts', legacy]]) {
  describe(file, () => {
    const decl = declared(file);
    test('declares exactly the runtime exports', () => {
      assert.deepEqual([...decl.keys()].sort(), Object.keys(mod).sort());
    });
    test('kinds and parameter counts match', () => {
      for (const [name, d] of decl) {
        if (d.kind === 'function') {
          assert.equal(typeof mod[name], 'function', name);
          // Function.length counts the parameters before the first default value
          assert.equal(d.required, mod[name].length, `${name}: .d.ts requires ${d.required}, JS takes ${mod[name].length}`);
        } else {
          assert.notEqual(typeof mod[name], 'function', name);
        }
      }
    });
  });
}
