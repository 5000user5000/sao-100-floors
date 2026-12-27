// 掛在麻纜上滑過去：航標和曬索亭之間的滑索，以及落水以後被暗潮送回岸上。
import { T, Batch, iron, metal, pi, ring, round, wood } from './kit.js';
import { onStage } from './foes.js';
import { anchor } from './tide-scene.js';
import { LEVEL, buoys, isle, landing, refuge, spotOf } from './tide-plan.js';

const { atan2, hypot, min, sin, PI } = Math;
const clamp = (v) => min(1, Math.max(0, v)),
  smooth = (t) => ((t = clamp(t)), t * t * (3 - 2 * t));
// 滑索每秒走多遠，起步和收尾各慢多久。人掛在纜下面多低。
export const line = { speed: 17, ramp: 0.9, hang: 2.12 };
export const spanOf = (o) => hypot(o.x - anchor.x, o.z - anchor.z);
export const timeOf = (o) => spanOf(o) / line.speed + line.ramp;
// 走了 t 秒以後在全程的哪裡，兩頭慢中間快。
export function shareAt(t, total) {
  const { ramp } = line,
    top = 1 / (total - ramp);
  if (t <= 0) return 0;
  if (t >= total) return 1;
  if (t < ramp) return (top * t * t) / (2 * ramp);
  if (t > total - ramp) return 1 - (top * (total - t) ** 2) / (2 * ramp);
  return top * (t - ramp / 2);
}
// 站到航標石台上的位置，靠城的那一邊。
export const stand = (o) => spotOf(o.sea[0], o.sea[1] - 2.2);

// 畫面暗一下再亮起來，中間換地方。
const wait = (ms) => new Promise((next) => setTimeout(next, ms));
export async function dip(fn) {
  const shade = document.getElementById('dip');
  shade?.classList.add('on');
  await wait(260);
  await fn();
  await wait(160);
  shade?.classList.remove('on');
}

// host：wind(speed) 纜上的風聲。
export function createGlide({ trek, clash, host = {} }) {
  // 滑輪和橫桿，掛著人一起走。
  const trolley = (() => {
    const g = new T.Group(),
      b = new Batch();
    b.add(ring, metal, 0xb98a44, 0, 0.02, 0, 0.09, 0.09, 1.4);
    b.add(round, metal, iron, 0, 0.02, 0, 0.035, 0.12, 0.035, pi / 2);
    for (const s of [-1, 1]) b.b(metal, iron, s * 0.13, -0.14, 0, 0.022, 0.34, 0.022, 0, 0, s * 0.72);
    b.add(round, wood, 0x7a5230, 0, -0.27, 0, 0.022, 0.56, 0.022, 0, 0, pi / 2);
    b.finish(g);
    g.name = 'floor43_trolley';
    g.visible = false;
    trek.root.parent.add(onStage(g));
    return g;
  })();
  const { foes, feel } = clash;
  let mode = 'off',
    t = 0,
    job = null;
  const spot = new T.Vector3();
  function carried(dt) {
    const { o, back, total, from, to } = job;
    t += dt;
    const k = shareAt(t, total),
      share = back ? 1 - k : k;
    foes.mirror.along(o, share, spot);
    // 抓住纜的頭半秒把身子提上去，鬆手以後落到地上。
    const up = smooth(t / 0.55),
      down = smooth((t - total + 0.5) / 0.5),
      foot = spot.y - line.hang,
      way = back ? atan2(anchor.x - o.x, anchor.z - o.z) : atan2(o.x - anchor.x, o.z - anchor.z),
      mix = (a, b, w) => a + (b - a) * w,
      x = mix(mix(from.x, spot.x, up), to.x, down),
      z = mix(mix(from.z, spot.z, up), to.z, down),
      y = mix(mix(from.y, foot, up), to.y, down),
      speed = t > 0.55 && t < total - 0.5 ? line.speed : 4;
    host.wind?.(speed, share);
    trolley.visible = true;
    trolley.position.copy(spot);
    trolley.rotation.set(0, way, 0.05 * sin(t * 2.2));
    // 鏡頭放在斜後方。正後方會被纜繩擋住，起步時還會穿過燈。
    return { x, y, z, up: 0, facing: way, veer: 0.72, speed, pitch: 0.05, roll: 0.05 * sin(t * 2.2), jolt: 0, hang: down < 0.9 ? min(1, speed / line.speed) : null };
  }
  const api = {
    get on() {
      return mode !== 'off';
    },
    // 搭滑索。back 是從航標回城。
    ride(id, back) {
      const o = buoys.find((b) => b.id === id);
      if (mode !== 'off' || trek.carried || !o) return false;
      const from = { ...trek.at },
        end = back ? landing : stand(o);
      job = { o, back, total: timeOf(o), from, to: { x: end.x, z: end.z, y: back ? trek.ground.heightAt(end) ?? 0 : isle.top } };
      mode = 'ride';
      t = 0;
      clash.ring('dodge', { pitch: 0.7 });
      trek.carry(carried);
      return true;
    },
    // 每幀呼叫，在 trek.advance 之前。
    update() {
      if (mode !== 'ride' || t < job.total) return;
      const { to, back, o } = job;
      mode = 'off';
      job = null;
      host.wind?.(0, 0);
      trolley.visible = false;
      trek.carry(null);
      trek.avatar.setForm('relaxed', { animate: false });
      trek.to(to, back ? atan2(o.x - to.x, o.z - to.z) + PI : trek.at.yaw);
      clash.ring('thud', { pitch: 1.5, gain: 0.6 });
      if (!back) foes.surf.ripple(to.x, to.z, 3, 0.7);
      feel.emit('hurt');
    },
    // 暗潮把人推回最近站得住的地方。
    async wash(to = refuge(trek.at)) {
      if (mode !== 'off') return;
      mode = 'wash';
      const from = { ...trek.at },
        way = atan2(to.x - from.x, to.z - from.z);
      t = 0;
      trek.carry((dt) => {
        t += dt;
        return { x: from.x + sin(way) * 3 * t, z: from.z + Math.cos(way) * 3 * t, y: LEVEL - 1.5 - 0.5 * smooth(t), up: 0, facing: way + 0.6 * sin(t * 3), speed: 2, calm: true };
      });
      await dip(() => {
        trek.carry(null);
        if (to.id === 'steps') trek.to(spotOf(0, 1), 0);
        trek.to(to, way + PI);
      });
      mode = 'off';
    },
    quit() {
      if (mode === 'off') return;
      mode = 'off';
      job = null;
      host.wind?.(0, 0);
      trolley.visible = false;
      trek.carry(null);
    },
  };
  clash.wash = (to) => api.wash(to);
  return api;
}
