// 四招連擊的鏡頭（層主 2026-12-25：沒有魄力和威壓）。疊在平常的鏡頭之後，S.art 是蓋過去幾成。
// 手機直拿時左右只看得到 40 度：太近就只剩兩個背影，看不到招式多大，所以每一段都要同時看得到兩個人和腳下的地（層主 2026-12-25：鏡頭太靠近，視野太小）。
//   起手：貼在玩家肩後，仰看她。櫻滅先拍花捲上劍身；終末先拍她的臉，抬眼的那一刻鏡頭被震退。
//   連斬：繞到側面，兩個人面對面，每一劍都在畫面正中央。
//   斷想出劍：一下子拉高拉遠，看得到光牆滾出去。
//   櫻滅踏地之後：從地面往上拍，她在下、浮在半空的人在上。
//   終末飛起來之後：從玩家背後斜斜往上看，她懸在頭頂，頭朝下衝下來。落地：退到側面，看得到整片裂開的庭院。
import * as THREE from 'three';
import { CFG } from './rules/config.mjs';
import { BURST } from './fx/pane.mjs';
import { GAZED } from './poses/last-arts-pose.mjs';
import { hitsOf } from './rules/last-arts.mjs';
import { PI, cos, ease, hypot, max, min, mix, sin, smooth } from '../core/math.mjs';

const V = () => new THREE.Vector3();
// 落地之後，鏡頭還要留幾秒
const STAY = { endgame: 0.25, reverie: 0.35, sakura: BURST + 0.55, demise: 1.5 };

