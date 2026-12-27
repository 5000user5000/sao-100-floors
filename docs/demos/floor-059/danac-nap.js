// A nap under the Quiet Elm: one lies down beside the road, two adventurers come along it, stop, say what they think of it and go
// on. No drawing here: danac-world.js supplies the bodies, the camera and the text box. Metres and seconds.
export const BED = { x: 3, z: 244.2, yaw: Math.atan2(-0.857, -0.51) }; // the feet; the head lies by the trunk
export const EYE = { from: [8.4, 2.7, 237.6], to: [1.2, 0.8, 245] }; // y above the ground by the elm
export const NAMES = ['路過的輕甲劍士', '路過的斥候'];
// AI-written, not yet reviewed by a human. `rested`: only while Klaus sleeps here too.
export const TALKS = [
  ['「前線天天喊人手不夠，這裡倒有一個睡得這麼香的。」', '「小聲點。……說真的，我也想躺。」'],
  ['「喂，這人就這樣睡在路邊？劍都還背在背上耶。」', '「背著劍睡，要嘛是高手，要嘛是真的累壞了。」'],
  ['「迷宮塔在東北邊，這位是不是走反了？」', '「我看他是走對了，走反的是我們。」'],
  ['「我還以為是誰倒在路邊，嚇我一跳。」', '「倒下的人不會打呼。走吧，再看下去我也不想上工了。」'],
  ['「連那個老盾衛都躺平了，這棵樹會催眠嗎？」', '「別再看了，我眼皮已經開始重了。」', { rested: true }]
];
export const pickTalk = (n, rested = false) => { const list = TALKS.filter((t) => !t[2]?.rested || rested); return rested && n === 0 ? list.at(-1) : list[n % list.length]; };

const PACE = 1.55, COME = 13, GO = 11, SAY = 3.6, FADE = 0.9;
/**
 * road: [[x, z], …]. ready(): are the bodies loaded? walker(i, {x, z, yaw, moved, speed}): places adventurer i, or hides him (null).
 * say(speaker, text), dark(0–1). Without bodies one simply sleeps a moment.
 */
export function createNap({ road, ready, walker, say, dark }) {
  const legs = [0]; for (let i = 1; i < road.length; i++) legs.push(legs[i - 1] + Math.hypot(road[i][0] - road[i - 1][0], road[i][1] - road[i - 1][1]));
  const at = (s) => { let i = 1; while (i < legs.length - 1 && legs[i] < s) i++; const a = road[i - 1], b = road[i], L = legs[i] - legs[i - 1] || 1, k = (s - legs[i - 1]) / L; return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, tx: (b[0] - a[0]) / L, tz: (b[1] - a[1]) / L }; };
  let stop = 0, best = Infinity; for (let s = 0; s < legs.at(-1); s += 0.25) { const q = at(s), d = Math.hypot(q.x - BED.x, q.z - BED.z - 0.4); if (d < best) { best = d; stop = s; } }
  let phase = null, t = 0, s = 0, count = 0, talk = null, done = null, people = false, yaws = [0, 0];
  const go = (name) => { phase = name; t = 0; if (name === 'one' || name === 'two') { const i = name === 'one' ? 0 : 1; say(NAMES[i], talk[i]); } if (name === 'leave' || name === 'come') say('靜憩大榆樹', name === 'come' ? '……（風聲裡，有腳步聲沿著黃土路靠近）' : '……（腳步聲漸漸走遠）'); };
  function place(dt, speed) {
    s += speed * dt; const q = at(s);
    for (const i of [0, 1]) { const side = i ? 0.75 : -0.75, back = i ? 0.5 : 0, x = q.x - q.tz * side - q.tx * back, z = q.z + q.tx * side - q.tz * back, want = speed ? Math.atan2(q.tx, q.tz) : Math.atan2(BED.x + 0.7 - x, BED.z + 0.4 - z), turn = Math.atan2(Math.sin(want - yaws[i]), Math.cos(want - yaws[i])); yaws[i] += turn * Math.min(1, dt * 5); walker(i, { x, z, yaw: yaws[i], moved: speed * dt, speed }); }
  }
  function end() { phase = null; walker(0, null); walker(1, null); dark(0); const f = done; done = null; f?.(); }
  return {
    get active() { return !!phase; }, /** Is one seen lying down? */ get asleep() { return !!phase && phase !== 'close'; }, get phase() { return phase; }, stop,
    start({ rested = false, then } = {}) { if (phase) return; talk = pickTalk(count++, rested); done = then; go('close'); say('靜憩大榆樹', '你在樹蔭下躺平，閉上眼睛。'); },
    skip() { if (phase && phase !== 'wake') go('wake'); }, /** Ends at once, without what should follow. */ cancel() { if (phase) { done = null; end(); } },
    update(dt) {
      if (!phase) return; t += dt;
      if (phase === 'close') { dark(t / FADE); if (t >= FADE) { people = ready(); s = stop - COME; const q = at(s); yaws = [0, 1].map(() => Math.atan2(q.tx, q.tz)); if (people) go('come'); else go('quiet'); } }
      else if (phase === 'quiet') { dark(1 - t / FADE); if (t > 4) go('wake'); }
      else if (phase === 'come') { dark(1 - t / FADE); place(dt, Math.min(PACE, 0.35 + (stop - s) * 1.4)); if (s >= stop - 0.05) go('one'); }
      else if (phase === 'one' || phase === 'two') { place(dt, 0); if (t > SAY) go(phase === 'one' ? 'two' : 'leave'); }
      else if (phase === 'leave') { place(dt, Math.min(PACE, t * 1.5)); if (s > stop + GO) go('wake'); }
      else if (phase === 'wake') { dark(t / FADE); if (t >= FADE) end(); }
    }
  };
}
