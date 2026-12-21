import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const page = readFileSync(new URL('../docs/demos/floor-024/index.html',import.meta.url),'utf8');

test('phone layout: the page reaches under the notch and the corner controls keep out of it', () => {
  assert.match(page,/<meta name="viewport"[^>]*viewport-fit=cover/);
  for (const side of ['left','right','top','bottom']) assert.ok(page.includes(`env(safe-area-inset-${side},0px)`),side);
  for (const selector of ['header','nav','#minimap','#stick','#inspect,#combat button']) {
    const rule = page.split('\n').find(l => l.includes(selector+'{margin:') || l.includes('}'+selector+'{margin:'));
    assert.ok(rule && /var\(--s[lrtb]\)/.test(rule),selector+' ignores the safe area');
  }
});

test('phone landscape: the quest box is held to the space right of the minimap, from one shared distance', () => {
  const landscape = page.split('\n').filter(l => l.startsWith('@media(max-height:520px)'));
  const mini = landscape.find(l => l.includes('#minimap{right:var(--mini-right)'));
  const box = landscape.find(l => l.includes('aside{box-sizing:border-box;'));
  assert.ok(mini && box);
  assert.match(mini,/--mini-right:\d+px/);
  assert.match(box,/max-width:calc\(var\(--mini-right\) - 24px - var\(--sr\)\)!important/);
});
