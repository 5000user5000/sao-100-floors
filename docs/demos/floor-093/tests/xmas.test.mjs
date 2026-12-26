// 聖誕點燈（season/）：哪幾天開、雪橇飛的路線、禮物落在哪裡、煙火一秒閃幾次
import assert from 'node:assert/strict';
import test from 'node:test';
import { readdirSync, readFileSync } from 'node:fs';
import { midi } from '../audio/compose.mjs';
import { xmasOn } from '../season/day.mjs';
import { bar, FALL, FLIGHT, flightAt, giftAt, GIFTS, programme, SHOW, SONG, TREE } from '../season/show.mjs';
import { BLOCKS, LAMPS, PORTAL, SHAPES } from '../scene/castle-map.mjs';
// 和 core/build.mjs 的 walkable 同一套算法的入口：build.mjs 要用 three，這裡用最小替身載入
import { register } from 'node:module';
register(
  'data:text/javascript,' +
    encodeURIComponent(
      `export async function resolve(s, c, n) { if (s === 'three') return { url: 'data:text/javascript,export class Vector3{} export class Matrix4{} export class Quaternion{} export class Euler{}', shortCircuit: true }; const m = /^((?:\\.\\.\\/)+)(demos|shared)\\/(.*)$/.exec(s); if (m && c.parentURL?.includes('/self-docs/prototypes/')) return n(new URL('docs/' + m[2] + '/' + m[3], c.parentURL.split('self-docs/')[0]).href, c); return n(s, c); }`,
    ),
  import.meta.url,
);
const { walkable } = await import('../core/build.mjs');

