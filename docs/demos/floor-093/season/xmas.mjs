// 聖誕點燈（層主 2026-12-25：聖誕樹、煙火、聖誕雪橇，12/24～12/26）。只在那幾天、只在守誓騎士城載入，其他時候一個位元組都不下載。
// 進城時點燈：「聖夜」→ 燈由下往上亮 → 雪橇飛來繞樹一圈、放下禮物 → 煙火。走到樹旁可以再放一次，放著不管每隔幾分鐘也會自己放。
//   哪幾天：day.mjs；時間表、路線、節目：show.mjs；樹：tree.mjs；雪橇：sleigh.mjs；煙火：fireworks.mjs；雪：snow.mjs；大字：title.mjs
import * as THREE from 'three';
import { clamp, ease, hypot, min, PI, sin } from '../core/math.mjs';
import { disposeTree } from '../core/dispose.mjs';
import { createPrimer } from '../core/prime.mjs';
import { GIFTS, SHOW, SONG, TREE } from './show.mjs';
import { createTree } from './tree.mjs';
import { createSleigh } from './sleigh.mjs';
import { createFireworks } from './fireworks.mjs';
import { createSnow } from './snow.mjs';
import { createNightTitle } from './title.mjs';

const NEAR = [7.5, 9], // 走到樹旁幾公尺出現「再放一次」、離開幾公尺收起
  LATE = 0.32, // 煙火很遠：光先到，聲音晚幾秒
  CLIMB = 1.4, // 升空的咻聲多長，綻開前剛好收掉
  APART = 1.1; // 兩聲咻至少隔幾秒，不會疊成一片
// 一次遊玩只有第一次進城會自動點燈；之後進城，樹已經亮著
let kindled = false;

