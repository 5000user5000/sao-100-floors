// 她的劍：沿著劍尖走過的路畫劍光，劍尖碰到石板時拖出火星與刮痕。
import * as THREE from 'three';
import { createSwordTrail } from '../../../shared/sword-trail/sword-trail.js';
import { FINALE } from './rules/config.mjs';
import { hitsOf } from './rules/last-arts.mjs';
import { max, min } from '../core/math.mjs';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// 十三劍的劍光要柔：共用模組的劍光外緣是一條硬白邊，看起來像一片薄膜。只換這一條帶子的著色器，uSoft 是 0 就和原本一模一樣
const SOFT = (m, soft) => {
  // 共用模組改寫過的話，下面的取代會悄悄沒作用。寧可報錯，也不要看起來怪怪的卻找不到原因
  if (!m.fragmentShader.includes('void main(){') || !/}\s*$/.test(m.fragmentShader))
    throw new Error('共用的劍光著色器改版了，boss/blade.mjs 的 SOFT 要跟著改');
  m.uniforms.uSoft = soft;
  m.fragmentShader = m.fragmentShader.replace('void main(){', 'uniform float uSoft;\nvoid main(){').replace(
    /}\s*$/,
    `  float rim = exp(-pow((p.x - .78) / .15, 2.)) * smoothstep(1., .86, p.x), body = pow(smoothstep(0., .8, p.x), 1.7) * smoothstep(1., .8, p.x), k = (body * (.18 + .5 * streak) + rim * .75) * smoothstep(0., .8, p.y) * p.z;
  gl_FragColor = mix(gl_FragColor, vec4(mix(tint, vec3(1.), rim * .5) * k * 1.15, k * .25), uSoft);
}`,
  );
};

export function createBlade({ root, camera, phone, cap, arts, sfx, game }) {
  /* ---------- 沿著劍身走的劍光：團長每一次揮劍都有。光還在時是極光青，歸誓之後只剩鋼的白 ---------- */
  const trail = createSwordTrail({
      THREE,
      scene: root,
      camera,
      colors: {
        lit: { color: '#7df0e0', inner: 0.3 }, heavy: { color: '#c9fff6', inner: 0.06 }, bare: { color: '#dfe6ee', inner: 0.35 },
        // 十三劍：前六劍冷、後六劍暖，和劍壓同色（fx/thirteen-fx.mjs 的 TONE）
        blossom: { color: '#ff9fc4', inner: 0.12 }, sapphire: { color: '#5f8bff', inner: 0.1 },
        sleeping: { color: '#a99bff', inner: 0.08 }, waking: { color: '#ff9fc0', inner: 0.08 },
      },
      level: phone ? 'phone' : 'full',
    }),
    soft = { value: 0 },
    hilt = V(),
    tip = V(),
    last = V();
  // 共用模組加進場景的第一個物件就是劍光那條帶子
  SOFT(root.children.find(o => o.isMesh && o.geometry.attributes.shade && o.geometry.attributes.params).material, soft);
  const lookOf = b => {
    const f = b.fin;
    if (b.art) return { sakura: 'blossom', demise: 'sapphire', reverie: 'heavy' }[b.art.k] ?? 'bare';
    if (b.bar < 3) return arts.heavy(b.move) ? 'heavy' : 'lit';
    return f?.phase === 'done'
      ? 'bare'
      : (f?.n ?? 0) + (f?.phase === 'swords' && f.dur - f.t < 0.2 ? 1 : 0) > 6
        ? 'waking'
        : 'sleeping';
  };
  let cutting = false;
  function swing(dt, b) {
    soft.value = b.state === 'oath' || (b.bar === 3 && b.fin?.phase !== 'done') ? 1 : 0;
    const f = b.fin,
      still = ['wing', 'embrace', 'roots', 'stance'].includes(b.move),
      live =
        (b.state === 'strike' && !still) ||
        (b.state === 'tele' && b.dur - b.t < 0.15 && !still && b.move !== 'petal') ||
        (b.state === 'finale' &&
          ((f.phase === 'swords' && (f.dur - f.t < 0.16 || (f.n % 4 && f.t < 0.12))) ||
            (f.phase === 'gap' && f.t < 0.14) ||
            (f.phase === 'raise' && f.dur - f.t < 0.15) ||
            (['caught', 'sheathe'].includes(f.phase) && f.t < 0.14))) ||
        (b.state === 'art' && hitsOf(b.art.k).some(h => b.art.t > h.t - 0.09 && b.art.t < h.t + 0.1)) ||
        (b.state === 'oath' && b.t > FINALE.release.cut - 0.06 && b.t < FINALE.release.cut + 0.34);
    if (live) {
      const s = cap.sword.group;
      s.updateWorldMatrix(true, false);
      hilt.set(0, 0.16, 0).applyMatrix4(s.matrixWorld);
      tip.set(0, cap.sword.tip, 0).applyMatrix4(s.matrixWorld);
      if (!cutting || tip.distanceTo(last) > 0.01) trail.sample(hilt, tip, lookOf(b), { hand: 0 });
      if (b.bar < 3) arts.wake(tip, arts.heavy(b.move));
      last.copy(tip);
      cutting = true;
    } else {
      if (cutting) trail.end(0);
      cutting = false;
      arts.rest();
    }
    trail.update(dt);
    scrape(dt, b);
  }
  // 劍尖碰到石板：刮出霜屑與聲音（拒步的前兆、重劈之後把劍拖回來）
  const point = V(),
    was = V(),
    moved = V();
  let scraped = 0;
  function scrape(dt, b) {
    scraped = max(0, scraped - dt);
    if (!cap.root.visible || b.air || !['tele', 'strike', 'recover', 'dim', 'claim'].includes(b.state)) {
      was.y = 9;
      return;
    }
    const s = cap.sword.group;
    s.updateWorldMatrix(true, false);
    point.set(0, cap.sword.tip, 0).applyMatrix4(s.matrixWorld);
    const v = moved.copy(point).sub(was).length() / max(dt, 0.001),
      touching = point.y < 0.13 && was.y < 0.3;
    was.copy(point);
    if (!touching || v < 1.6 || v > 60) return;
    point.y = 0.04;
    if (Math.random() < dt * 45) arts.frost.throw(point, moved.normalize().multiplyScalar(0.5).setY(0.5), 1);
    if (!scraped) {
      scraped = 0.7;
      sfx('drag', { gain: min(0.5, 0.14 + v * 0.03), rate: 0.85 + Math.random() * 0.25 });
    }
  }
  // 重甲的腳步：每一步踏下都有低音
  cap.onStep = (foot, v) => {
    const b = game()?.boss;
    if (!b || !cap.root.visible || b.air || ['intro', 'freed'].includes(b.state)) return;
    sfx('thud', { gain: min(0.3, 0.07 + v * 0.022), rate: 1.18 + Math.random() * 0.12 });
    if (v > 3) arts.frost.throw(point.set(foot.x, 0.05, foot.z), moved.set(0, 0.5, 0), 1);
  };
  return { swing, trail };
}