const at = s => Date.parse(s);
test('每年 12/24 到 12/26，照全塔時間（UTC+9）', () => {
  for (const y of [2026, 2027, 2031]) {
    assert.equal(xmasOn(at(`${y}-12-23T23:59:59+09:00`)), false, y + ' 開始前一秒');
    assert.equal(xmasOn(at(`${y}-12-24T00:00:00+09:00`)), true, y + ' 開始');
    assert.equal(xmasOn(at(`${y}-12-26T23:59:59+09:00`)), true, y + ' 最後一秒');
    assert.equal(xmasOn(at(`${y}-12-27T00:00:00+09:00`)), false, y + ' 結束');
  }
  assert.equal(xmasOn(at('2026-12-26T22:59:59+08:00')), true, '台灣 12/26 晚上 10:59 還在');
  assert.equal(xmasOn(at('2026-12-26T23:00:00+08:00')), false, '台灣 12/26 晚上 11 點結束');
  assert.equal(xmasOn(at('2026-07-25T12:00:00+09:00')), false);
});
test('網址參數可以強制開關；檢查用的 ?dev=1 預設不開', () => {
  const summer = at('2026-07-01T12:00:00Z'),
    eve = at('2026-12-25T12:00:00Z');
  assert.equal(xmasOn(summer, '?xmas=1'), true);
  assert.equal(xmasOn(eve, '?xmas=0'), false);
  assert.equal(xmasOn(eve, '?dev=1'), false);
  assert.equal(xmasOn(eve, '?dev=1&xmas=1'), true);
});
test('雪橇不撞樹、不撞房子，轉彎時不會突然跳開', () => {
  // 要避開的：樹；街燈 5 公尺、廣場四棵櫻花樹不到 8 公尺高；轉移門 11 公尺高，水平離開 12 公尺以上就好。
  // 從樹前面經過時最低 9.3 公尺：再高，直拿的手機就看不到（2026-12-25 看過畫面後調低）
  let near = 99,
    low = 99,
    gate = 99,
    last = null;
  for (let t = 0; t < FLIGHT; t += 1 / 60)
    for (const ahead of [0, 3.5, 6, 8.6].map(a => a * 1.55)) {
      const p = flightAt(t, ahead),
        d = Math.hypot(p.x - TREE.x, p.z - TREE.z);
      if (p.y < TREE.tall + 2) near = Math.min(near, d);
      if (d < 60) low = Math.min(low, p.y);
      if (p.y < 14) gate = Math.min(gate, Math.hypot(p.x - PORTAL.x, p.z - PORTAL.z));
      for (const v of Object.values(p)) assert.ok(Number.isFinite(v), `第 ${t.toFixed(2)} 秒`);
      if (!ahead) {
        if (last) assert.ok(Math.hypot(p.x - last.x, p.y - last.y, p.z - last.z) < 1.1, `第 ${t.toFixed(2)} 秒跳了一下`);
        last = p;
      }
    }
  assert.ok(near > 4.8, `離樹最近 ${near.toFixed(1)} 公尺`);
  assert.ok(low > 8.8, `廣場上空最低 ${low.toFixed(1)} 公尺`);
  assert.ok(gate > 12, `離轉移門最近 ${gate.toFixed(1)} 公尺`);
});
test('禮物落在廣場上走得到的地方，不壓到街燈，也不擋住往北的街', () => {
  const area = walkable(SHAPES, BLOCKS);
  for (const g of GIFTS) {
    assert.ok(area.inside(g.x, g.z, 0.3), `${g.x.toFixed(1)}, ${g.z.toFixed(1)}`);
    assert.ok(LAMPS.every(([x, z]) => Math.hypot(x - g.x, z - g.z) > 0.9));
    assert.ok(SHOW.sleigh + g.at + FALL < SHOW.fire + 2, '煙火開始前後都落地了');
  }
});
test('禮物掉落從頭到尾都順：接著雪橇的速度、中途不跳、輕輕落地', () => {
  for (const [i, g] of GIFTS.entries()) {
    const D = 1 / 240,
      at = t => giftAt(g, g.at + t),
      speed = (p, q) => ['x', 'y', 'z'].map(k => (q[k] - p[k]) / D);
    assert.equal(giftAt(g, g.at - 0.01), null);
    // 放手的那一刻，橫向跟著雪橇走
    const a = flightAt(g.at),
      b = flightAt(g.at + 0.05),
      out = speed(at(D), at(2 * D)),
      go = [(b.x - a.x) / 0.05, (b.z - a.z) / 0.05];
    assert.ok(out[0] * go[0] + out[2] * go[1] > 0.45 * (go[0] ** 2 + go[1] ** 2), `第 ${i + 1} 件放手時停住了`);
    let was = null;
    for (let t = D; t < FALL - 2 * D; t += D) {
      const v = speed(at(t), at(t + D));
      if (was) {
        const pull = Math.hypot(...v.map((x, k) => x - was[k])) / D;
        assert.ok(pull < 14, `第 ${i + 1} 件第 ${t.toFixed(2)} 秒突然變快或變慢：${pull.toFixed(0)} 公尺／秒平方`);
      }
      assert.ok(at(t).y > 0.04, `第 ${i + 1} 件第 ${t.toFixed(2)} 秒陷進地裡`);
      was = v;
    }
    // 落點就在放手的那一側：飄的路不會比需要的長太多（以前要橫越整個廣場）
    let long = 0;
    for (let t = 0.05; t < FALL; t += 0.05) long += Math.hypot(at(t + 0.05).x - at(t).x, at(t + 0.05).z - at(t).z);
    assert.ok(long < Math.hypot(a.x - g.x, a.z - g.z) + 7, `第 ${i + 1} 件繞了 ${long.toFixed(0)} 公尺`);
    // 一路上不穿過樹；落地之後，傘不穿過自己的禮物
    for (let t = 0.05; t < FALL + 3; t += 0.05) {
      const q = at(t),
        half = g.size * 1.5 * 0.71,
        bough = TREE.r * Math.max(0, 1 - q.y / TREE.tall);
      assert.ok(Math.hypot(q.x - TREE.x, q.z - TREE.z) > bough + half, `第 ${i + 1} 件第 ${t.toFixed(2)} 秒碰到樹`);
      const c = q.top,
        wide = g.size * 1.9 * c.open;
      if (t > FALL && c.open > 0.05)
        assert.ok(
          c.y > q.y + g.size * 1.2 || Math.hypot(c.x - q.x, c.z - q.z) > half + wide * 0.75,
          `第 ${i + 1} 件的傘第 ${t.toFixed(2)} 秒穿過禮物`,
        );
    }
    const down = speed(at(FALL - 3 * D), at(FALL - 2 * D))[1];
    assert.ok(down > -2.2 && down < -1, `落地速度 ${down.toFixed(1)}`);
    const end = at(FALL + 4);
    assert.ok(Math.hypot(end.x - g.x, end.z - g.z) < 0.01 && Math.abs(end.y - 0.05) < 0.01 && end.top.open < 0.01);
  }
});
test('樹旁邊兩側都走得過去，通往北大街', () => {
  const area = walkable(SHAPES, BLOCKS),
    free = (x, z) => area.inside(x, z, 0.35) && Math.hypot(x - TREE.x, z - TREE.z) > TREE.r + 0.35;
  for (const s of [-1, 1]) for (let z = 306; z > 286; z -= 0.5) assert.ok(free(s * 4.4, z), `${s * 4.4}, ${z}`);
});
test('煙火任何一秒內不超過三次閃光，最後一朵最大', () => {
  for (const wide of [false, true]) assert.ok(programme({ wide }).length > 30);
  const list = programme();
  const ts = list.map(s => s.t).sort((a, b) => a - b);
  for (const t of ts) assert.ok(ts.filter(u => u >= t && u < t + 1).length <= 3, `第 ${t.toFixed(2)} 秒`);
  assert.equal(list.at(-1).big, true);
  // 第 44 小節的第一拍：旋律最高的那個音（carol.json）
  assert.ok(Math.abs(SHOW.fire + list.at(-1).t - bar(44)) < 0.01);
  assert.ok(SHOW.fire + list.at(-1).t < SHOW.end - 3);
});
test('聖誕的音效：叫得到的都在包裡、沒有多餘的、不和打鬥的撞名、手機上聽得到', () => {
  const pack = f => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8')).sounds,
    S = pack('../season/sounds/index.json'),
    used = new Set(
      readdirSync(new URL('../season/', import.meta.url))
        .filter(f => f.endsWith('.mjs'))
        .flatMap(f => [...readFileSync(new URL('../season/' + f, import.meta.url), 'utf8').matchAll(/sfx\(([^,)]*)/g)])
        .flatMap(m => [...m[1].matchAll(/'([a-z]+)'/g)].map(q => q[1])),
    );
  assert.deepEqual([...used].sort(), Object.keys(S).sort());
  // 同名時遊戲會放打鬥的那一個：煙火的 burst 就這樣放錯過（2026-12-25）
  const fight = pack('../audio/blows/index.json');
  assert.deepEqual(
    Object.keys(S).filter(k => fight[k]),
    [],
  );
  for (const [k, s] of Object.entries(S)) assert.ok(s.db > -27 && s.db < -7, `${k} ${s.db}`);
  // 一直重複的有好幾個版本，聽起來才不像同一個
  for (const k of ['bells', 'glide', 'toss', 'gift', 'rise', 'firework', 'crackle', 'tinkle'])
    assert.ok(S[k].takes.length >= 3, k);
  // 咻聲在綻開之前收掉；毛筆字的聲音不比字幕長太多
  assert.ok(S.rise.takes.every(([, len]) => len < 1.7) && S.ink.takes[0][1] < SHOW.title + 0.6);
});
test('〈平安夜〉的樂譜和時間表對得上，寫明是公版旋律', () => {
  const s = JSON.parse(readFileSync(new URL('../season/sounds/carol.json', import.meta.url), 'utf8'));
  assert.equal(s.bpm, SONG.bpm);
  assert.equal(s.bars, SONG.bars);
  assert.equal(s.original, false);
  assert.match(s.description, /Gruber/);
  const lead = s.voices.find(v => v.instrument === 'violins').sequence.map(p => (p ? s.patterns[p].map(n => n[1]) : []));
  assert.equal(lead[43][0], midi('F#5'), '第 44 小節是拉長的最高音');
});
