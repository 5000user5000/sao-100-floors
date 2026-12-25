import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { check } from '../../../shared/audio/synth/synth.mjs';

const dir = new URL('../music/', import.meta.url), scores = readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(new URL(f, dir))));
test('every score is valid for the shared synth', () => { assert.equal(scores.length, 6); for (const s of scores) assert.deepEqual(check(s).errors ?? check(s), [], s.id); });
test('the two layers of the spire stay together for ever', () => { const [a, b] = ['spire-low', 'spire-bell'].map((id) => scores.find((s) => s.id === id)); assert.equal(a.bpm, b.bpm); assert.deepEqual(a.loop, b.loop); });
test('every piece the player names has its score', () => { const src = readFileSync(new URL('../danac-music.js', import.meta.url), 'utf8'); for (const [, ids] of src.matchAll(/layers: \[([^\]]+)\]/g)) for (const id of ids.match(/[\w-]+/g)) assert.ok(scores.some((s) => s.id === id), id); });
