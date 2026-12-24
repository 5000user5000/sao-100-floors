// 規格和遊戲的數字要一樣（層主 2026-12-24 要的）。同一個數字寫在兩個地方：floors/floor-093/ 的 boss.md、monsters.md，和這裡的規則。
// 改了一邊、忘了另一邊，就會在這裡報錯。寫著「約」的，四捨五入到規格的那一位再比。
// 「找不到這一句」代表規格改寫過：先看數字有沒有變，再把這裡的句子換成新的，不可以直接刪掉那一項。
// 規格在別的資料夾時用 SPEC 指定。規格還是舊版、沒有那幾節的時候略過，並寫明原因，不算過。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MOVES, KIT } from '../road/moves.mjs';
import { FOES, RULE, TEMPER } from '../road/duel.mjs';
import { SHADE, SPOTS, MIMIC } from '../road/shade.mjs';
import { G_MOVES } from '../field/golem.mjs';
import { OATH } from '../core/oath.mjs';
const { CFG, FINALE, SWORDS } = await import('../boss/rules/combat.mjs');

const DIR = process.env.SPEC
    ? new URL(`file://${process.env.SPEC.replace(/\/?$/, '/')}`)
    : new URL('../../../../floors/floor-093/', import.meta.url),
  read = f => {
    try {
      return readFileSync(new URL(f, DIR), 'utf8');
    } catch {
      return '';
    }
  },
  boss = read('boss.md'),
  wild = read('monsters.md'),
  opt = {
    skip:
      !(boss.includes('初雪') && wild.includes('## 4. 空甲')) && 'boss.md、monsters.md 還是舊版，沒有十三劍的新名字與空甲那一節',
  };

// 表格：{ 第一欄（拿掉括號）: 第二欄 }
const table = text =>
  Object.fromEntries(
    text
      .split('\n')
      .map(l => l.split('|').map(c => c.trim()))
      .filter(c => c.length > 4)
      .map(c => [c[1].replace(/（.*?）/g, ''), c[2]]),
  );
const sec = cell => Number(/([\d.]+) 秒/.exec(cell ?? '')?.[1]);
// 一句一句比：[規格裡的句子, 遊戲的值……]。句子裡的括號抓出數字，順序和後面的值一樣
function same(text, list) {
  const bad = [];
  for (const [re, ...game] of list) {
    const m = re.exec(text);
    if (!m) {
      bad.push(`找不到這一句：${re.source}`);
      continue;
    }
    game.forEach((v, i) => {
      const said = m[i + 1],
        digits = (said.split('.')[1] ?? '').length,
        near = /約/.test(m[0]);
      if (near ? Number(v.toFixed(digits)) !== Number(said) : Math.abs(v - Number(said)) > 1e-9)
        bad.push(`「${m[0]}」遊戲是 ${v}`);
    });
  }
  assert.deepEqual(bad, []);
}

test('團長每一招的前兆，和 boss.md 的表格一樣', opt, () => {
  const rows = table(boss),
    // 連斬的後幾劍、反斬、十三劍、失控的主根不在招式表，另外比
    alone = Object.entries(CFG.moves).filter(([k, m]) => !m.of && !['finale', 'wild', 'shadow'].includes(k) && !/\d$/.test(k));
  assert.ok(alone.length >= 18, `只比到 ${alone.length} 招`);
  for (const [, m] of alone) assert.equal(sec(rows[m.name]), m.tele, m.name);
  const dark = sec(rows['無光之影']),
    wait = Number(/現身後再過 ([\d.]+) 秒才出劍/.exec(boss)?.[1]);
  assert.equal(Number((dark + wait).toFixed(2)), CFG.moves.shadow.tele, '無光之影：熄滅的時間加上現身後的時間');
});

test('團長的規則：主根、反天使、單挑、不退、光環', opt, () => {
  same(boss, [
    [/同時她停下動作 (\d+) 秒/, CFG.root.time],
    [/(\d+) 秒後再次露出/, CFG.root.again],
    [/她的傷害與移動速度各提高 (\d+)%/, CFG.sleep.power * 100],
    [/隊友在 (\d+) 秒內斬斷樹根，就能救回/, CFG.sleep.time],
    [/她揮劍之後約 ([\d.]+) 秒，會再跟一道殘影/, CFG.ghost.delay],
    [/撐過 (\d+) 秒，根圈就沉回地下/, CFG.duel.time],
    [/也就是 (\d+) m 內沒有能接手 Switch 的隊友/, CFG.switch.range],
    [/光環會轉暗約 ([\d.]+) 秒/, CFG.boss.dim],
    [/把她限制在樹下 (\d+) m 內/, CFG.boss.leash.r],
    [/反斬前有 ([\d.]+) 秒前兆/, CFG.moves.riposte.tele],
    [/等她收劍，有 ([\d.]+) 秒破綻/, CFG.moves.stance.recover],
    [/衝過目標後停在約 ([\d.]+) m 外/, CFG.moves.dash.past],
    [/前兆的最後 ([\d.]+) 秒方向固定/, CFG.moves.dash.tele - CFG.moves.dash.lock],
    [/連續三圈，間隔 ([\d.]+) 秒/, CFG.moves.embrace.gap],
    [/由隊友在 (\d+) 秒內斬斷細根/, CFG.bind.time],
    [/她會多等 (\d+) 秒/, CFG.bind.wait],
    [/石板隆起 ([\d.]+) 秒後破土/, CFG.moves.wild.tele],
    [/收劍時有 ([\d.]+) 秒破綻/, CFG.moves.thrust.recover],
  ]);
  // 用字寫的數字
  assert.match(boss, /剩六成時發動/);
  assert.equal(Math.round(CFG.duel.at * 10), 6);
  assert.match(boss, /目標讓她停頓三次/);
  assert.equal(CFG.duel.need, 3);
  assert.match(boss, /力道約四分之一/);
  assert.equal(Math.round(CFG.ghost.dmg * 4), 1);
  assert.match(boss, /被擊退的距離加倍/);
  assert.equal(CFG.guard.lone, 2);
  assert.match(boss, /十二樁全亮/);
  assert.equal(CFG.arena.pillars, 12);
  assert.equal(CFG.moves.embrace.rings, 3);
});