export function createArtShot({ game, S, camera, calm = () => false }) {
  const eye = V(),
    aim = V(),
    eyeNow = V(),
    aimNow = V(),
    look = V();
  let on = false,
    left = 0,
    last = null,
    // jump：這一格直接切過去，不補間。補間會從玩家身體裡穿過去
    jump = false,
    shown = '',
    // 視野收成幾成（1 是照平常）
    zoom = 1,
    zoomNow = 1;
  // 以 c 為中心、從 u 方向轉 a 弧度、退 r 公尺、高 y
  const orbit = (c, u, a, r, y) => eye.set(c.x + (u.x * cos(a) + u.z * sin(a)) * r, y, c.z + (u.z * cos(a) - u.x * sin(a)) * r);
  function frame(b, p, q, k, t, tall) {
    const T = hitsOf(k),
      m = CFG.moves[k],
      end = T.at(-1).t,
      dx = p.x - b.x,
      dz = p.z - b.z,
      d = hypot(dx, dz) || 1,
      // 由她指向玩家
      way = { x: dx / d, z: dz / d },
      mid = { x: (b.x + p.x) / 2, z: (b.z + p.z) / 2 },
      up = p.air ?? 0,
      first = T[0].t;
    // 起手：慢慢推近
    const wind = (w, close = 0) => {
      const r = (tall ? 5 : 4.5) - 0.5 * w - close,
        s = tall ? 1.3 : 1.7;
      eye.set(p.x + way.x * r + way.z * s, tall ? 2.3 : 1.9, p.z + way.z * r - way.x * s);
      aim.set(mix(b.x, p.x, 0.25), k === 'reverie' ? 1.5 : 1.25, mix(b.z, p.z, 0.25));
      return 7;
    };
    // 連斬：側面。她和玩家各佔一邊
    const side = (r = 0) => {
      // 直拿時左右很窄：兩個人離得越開就退得越遠，誰都不能被切在畫面外
      orbit(
        mid,
        way,
        tall ? 0.86 : 0.98,
        (tall ? 6.3 : 5.4) + max(0, d - 2.3) * (tall ? 1.6 : 0.8) + r + up * 0.9,
        1.7 + up * 0.25,
      );
      aim.set(mid.x, 1.16 + up * 0.62, mid.z);
      return 11;
    };
    // 特寫：站到玩家前面，從低處看她
    const cutTo = id => {
      jump = shown !== id;
      shown = id;
    };
    const close = (r, s, y, h) => {
      cutTo('close');
      eye.set(b.x + way.x * r + way.z * s, y, b.z + way.z * r - way.x * s);
      aim.set(b.x, h, b.z);
      return 6;
    };
    if (k === 'demise') {
      if (t < GAZED) return close(tall ? 2.6 : 2.3, 0.55, 1.24, 1.3);
      if (t < first - 0.2) return wind(0.3) + 7;
      if (t < m.rise - 0.05) return side(t > T[10].t - 0.2 ? 0.3 : 0);
      if (t < end - 0.02 && q?.mark) {
        // 從玩家背後斜斜往上看：玩家全身在下面，她在上半部。偏一點角度，才看得出她是頭朝下衝下來
        const a = q.way ?? 0,
          w = smooth((t - m.rise) / 0.5),
          near = smooth((t - (end - m.drop)) / m.drop),
          back = (tall ? 3.9 : 4.2) + 0.7 * near,
          s = tall ? 2.3 : 2.8;
        eye.set(q.mark.x - sin(a) * back + cos(a) * s, mix(1.5, 1, w), q.mark.z - cos(a) * back - sin(a) * s);
        // 直拿時上面四分之一是血條：她要停在畫面正中間
        aim.set(q.mark.x + sin(a) * 1.4, mix(1.6, tall ? 3.55 : 3.1, w) - 1.7 * near, q.mark.z + cos(a) * 1.4);
        zoom = mix(1, 0.92, w) + 0.08 * near;
        return near > 0 ? 12 : 6;
      }
      const c = q?.mark ?? last?.mark ?? p,
        a = (q?.way ?? last?.way ?? 0) + 2.05,
        r = tall ? 8.4 : 9;
      eye.set(c.x + sin(a) * r, tall ? 4.2 : 3.7, c.z + cos(a) * r);
      aim.set(c.x, 0.7, c.z);
      return 20;
    }
    if (k === 'sakura' && t < first - 0.42) return close(tall ? 2.9 : 2.6, -0.6, 1.1, 1.3);
    if (k === 'sakura' && t < first) {
      cutTo('side');
      return side(0.4);
    }
    if (k === 'sakura' && t >= m.stomp - 0.35) {
      if (t < end + 0.02 && up < 0.3) {
        orbit(mid, way, 0.9, (tall ? 6.4 : 5.6) + max(0, d - 2.3) * 1.2, 1);
        aim.set(mid.x, 1.12, mid.z);
        return 9;
      }
      if (t < end + 0.02) {
        // 從地面往上拍：她在下，被打上天的人在上
        orbit(b, way, 0.82, (tall ? 5.9 : 5.6) + up * 0.7, 0.7);
        aim.set(mix(b.x, p.x, 0.45), 1.05 + up * 0.62 + (b.air ?? 0) * 0.3, mix(b.z, p.z, 0.45));
        return 9;
      }
      orbit(mid, way, 1.2, tall ? 8 : 8.2, 2.8);
      aim.set(mid.x, 1.3, mid.z);
      return 14;
    }
    if (k === 'reverie') {
      // 每一劍：出劍前半秒貼近，出劍的瞬間拉高拉遠
      const next = T.find(h => h.t > t - 0.02),
        was = [...T].reverse().find(h => h.t <= t - 0.02);
      if (was && (!next || t - was.t < 0.55)) {
        const r = tall ? 6.6 : 7;
        eye.set(p.x + way.x * r + way.z * 1.4, tall ? 7.6 : 6.4, p.z + way.z * r - way.x * 1.4);
        aim.set(mix(b.x, p.x, 0.25), 0.4, mix(b.z, p.z, 0.25));
        return 17;
      }
      return wind(next ? smooth((t - (was?.t ?? 0) - (was ? 0.5 : 0)) / 0.7) : 0, -1) * 0.75;
    }
    if (t < first - 0.12) return wind(smooth(t / (first - 0.25)), 0.1);
    // 終局：停住的那一下，低低地仰看她把劍舉過頭
    if (k === 'endgame' && t > T[3].t + 0.16 && t < end - 0.04) {
      orbit(mid, way, 0.66, (tall ? 6 : 5.2) + max(0, d - 2.3) * 1.2, 0.9);
      aim.set(mix(b.x, p.x, 0.4), 1.5, mix(b.z, p.z, 0.4));
      return 9;
    }
    return side();
  }
  return {
    // 回傳現在蓋過去幾成
    update(dt) {
      const g = game(),
        b = g.boss,
        q = b.state === 'art' && !g.over ? b.art : null,
        tall = camera.aspect < 1;
      if (q) {
        last = { k: q.k, t: q.t, id: q.id, mark: q.mark && { ...q.mark }, way: q.way };
        left = STAY[q.k];
      } else if (left > 0) {
        left -= dt;
        last.t += dt;
      }
      const live = !!q || (left > 0 && !g.over && ['recover', 'stagger'].includes(b.state) && b.target === 'player');
      S.art = (S.art ?? 0) + ((live ? 1 : 0) - (S.art ?? 0)) * ease(live ? 9 : 3.6, dt);
      if (S.art < 0.01) {
        S.art = 0;
        on = false;
        shown = '';
        return 0;
      }
      if (last && (live || on)) {
        zoom = 1;
        const rate = live ? frame(b, g.player, q, last.k, last.t, tall) : 3;
        if (!on) {
          eyeNow.copy(eye);
          aimNow.copy(aim);
          on = true;
        }
        if (jump) {
          eyeNow.copy(eye);
          aimNow.copy(aim);
          S.art = 1;
          jump = false;
        }
        const e = ease(calm() ? min(rate, 6) : rate, dt);
        eyeNow.lerp(eye, e);
        aimNow.lerp(aim, e);
        zoomNow += (zoom - zoomNow) * e;
      }
      const R = hypot(eyeNow.x, eyeNow.z);
      if (R > 35) {
        eyeNow.x *= 35 / R;
        eyeNow.z *= 35 / R;
      }
      // 平常的鏡頭現在看著哪裡：取同樣距離的一點，兩邊才混得起來
      const far = eyeNow.distanceTo(aimNow);
      look.set(0, 0, -far).applyQuaternion(camera.quaternion).add(camera.position).lerp(aimNow, S.art);
      camera.position.lerp(eyeNow, S.art);
      camera.lookAt(look);
      const wide = mix(1, zoomNow, S.art);
      if (Math.abs(wide - 1) > 0.004) {
        camera.fov *= wide;
        camera.updateProjectionMatrix();
      }
      // 每一劍順著劍路推一下
      const j = max(0, S.jab ?? 0);
      if (j > 0.01 && !calm()) {
        const a = ((S.jabAt ?? 0) * PI) / 180,
          k = j * j * 0.05;
        camera.translateX(cos(a) * k);
        camera.translateY(sin(a) * k);
        camera.rotateZ(-cos(a) * j * 0.02);
      }
      camera.updateMatrixWorld();
      (S.eyeAt ??= V()).copy(camera.position);
      return S.art;
    },
    rest(dt) {
      S.jab = max(0, (S.jab ?? 0) - dt * 7);
    },
    clear() {
      S.art = 0;
      S.jab = 0;
      left = 0;
      on = false;
      shown = '';
      last = null;
    },
  };
}