export async function createXmas({ zone, root: place, stage, env, ctx, low }) {
  const { sky, renderer, camera, flash, t } = ctx,
    { mats } = stage,
    root = new THREE.Group(),
    atlas = await new THREE.TextureLoader().loadAsync(new URL('./tex/atlas.webp', import.meta.url).href);
  root.name = 'xmas';
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.anisotropy = 4;
  const [tree, fire] = await Promise.all([
      createTree({ mats, env, atlas, low }),
      sky
        ? createFireworks({ THREE, sky, scene: ctx.scene, wide: camera.aspect > 1 }).catch(
            e => (console.warn('[floor-093] 聖誕煙火放不了，其他照常', e), null),
          )
        : null,
      ctx.sound
        ?.more?.(new URL('./sounds/', import.meta.url))
        .catch(e => console.warn('[floor-093] 聖誕音效沒有載到，其他照常', e)),
    ]),
    sleigh = createSleigh({ env, atlas, paper: tree.paper, clock: mats.uT }),
    snow = createSnow({ count: low ? 620 : 1500, sharp: renderer.getPixelRatio() }),
    title = createNightTitle({ t, calm: () => flash.calm });
  root.add(tree.root, sleigh.root, sleigh.drops, sleigh.dust, snow.mesh);
  // 先把著色器編好，第一次看到時才不會卡
  await renderer.compileAsync?.(root, camera, ctx.scene).catch(() => {});
  const gone = () => !root.parent;
  if (zone.S.gone || zone.dead) {
    fire?.dispose();
    title.dispose();
    disposeTree(root);
    return null;
  }
  stage.scene.add(root);
  // 樹、雪橇、禮物、煙火都先在顯示卡上準備好，一格兩件：等到飛過來、放下禮物的那一刻才準備，畫面會頓一下
  const primer = createPrimer({ renderer, scene: ctx.scene, camera });
  for (const o of [root, fire?.mesh]) if (o) primer.add(o);
  // 樹會擋路
  const { limit } = stage,
    R = TREE.r + 0.35;
  stage.limit = p => {
    const q = limit(p),
      dx = q.x - TREE.x,
      dz = q.z - TREE.z,
      d = hypot(dx, dz);
    if (d >= R) return q;
    q.x = TREE.x + (d ? dx / d : 0) * R;
    q.z = TREE.z + (d ? dz / d : 1) * R;
    return limit(q);
  };
  const hemi = place.children.find(o => o.isHemisphereLight),
    base = hemi?.color.clone(),
    tint = new THREE.Vector3(),
    glow = new THREE.Vector3(),
    warm = new THREE.Color(),
    sfx = (n, o) => ctx.sound?.sfx(n, o);
  // 配樂：另外再加一首。樂器用城裡已經載好的錄音，只多下載樂譜
  if (ctx.music && !ctx.music.has('carol'))
    fetch(new URL('./sounds/carol.json', import.meta.url))
      .then(r => (r.ok ? r.json() : Promise.reject(new Error(r.status + ' carol.json'))))
      .then(spec => ctx.music.add('carol', spec, 1))
      .catch(e => console.warn('[floor-093] 平安夜沒有載到，配樂照舊', e));
  let clock = -1, // 表演到第幾秒；負的是沒有在演
    rest = kindled ? SHOW.rest * 0.25 : 2.9,
    opening = false, // 這一次要不要點燈
    near = false,
    told = false,
    heard = 0,
    risen = 0,
    whistled = -9,
    bells = 0,
    ring = 1.5,
    rung = 0,
    lift = 0;
  tree.light(kindled ? 1 : 0);
  const cue = (from, to, at) => from < at && to >= at,
    start = () => {
      // 燈已經亮著（再放一次）：不必再寫字、點燈，直接從音樂開始之前接著演
      opening = !tree.lit;
      clock = opening ? 0 : SONG.at - 0.5;
      if (opening) {
        title.show();
        sfx('ink', { gain: 0.95 });
      } else sfx('star', { gain: 0.7 });
      heard = risen = 0;
      whistled = -9;
      kindled = true;
    };
  const api = {
    get near() {
      return near && clock < 0 && zone.S.on && !zone.S.act;
    },
    // 還有幾件沒準備好（檢查用）
    get cold() {
      return primer.left;
    },
    // 正在演第幾秒（檢查用）
    get at() {
      return clock;
    },
    // 現在該不該放〈平安夜〉（zones/castle.mjs 的 music 每格問）
    get song() {
      return clock >= SONG.at && clock < SHOW.end;
    },
    again() {
      if (!api.near) return false;
      start();
      return true;
    },
    start,
    update(dt, p, time) {
      if (gone()) return;
      primer.step();
      const on = zone.S.on;
      // 還沒點過燈：等玩家從門裡走出來、鏡頭繞回背後、「轉移門已啟動」的字收掉。從別的城門進來的，走到廣場附近才開始
      if (clock < 0 && on && !zone.S.act) {
        rest -= dt;
        if (rest <= 0 && hypot(p.x - TREE.x, p.z - TREE.z) < 75) start();
      }
      if (clock >= 0) {
        const was = clock,
          calm = flash.calm;
        clock += dt;
        // 畫面慢了就追上配樂，最後一發煙火才會落在最高的那個音上
        const beat = ctx.music?.state().now === 'carol' ? ctx.music.beat : null;
        if (beat !== null) {
          const want = SONG.at + (beat * 60) / SONG.bpm;
          if (Math.abs(want - clock) < 2.5) clock += (want - clock) * ease(1.6, dt);
        }
        const [a, b] = SHOW.lights;
        if (opening) {
          tree.light(clamp((clock - a) / (b - a)));
          if (clock >= b) tree.lit = true;
          if (cue(was, clock, a)) sfx('kindle', { gain: 0.9 });
          if (cue(was, clock, SHOW.star)) sfx('star', { gain: 0.9 });
        }
        const s = clock - SHOW.sleigh,
          landed = sleigh.update(s, time, dt, camera),
          at = sleigh.at;
        if (at) {
          bells -= dt;
          const far = hypot(at.x - camera.position.x, at.y - camera.position.y, at.z - camera.position.z);
          if (bells <= 0) {
            bells = 0.92;
            const pan = panOf(at, camera);
            sfx('bells', { gain: clamp(1.15 - far / 150, 0, 0.8), pan });
            // 滑過空中的風聲：飛到廣場上方才聽得到，從樹前面經過時最大聲
            if (far < 84) sfx('glide', { gain: clamp(1.3 - far / 68), pan });
          }
          for (const g of GIFTS)
            if (cue(was - SHOW.sleigh, s, g.at)) sfx('toss', { gain: clamp(1.2 - far / 90), pan: panOf(at, camera) });
        }
        if (landed) sfx('gift', { gain: 0.8 });
        // 煙火：減少閃爍開著時不放
        const f = clock - SHOW.fire;
        if (fire && !calm && f > -3) {
          const k = fire.update(f, tint);
          const side = x => 0.8 * sin((x.az * PI) / 180);
          while (risen < fire.flashes.length && f >= fire.flashes[risen].t + LATE - CLIMB) {
            const x = fire.flashes[risen++];
            if (f - whistled < APART) continue;
            whistled = f;
            sfx('rise', { gain: 0.6 + 0.25 * x.k, pan: side(x) });
          }
          while (heard < fire.flashes.length && f >= fire.flashes[heard].t + LATE) {
            const x = fire.flashes[heard++];
            if (x.word) sfx('spell', { gain: 0.9 });
            sfx(x.big ? 'grand' : 'firework', { gain: (x.big ? 0.95 : 0.34 + 0.3 * x.k) * (x.k < 0.55 ? 0.7 : 1), pan: side(x) });
            if (heard % 3 === 0) sfx('crackle', { gain: 0.34 });
          }
          lift += (k - lift) * ease(18, dt);
        } else {
          fire?.hide();
          lift *= 1 - ease(6, dt);
        }
        if (clock > SHOW.end) {
          clock = -1;
          rest = SHOW.rest;
          fire?.hide();
        }
      } else {
        lift *= 1 - ease(4, dt);
        sleigh.update(-1, time, dt, camera);
      }
      if (hemi) {
        hemi.color.copy(base).lerp(warm.setRGB(0.35 + tint.x, 0.35 + tint.y, 0.35 + tint.z), min(0.75, lift * 0.6));
      }
      // 煙火照亮廣場：core/walk-zone.mjs 每格設天光時乘上這個數
      stage.flare = 1 + lift * 0.55;
      glow.copy(tint).multiplyScalar(lift * 0.22);
      tree.update(time, camera);
      snow.update(time, p, camera, renderer, glow);
      // 從點燈到煙火放完，站著不動的話鏡頭稍微抬起來。橫的螢幕上下比較窄，煙火寫字那幾秒再抬高一點，字才不會被切掉
      const still = clock > 0.2 && clock < SHOW.end - 1 && !zone.S.mx && !zone.S.my && hypot(p.x, p.z - 320) < 60,
        words = camera.aspect > 1 && clock > SHOW.fire - 1.5 && clock < SHOW.fire + 4.5,
        look = still ? (words ? 1.7 : 1) : 0,
        now = zone.S.gaze ?? 0;
      zone.S.gaze = now + (look - now) * ease(look ? 0.9 : 3, dt);
      const d = hypot(p.x - TREE.x, p.z - TREE.z);
      near = d < (near ? NEAR[1] : NEAR[0]);
      // 樹本身：燈亮著、走近了才聽得到，晶石與花燈被風碰響。煙火在放的時候讓開
      if (tree.lit && d < 13 && clock < SHOW.fire) {
        ring -= dt;
        if (ring <= 0) {
          ring = 2.2 + 2.4 * ((rung++ * 0.618) % 1);
          sfx('tinkle', { gain: clamp(1.25 - d / 13, 0.25), pan: panOf(TREE_TOP, camera) });
        }
      }
      if (near && !told && clock < 0 && on) {
        told = true;
        zone.say(t('xmas.tree'), t(ctx.touch ? 'xmas.againTouch' : 'xmas.again'), 4);
      }
    },
    dispose() {
      primer.clear();
      fire?.dispose();
      title.dispose();
      // 先釋放形狀與貼圖再拿掉：拿掉之後，地圖自己的清理就找不到它們了
      disposeTree(root);
      root.removeFromParent();
    },
  };
  if (kindled) tree.lit = true;
  return api;
}
const TREE_TOP = new THREE.Vector3(TREE.x, 4, TREE.z),
  side = new THREE.Vector3();
function panOf(p, camera) {
  side.copy(p).project(camera);
  return clamp(side.z > 1 ? 0 : side.x * 0.7, -0.9, 0.9);
}