test('十三劍：名字、順序、間隔與空檔，和 boss.md 一樣', opt, () => {
  const names = [...boss.matchAll(/^\*第 (\d+) 劍：([^，]+)，/gm)];
  assert.deepEqual(
    names.map(m => m[2]),
    SWORDS,
  );
  assert.deepEqual(
    names.map(m => Number(m[1])),
    SWORDS.map((_, i) => i + 1),
  );
  const beats = FINALE.beats.flat();
  same(boss, [
    [/全場的花瓣靜止 (\d+) 秒/, FINALE.still],
    [/每一劍隔 ([\d.]+)–([\d.]+) 秒/, Math.min(...beats), Math.max(...beats)],
    [/每一劍都至少提前 ([\d.]+) 秒看得到。間隔更短/, FINALE.seen],
    [/第一組格擋。之後她繞著目標換位 ([\d.]+) 秒/, FINALE.gap[0]],
    [/第二組格擋。之後她繞著目標換位 ([\d.]+) 秒/, FINALE.gap[1]],
    [/第三組格擋，結束後她停頓 (\d+) 秒/, FINALE.gap[2]],
    [/舉劍 ([\d.]+) 秒，花與極光收到劍上/, FINALE.raise],
    [/由一人正面接下，換得 (\d+) 秒破綻/, FINALE.caught],
    [/落劍前約 ([\d.]+) 秒才定住方向/, FINALE.chase],
    [/裂口露出 (\d+) 秒/, FINALE.crack],
  ]);
  assert.match(boss, /最多快一成半/);
  assert.equal(FINALE.every[1], 0.85);
});

test('六具空甲：招式的名字、順序與前兆，和 monsters.md 一樣', opt, () => {
  const parts = wild.split(/^### 第 (?=\d 具)/m).slice(1);
  assert.equal(parts.length, FOES.length);
  parts.forEach((p, i) => {
    const rows = [...p.split(/^##/m)[0].matchAll(/^\| ([^|]+?)(?:（[^|]*）)? \| ([^|]*秒[^|]*)\|/gm)].map(r => [r[1], sec(r[2])]);
    assert.deepEqual(
      rows,
      KIT[i].moves.map(k => [MOVES[k].move, MOVES[k].tele]),
      `第 ${i + 1} 具`,
    );
  });
  same(wild, [
    [/有人走近 (\d+) m 內，它先舉起武器行禮，約 ([\d.]+) 秒/, RULE.near, RULE.greet],
    [/玩家退到 (\d+) m 外，它就走回原位/, RULE.leash],
    [/第二招的前兆縮到 ([\d.]+) 秒/, TEMPER.link],
    [/玩家退開 (\d+) m，它就停在原地等/, OATH.hold.foe],
    [/被格擋後多露出 ([\d.]+) 秒破綻/, OATH.guard],
  ]);
  assert.match(wild, /蓄力偶爾拖長四成/);
  assert.equal(TEMPER.slowBy, 1.4);
  assert.match(wild, /正面連挨三下/);
  assert.equal(TEMPER.repel, 3);
  assert.match(wild, /受到的傷害多四分之一/);
  assert.equal(OATH.scar, 1.25);
});

test('花影與黑鋼騎士人偶，和 monsters.md 一樣', opt, () => {
  same(wild, [
    [/有人走近 (\d+) m 內，就聚成人形/, SHADE.near],
    [/它就學那一招，前兆約 ([\d.]+) 秒/, SHADE.tele],
  ]);
  assert.match(wild, /北段的樹間，共四具/);
  assert.equal(SPOTS.length, 4);
  const rows = table(wild);
  const own = Object.values(MIMIC).filter(m => m.own);
  assert.equal(own.length, 2);
  for (const m of [...own, ...Object.values(G_MOVES)]) assert.equal(sec(rows[m.move]), m.tele, m.move);
});
