// node --test scripts/test_floor_024_miss.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createStrikeSound } from '../docs/demos/floor-024/strike-sound.js';

const fight = readFileSync(new URL('../docs/demos/floor-024/fight.js', import.meta.url), 'utf8');

test('a whiff is a soft rush of air, heard only after a swing has set up the line', () => {
  const sources = [], peaks = [], param = {setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime(v) { peaks.push(v); }};
  const node = () => ({connect(target) { return target; }});
  const source = () => { const s = {...node(), frequency:param, start(t) { s.begin = t; }, stop(t) { s.end = t; }}; sources.push(s); return s; };
  const ctx = {currentTime:2, sampleRate:1000, destination:node(),
    createBuffer:() => ({getChannelData:() => new Float32Array(1000)}),
    createDynamicsCompressor:node, createGain:() => ({...node(), gain:param}),
    createBiquadFilter:() => ({...node(), frequency:param}), createOscillator:source, createBufferSource:source};
  const sound = createStrikeSound(() => ctx);
  sound.whiff('kirito');
  assert.equal(sources.length, 0);
  sound.swing('kirito', false);
  const swing = Math.max(...peaks);
  peaks.length = sources.length = 0;
  sound.whiff('kirito');
  assert.equal(sources.length, 1);
  assert.ok(Math.max(...peaks) < swing, 'softer than the swing');
  assert.ok(sources[0].end - sources[0].begin <= .3);
});

test('MISS: once per swing, only in a fight, never in a skill-book demo, still when motion is kept down', () => {
  const block = fight.slice(fight.indexOf('// A swing that met nothing'), fight.indexOf('// A star opens'));
  assert.match(block, /!show && combat && !play\.landed && !play\.missed/);
  assert.match(block, /play\.missed = true/);
  assert.match(block, /value:'MISS'.*miss:true/);
  assert.match(block, /sound\.whiff\(/);
  assert.match(fight, /hits\+\+;\s*since = 0;\s*if \(strike\.play\) strike\.play\.landed = true;/);
  assert.match(fight, /miss \? calm\.matches \? 0/);
  const css = readFileSync(new URL('../docs/demos/floor-024/index.html', import.meta.url), 'utf8');
  assert.match(css, /#hits \.miss\{font-size:clamp\(14px,3\.8vw,17px\);color:#c9d2d8/);
});
