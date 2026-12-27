// 單獨打開這一頁才有的事：不登入也買得到青銅劍（play/own-bag.js、legs/meadow/deeds.js 的 #offerTrade）；還沒開的路、別人的頁怎麼接；
// 舊的續玩網址、開場很久還沒好、設定開著時的手指、兩個分頁。執行：node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { damageOf, MOVES } from '../fight/moves.js';
import { OwnBag } from '../play/own-bag.js';
import { LEGS, isOpen } from '../legs/current.js';
import { SITE } from '../site.js';
import { registerHooks } from 'node:module';
import { Fireside } from '../play/fireside.js';
import { Learned } from '../play/learned.js';
import { place } from '../play/touch/layout.js';

const read = name => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');

test('打倒野豬有一張皮，給羅夫看過才買得到，買了就換上', () => {
  const deeds = new Set();
  const bag = new OwnBag(deeds);
  bag.showHide();
  bag.buyBronze();
  assert.deepEqual([[...deeds], bag.sword], [[], 'starter'], '沒有皮，什麼都不會發生');
  assert.equal(bag.beaten({ kind: 'wolf' }), false);
  assert.deepEqual([bag.beaten({ kind: 'old-boar', alike: 'boar' }), bag.beaten({ kind: 'boar' })], [true, false], '只說一次');
  bag.buyBronze();
  assert.equal(bag.hasBronze, false, '還沒給他看過');
  bag.showHide();
  assert.deepEqual([bag.hasShown('rolf'), bag.hasShown('marthe')], [true, false]);
  const before = bag.power;
  bag.buyBronze();
  assert.equal(bag.sword, 'bronze');
  assert.ok(damageOf(MOVES.basic, bag.power) > damageOf(MOVES.basic, before), '比起始的劍利');
});

test('換一段路、重新整理都還在：只看做過的事', () => {
  assert.equal(new OwnBag(new Set(['hide', 'hide-shown', 'bronze'])).sword, 'bronze');
});

