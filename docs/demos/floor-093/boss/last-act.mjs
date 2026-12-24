// 第四階段的收尾：停劍時的兩聲咳嗽、斬斷主根、最後一擊的裂口與樹根、她化為光片、留下那把劍。
// 發生什麼、在第幾秒，都由規則決定（rules/finale.mjs）；這裡只畫。物件的形狀在 last-props.mjs。
import { FINALE } from './rules/config.mjs';
import { PI, atan2, ease, max, min, mix, smooth, wrap } from '../core/math.mjs';
import { createLastProps } from './last-props.mjs';

const TRUNK = FINALE.trunk,
  COUGHS = [2.6, 4],
  // 負曉插在裂口前的哪裡；接下第十三劍的人站到劍後面（面向天亮的那一邊）、幾秒走到、幾秒握住（她化為光片起算，規則裡的時間）
  RELIC = { x: TRUNK.x + 1.5, y: 1.12, z: TRUNK.z + 2.9 },
  HEIR = { back: 0.42, walk: [0.7, 2.1], grab: 2.42, glow: [2.9, 0.5] };

export function createLastAct({ add, cap, me, S, sfx, say, t, sound, music, sky, SKY, scatter }) {
  const { bough, strands, boughN, crack, relic, dawn } = createLastProps({ add, cap });

  // 咳嗽沒有錄音，用鼓點代替
  function coughs(b) {
    if (b.state !== 'cough') return;
    COUGHS.forEach((at, i) => {
      if (b.t <= at || (S.coughs ?? 0) > i) return;
      S.coughs = i + 1;
      if (!i) sound.stop();
      sfx('beat', { rate: 0.5, gain: 0.9 });
      say(t(i ? 'b4.cough2' : 'b4.cough1'), '', 1.6);
    });
  }

  // 斬斷主根：翼散落、光環熄滅、極光回到天上
  function release(b) {
    if (b.state === 'oath' && b.t > 1.58 && !S.cut) {
      S.cut = b.released = true;
      sfx('cut');
      sfx('burst');
      scatter.fire(scatter.wings, b.x, b.z, b.f);
      sky?.setPreset(SKY.base);
      say(t('b4.released'), t('b4.releasedSub'), 4);
    }
    if (b.released && b.bar < 3) {
      cap.wings.feathers.visible = cap.wings.twigs.visible = cap.halo.visible = cap.roots.mesh.visible = false;
      cap.sword.blade.emissiveIntensity = 0.12;
      cap.sword.aura.uniforms.uA.value = 0;
    }
  }

  // 最後一擊：主根回來找她、樹幹裂開
  function lastBlow(dt, g) {
    const b = g.boss,
      end = b.state === 'crack' || (g.over && b.fin && b.state === 'freed'),
      pull = b.state === 'pull';
    bough.visible = pull || end || g.why === 'crack';
    if (bough.visible)
      for (const m of strands)
        m.geometry.setDrawRange(0, Math.floor((boughN / 42) * (pull ? smooth(b.t / b.dur / 0.7) : 1)) * 42);
    crack.visible = pull || end;
    if (!crack.visible) return;
    const u = crack.material.uniforms;
    u.uT.value += dt;
    u.uP.value = pull ? 0.25 * smooth(b.t / b.dur) : min(1, u.uP.value + dt * 1.6);
    u.uEnd.value = g.over ? max(0, 1 - b.t / 1.4) : 0;
  }

  // 她確認有人醒來，化為光片。負曉留在裂口前
  function farewell(g) {
    const b = g.boss;
    if (b.state !== 'freed' || !b.fin) return;
    if (b.t > 1.9 && !S.gone) {
      S.gone = true;
      scatter.fire(scatter.shards, b.x, b.z);
      sfx('win', { gain: 0.4 });
      if (!g.heir) say(t('b4.relicStone'), t('b4.relicStoneSub'), 2.4);
    }
    if (g.heir && b.t > HEIR.grab + 0.2 && !S.drawn) {
      S.drawn = true;
      sfx('parry', { rate: 0.55, gain: 0.7 });
      say(t('b4.relic'), t('b4.relicSub'), 1.6);
    }
    // 所有配樂停下之後，鋼琴補上動機的最後一個音
    if (b.t > 3.6 && !S.final) {
      S.final = true;
      music?.cue('last-note', { resume: false });
    }
    if (!S.gone) return;
    cap.root.visible = smooth((b.t - 1.9) / 0.7) < 0.5;
    relic.visible = true;
    relic.position.set(RELIC.x, RELIC.y, RELIC.z);
    relic.rotation.set(PI, 0.6, 0.12);
    // 握住之後，劍跟著他的手走
    const held = g.heir ? smooth((b.t - HEIR.grab) / 0.1) : 0;
    if (held > 0) {
      me.sword.group.updateWorldMatrix(true, false);
      me.sword.group.matrixWorld.decompose(hand.at, hand.turn, hand.size);
      relic.position.lerp(hand.at, held);
      relic.quaternion.slerp(hand.turn, held);
    }
    dawn.uRise.value = g.heir ? smooth((b.t - HEIR.glow[0]) / HEIR.glow[1]) : 0;
  }

  // 接下第十三劍的人：她散去的時候走到劍後面，握住、拔起來。勝負已經定了，只動畫面
  const hand = { at: relic.position.clone(), turn: relic.quaternion.clone(), size: relic.scale.clone() };
  function draw(dt, g) {
    const b = g.boss,
      p = g.player;
    if (b.state !== 'freed' || !b.fin || !g.heir) return;
    S.stood ??= { x: p.x, z: p.z, f: p.f };
    me.hero?.behind(0); // 從她身後走過去，不要透出藍色的輪廓
    const [from, to] = HEIR.walk,
      k = smooth((b.t - from) / (to - from)),
      goal = { x: RELIC.x, z: RELIC.z - HEIR.back };
    Object.assign(p, { state: 'free', knock: null, seek: null, save: null });
    p.x = mix(S.stood.x, goal.x, k);
    p.z = mix(S.stood.z, goal.z, k);
    // 走的時候看路，快到了就轉向劍與天亮的方向
    const way = k < 0.75 && b.t > from ? atan2(goal.x - S.stood.x, goal.z - S.stood.z) : k > 0 ? 0 : p.f;
    p.f += wrap(way - p.f) * ease(9, dt);
    if (b.t > from) me.hero?.stow(true); // 自己的劍收回背上
    if (b.t > to - 0.1) p.relic = b.t - HEIR.grab;
  }

  return {
    update(dt, g) {
      draw(dt, g);
      coughs(g.boss);
      release(g.boss);
      lastBlow(dt, g);
      farewell(g);
    },
    clear() {
      S.stood = null;
      S.drawn = false;
      dawn.uRise.value = 0;
      me.hero?.stow(false);
      me.hero?.behind(1);
      relic.visible = crack.visible = bough.visible = false;
      crack.material.uniforms.uP.value = 0;
    },
  };
}
