// 聖誕夜的煙火。形狀與畫法用共用天空的跨年煙火（docs/shared/sky/sky-fireworks.js），節目自己排（show.mjs 的 programme）。
// 共用檔改版、名字對不上時丟出錯誤，由 xmas.mjs 接住：只少了煙火，樹和雪橇照常。
import { lehmer, max, min } from '../core/math.mjs';
import { programme, WORDS } from './show.mjs';

const YEAR = 2026, // 只當成亂數種子用
  FIRST = { id: 'floor-093-xmas', day: () => [12, 25], words: () => [WORDS] };

export async function createFireworks({ THREE, sky, scene, wide = false }) {
  const [F, C] = await Promise.all([import('../../../shared/sky/sky-fireworks.js'), import('../../../shared/sky/sky-core.js')]),
    { SHAPES, PALETTES, SLOTS, wordsOf, shellOf } = F,
    night = { ...FIRST, words: () => (WORDS.every(w => hasWord(F, w)) ? [WORDS] : []) },
    shape = id => SHAPES.findIndex(s => s.id === id),
    palette = id => PALETTES.findIndex(p => p[0] === id),
    seeds = programme({ wide }),
    // 每一發換成共用模組看得懂的樣子，並分到空著的格子
    plan = () => {
      const rnd = lehmer(9393),
        free = new Array(SLOTS).fill(-99),
        out = [];
      for (const s of seeds) {
        const k = shape(s.kind[0]),
          p = palette(s.kind[1]);
        if (k < 0 || p < 0) throw new Error(`共用煙火沒有「${s.kind.join('、')}」`);
        const f = shellOf({ shape: k, palette: p, burst: s.t, az: s.az, big: s.big ? 2 : 0 }, rnd);
        Object.assign(f, { radius: s.r, el: s.el, lift: min(f.lift, s.t + 0.5) });
        const slot = free.findIndex(t => t <= s.t - f.lift);
        if (slot < 0) continue;
        f.slot = slot;
        free[slot] = s.t + f.life + 0.1;
        out.push(f);
      }
      return out.sort((a, b) => a.burst - a.lift - b.burst + b.lift);
    },
    shells = plan(),
    made = F.createFireworks(THREE, sky, { plan: () => shells, nights: [night] }),
    { at: zero } = C.fireworksNear(C.jstToMs(YEAR, 12, 25), [night]),
    parent = sky.lateGroup ?? scene,
    // 綻開時照亮地面：每一發的時間、顏色與大小。寫的字也算，亮一點點。聲音也照這份排（word：從這一發開始寫字）
    flashes = [
      ...shells.map(f => ({ t: f.burst, c: f.colA, k: f.radius / 11, az: f.az, big: f.radius > 16 })),
      ...(night.words().length ? wordsOf(YEAR, night).slice(0, WORDS.length) : []).map((w, i) => ({
        t: w.burst, c: [2.3, 1.2, 0.32], k: 0.5, az: 0, big: false, word: !i,
      })),
    ].sort((a, b) => a.t - b.t);
  made.mesh.visible = false;
  parent.add(made.mesh);
  return {
    mesh: made.mesh,
    flashes,
    // t：第一發之前是負的；回傳現在地面該多亮、什麼顏色
    update(t, tint) {
      made.update(zero + t * 1000);
      let power = 0;
      tint.set(0, 0, 0);
      for (const f of flashes) {
        const age = t - f.t;
        if (age < 0) break;
        if (age > 2.4) continue;
        const k = f.k * (Math.exp(-age * 2.6) * 0.8 + Math.exp(-age * 14) * 0.6);
        power += k;
        tint.x += (f.c[0] / 2.6) * k;
        tint.y += (f.c[1] / 2.6) * k;
        tint.z += (f.c[2] / 2.6) * k;
      }
      if (power > 0) tint.multiplyScalar(1 / max(power, 0.001));
      return min(1.4, power);
    },
    hide: () => made.hide(),
    dispose: () => made.dispose(),
  };
}
// 字的點陣由共用模組提供；它拿掉了某個字母，就不寫字，其他照放
function hasWord(F, w) {
  try {
    F.layoutOf([w]);
    return true;
  } catch {
    return false;
  }
}