test('連到同一層別人做的頁：檔案真的在；設定裡沒寫就沒有那顆鈕。還沒開的路會說，不會換頁', () => {
  for (const [name, page] of Object.entries({ cityPage: SITE.cityPage, bossRoom: SITE.bossRoom }))
    if (page) assert.ok(existsSync(new URL(`../${page}`, import.meta.url)), name);
  const gate = read('legs/meadow/scene.js').match(/\.\.\.\(SITE\.cityPage \? \[\{[^\n]* href: SITE\.cityPage[^\n]*\}\] : \[\]\)/)?.[0];
  assert.ok(gate && !/isGate/.test(gate), '西北門要按了才進城，走過門洞不會自己換頁');
  for (const leg of Object.keys(LEGS)) assert.doesNotMatch(read(`legs/${leg}/scene.js`), /href: '/, `${leg}：連結寫在 site.js`);
  assert.equal(isOpen('nowhere'), false);
  assert.match(read('main.js'), /isClosed: true, go: \(\) => hud\.say\(/);
});

// ---- 舊的續玩網址，那段路現在沒開
test('以前在外城存的網址：位置、手上提的、倒在哪裡都不用，劍和學會的照留；另開一筆，原本那一筆不改', async () => {
  const events = {};
  const wrote = [];
  const old = '?leg=outer-town&spot=12.00_3.00_1.00&at=180&carries=basket&down=well&life=1&did=hide.bronze&met=jost&potions=1&enter=';
  Object.assign(globalThis, {
    location: { search: old, reload: () => wrote.push(['reload']) },
    addEventListener: (name, run) => (events[name] = run),
    history: { pushState: (...how) => wrote.push(['push', how[2]]), replaceState(...how) { [this.state] = how; wrote.push(['replace', how[2]]); } },
  });
  const { addressWith, readAddress, rememberMute, writeAddress } = await import('../play/place-in-address.js?closed');
  assert.equal(readAddress('?leg=meadow&at=180', isOpen).closed, null);
  assert.equal(readAddress('?at=180', isOpen).params.get('at'), '180', '沒寫哪一段就是草原');
  const { params, closed } = readAddress(old, leg => leg === 'meadow');
  assert.equal(closed, 'outer-town');
  assert.deepEqual([...params.keys()].sort(), ['did', 'met', 'potions']);
  rememberMute(true);
  assert.deepEqual(wrote.splice(0), [['replace', undefined]], '在門口關聲音：不碰那一筆的網址');
  assert.equal(readAddress(old, leg => leg === 'meadow').params.get('muted'), '', '重新整理還是關著');
  assert.match(addressWith({ quality: 'phone' }), /muted=/, '在門口換畫質也帶著');
  writeAddress({ leg: 'meadow', spot: '1_2_3', at: 3, carries: null, down: null, life: null, enter: null });
  writeAddress({ at: 9 });
  assert.deepEqual(wrote.map(([how]) => how), ['push', 'replace'], '第一次另開一筆，之後改自己那一筆');
  assert.match(wrote[0][1], /leg=meadow/);
  assert.doesNotMatch(wrote[0][1], /carries|down|enter/);
  events.popstate();
  writeAddress({ at: 20 });
  assert.deepEqual(wrote.slice(2), [['reload']], '按上一頁回到舊的那一筆：重新開，不再寫它');
});

// ---- 開場很久還沒好
test('開場 30 秒還沒好：多一行字和「再試一次」，不靠任何檔案；不取消下載，好了那一行自己收掉', () => {
  const page = read('index.html');
  const [, code] = /<script>\n([\s\S]*?)<\/script>/.exec(page);
  assert.ok(page.indexOf(code) < page.indexOf('src="./boot.js"'), '在 boot.js 前面，它卡住也照樣跑');
  const again = {};
  const still = { hidden: true, querySelector: () => again };
  const timers = [];
  let reloads = 0;
  new Function('document', 'location', 'setTimeout', code)({ querySelector: name => (name === '#still' ? still : null) }, { reload: () => reloads++ }, (run, after) => timers.push([run, after]));
  assert.deepEqual([timers.length, timers[0][1], still.hidden], [1, 30000, true]);
  timers[0][0]();
  assert.equal(still.hidden, false);
  again.onclick();
  assert.equal(reloads, 1);
  assert.match(page, /<p id="still" hidden>有點久。可以繼續等，或再試一次。 <button type="button">再試一次<\/button><\/p>/);
  assert.match(read('wilds.css'), /#welcome\.ready #still \{ display: none; \}/);
});

test('檢查用的把手不擋開場：那個檔卡住，照樣走得動', () => {
  assert.doesNotMatch(read('main.js'), /await import\('\.\/play\/inspect\.js'\)/);
  assert.match(read('main.js'), /import\('\.\/play\/inspect\.js'\)\.then\(/);
});

// ---- 手機的設定
test('設定開著：手指不攻擊、不走路；打開的那一刻正按著的先放掉；關上就恢復', async () => {
  registerHooks({
    resolve(name, context, next) {
      return name.endsWith('/touch-controls.js') ? { url: `data:text/javascript,${encodeURIComponent('export const STICK = { run: .9 }; export const createTouchControls = options => (globalThis.padOptions = options, { left: false, el: {} });')}`, shortCircuit: true } : next(name, context);
    },
  });
  const classes = new Set();
  const box = { left: 569, right: 653, bottom: 58 };
  Object.assign(globalThis, { innerWidth: 667, document: { body: { classList: { contains: name => classes.has(name) } }, querySelector: () => ({ textContent: '', getBoundingClientRect: () => box }) } });
  const { Thumbs } = await import('../play/thumbs.js');
  new Thumbs({ controls: {}, buttons: {}, canPlay: () => true, shows: () => true });
  const { can, corner } = globalThis.padOptions;
  assert.equal(can(), true);
  classes.add('choosing');
  assert.equal(can(), false);
  classes.delete('choosing');
  assert.equal(can(), true);
  assert.deepEqual(corner(false), { near: 58, far: 58 });
  assert.match(read('play/hud.js'), /else onOpen\(\)/);
  assert.match(read('main.js'), /onOpen: \(\) => \{\s*controls\.letGo\(\);\s*fight\.forget\(\);/);
});

test('橫拿的手機多矮都一樣：戰鬥鈕、藥水、情境鈕（兩行字）、時鐘、坐下、「試作」，誰都不壓到誰；夠高的照舊', () => {
  // 圓的鈕記成中心和半徑，方的記成四邊；隔多遠，疊到就是負的
  const round = ({ x, y, size }) => [x, y, x, y, size / 2];
  const between = (p, q) => Math.hypot(Math.max(0, q[0] - p[2], p[0] - q[2]), Math.max(0, q[1] - p[3], p[1] - q[3])) - (p[4] ?? 0) - (q[4] ?? 0);
  for (const [w, h] of [[667, 320], [568, 320], [667, 280], [667, 256], [667, 240], [568, 232], [844, 390], [932, 430]])
    for (const inset of [0, 21])
      for (const left of [false, true]) {
        const fixed = { 時鐘: [w - 88, 14, w - 14, 58], 坐下: [w - 142, 14, w - 98, 58], 試作: [10, 8, 178, 71] };
        const { main, arc, spare, pills } = place({ w, h, acts: 4, left, safe: { bottom: inset }, corner: left ? { near: 71, far: 58 } : { near: 58, far: 71 } });
        const boxes = { ...fixed, 攻擊: round(main), 藥水: round({ ...spare, size: 52 }) };
        arc.forEach((one, i) => (boxes[`弧線${i}`] = round(one)));
        pills.forEach(({ side, bottom, height, most }, i) => {
          assert.ok(most >= 88, `${w}×${h} 情境鈕只剩 ${most} 寬`);
          const x = left ? side : w - side - most;
          boxes[`情境${i}`] = [x, h - bottom - height * 1.2, x + most, h - bottom];
        });
        const names = Object.keys(boxes);
        for (const [i, a] of names.entries()) {
          const p = boxes[a], r = p[4] ?? 0;
          assert.ok(p[0] >= r && p[1] >= r && p[2] <= w - r && p[3] <= h - r, `${w}×${h} ${a} 超出畫面 ${p.map(Math.round)}`);
          for (const b of names.slice(i + 1)) {
            const gap = p === boxes[b] || (a in fixed && b in fixed) ? 9 : between(p, boxes[b]);
            const isInside = p[0] < boxes[b][2] && boxes[b][0] < p[2] && p[1] < boxes[b][3] && boxes[b][1] < p[3];
            assert.ok(gap > -1 && !isInside, `${w}×${h}${left ? ' 對調' : ''} 底部 ${inset}：${a} 和 ${b} 隔 ${gap.toFixed(1)}`);
          }
        }
      }
  assert.deepEqual(place({ w: 844, h: 390, corner: { near: 58, far: 71 } }).pills, place({ w: 844, h: 390 }).pills);
});

// ---- 兩個分頁、關聲音
test('兩個分頁：回到前景就有另一頁學會的；火堆說過的話不會互相蓋掉', () => {
  const kept = {};
  globalThis.localStorage = { getItem: key => kept[key] ?? null, setItem: (key, value) => (kept[key] = value) };
  const [a, b] = [new Learned(null), new Learned(null)];
  a.add('reads');
  assert.equal(b.has('reads'), false);
  b.refresh();
  assert.equal(b.has('reads'), true);
  const [one, two] = [a, b].map(learned => new Fireside({ learned, day: () => '同一天' }));
  const sits = fire => fire.sits({ hasHost: false });
  const [hino, other] = [one, two].map(fire => fire.sits({ hasHost: true }));
  assert.notEqual(hino, other, '第一次坐下的那句只說一次');
  const said = [hino, other, sits(one), sits(two), sits(one), sits(two)].filter(Boolean);
  assert.ok(said.length >= 2 && new Set(said).size === said.length, `同一天說了兩次：${said}`);
  assert.deepEqual(JSON.parse(kept['aincrad.f001.fireside']).said, said);
  delete globalThis.localStorage;
});

test('關聲音：當下就寫進網址', () => {
  assert.match(read('main.js'), /function muteByHand\(\) \{\s*toggleMute\(\);[^}]*rememberMute\(sound\.muted\);/);
  assert.equal(read('main.js').match(/onMute: \(\) => muteByHand\(\)/g).length, 2, '鈕和 M 鍵都是');
});
