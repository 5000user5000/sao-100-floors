// 眠櫻庭的鏡頭動作：近身時繞到側後方、行禮與十三劍改成過肩、有人睡著時轉向那根樁。平常站在哪裡由 rig.mjs 決定，這裡疊在它後面。
// at 是「鏡頭以為她站的地方」（steady.mjs）：她瞬間換位時慢慢跟上，鏡頭不會甩。
import * as THREE from 'three';
import { smooth, hypot, ease, cos, sin, max, atan2, mix, PI } from '../core/math.mjs';
import { CFG, FINALE } from './rules/config.mjs';

const REL = FINALE.release,
  SIDE = 0.3; // 近身時鏡頭繞過去多少（弧度，約 17 度）
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// spot(right, y, front, 放進哪裡)：以她跪下的地方為中心的位置（last-props.mjs）
export function createLens({ game, S, camera, anti, at, spot }) {
  // 近身時鏡頭繞到側後方：正後方看過去，玩家的背影會把她整個人擋住。離遠了就回到正後方。墜櫻時退開。這裡只算幅度
  function shoulder(dt) {
    const g = game(),
      b = g.boss,
      p = g.player,
      on = !g.over && !['intro', 'oath', 'freed', 'finale'].includes(b.state),
      want = on ? SIDE * (1 - smooth((hypot(p.x - b.x, p.z - b.z) - 3) / 4)) : 0;
    S.side = (S.side ?? 0) + (want - (S.side ?? 0)) * ease(2.6, dt);
    // 墜櫻與斷想：退開、抬高，看得到整個範圍
    const wide = (b.move === 'fall' && b.state === 'tele' && b.t > 0.3) || b.art?.k === 'reverie';
    S.up = (S.up ?? 0) + ((wide ? 1 : 0) - (S.up ?? 0)) * ease(5, dt);
  }
  // 行禮時靠近她；單挑開場、十三劍與對劍改成過肩，她才不會被玩家擋住
  const eye = V(),
    aim = V(),
    eyeNow = V(),
    aimNow = V();
  function lens(dt) {
    const g = game(),
      b = g.boss,
      p = g.player,
      close = b.state === 'oath',
      end = b.state === 'freed' && b.bar === 3 && b.t < 3.7,
      relicT = b.t > 2.35,
      call = b.state === 'claim' && b.t < 1.75,
      fight = call || (b.bar === 3 && !['pull', 'crack', 'freed', 'still'].includes(b.state)),
      // 斬主根：左手抓住根之後切到她背後，割斷了再切回正面。切換的那一格不補間
      behind = close && b.t > REL.grab - 0.12 && b.t < REL.cut + 0.42,
      shot = !close || b.t > FINALE.reform.gone ? '' : behind ? 'back' : b.t < REL.cut ? 'front' : 'after',
      want = close ? smooth((b.t - 0.2) / 1) : end ? 1 : fight ? 0.9 : 0;
    S.lens = (S.lens ?? 0) + (want - (S.lens ?? 0)) * ease(4, dt);
    if (shot !== S.shot) {
      if (shot === 'back' || shot === 'after') {
        S.lens = 1;
        S.lensOn = false;
      }
      S.shot = shot;
    }
    if (S.lens < 0.005) {
      S.lensOn = false;
      return;
    }
    const q = close || end ? b : at,
      d = hypot(p.x - q.x, p.z - q.z) || 1,
      ux = (p.x - q.x) / d,
      uz = (p.z - q.z) / d,
      tall = camera.aspect < 1;
    // 舉起第十三劍：鏡頭退開、壓低、抬頭，看得到整把花刃
    if (behind) {
      // 腰的高度，從右後方看過去：左手、主根、橫在腰後的劍都在畫面裡，慢慢推近
      const k = smooth((b.t - REL.grab) / (REL.cut - REL.grab)),
        r = (tall ? 2.7 : 2.15) - 0.25 * k,
        a = b.f + PI + 0.62;
      eye.set(b.x + sin(a) * r, 1.28 - 0.1 * k, b.z + cos(a) * r);
      aim.set(b.x - sin(b.f) * 0.12, 1.12, b.z - cos(b.f) * 0.12);
    } else if (close) {
      // 她散開之後才移去中央；聚起來時退遠一點，看得到整片花與極光。玩家站得近就繞到旁邊拍，不讓背影擋住
      const Q = FINALE.reform,
        w = smooth((b.t - Q.gone - 0.3) / 0.5) * (1 - smooth((b.t - Q.back - 0.1) / 1.1)),
        at = b.to && b.t > Q.gone + 0.32 ? b.to : b,
        far = 3.1 + (tall ? 4.6 : 3.6) * w,
        ex = p.x - at.x,
        ez = p.z - at.z,
        el = hypot(ex, ez) || 1,
        a = atan2(ex, ez) + (el < far + 1.4 ? 0.7 * w : 0) + 0.34 * (1 - 0.5 * w);
      eye.set(at.x + sin(a) * far, 1.55 - 0.35 * w, at.z + cos(a) * far);
      aim.set(at.x, 1.36 + 0.75 * w, at.z);
    } else if (end) {
      if (relicT) {
        // 那把劍（與拔劍的人，last-act.mjs）放在畫面右邊三分之一，字幕才不會蓋住。直式螢幕放中間、往上抬
        if (!tall) {
          spot(-3.25, 1.12, -0.65, eye);
          spot(-0.88, 1.12, -2.98, aim);
        } else {
          spot(-4.2, 1.25, -0.3, eye);
          spot(-0.8, 0.35, -1.9, aim);
        }
      } else {
        spot(1.7, 1.5, 3.2, eye);
        spot(-0.15, 1.2, 0, aim);
      }
    } else {
      S.near =
        (S.near || 0) +
        ((b.state === 'finale' && !['still', 'caught'].includes(b.fin.phase) ? 1 : 0) - (S.near || 0)) * ease(3, dt);
      // 落劍之後再看一會：她背後的花開了才回到平常（fx/last-drop.mjs）
      const f13 = b.state === 'finale' ? b.fin : null,
        art = b.art,
        // 終末：她在天上時退遠、放低，地上的圈、玩家和天上的她同時在畫面裡
        high = art?.k === 'demise' && art.t > CFG.moves.demise.rise,
        lift = high
          ? 0
          : f13?.phase === 'raise'
            ? 1
            : (f13?.phase === 'caught' && f13.t < 1.6) || f13?.phase === 'sheathe'
              ? 0.55
              : 0;
      S.high = (S.high || 0) + (lift - (S.high || 0)) * ease(lift === 1 ? 4.5 : 3, dt);
      const up = S.high,
        back = (tall ? 5.7 : 4.7) - S.near * (tall ? 0.55 : 0.2) - S.kick * 0.22 + up * (tall ? 1 : 1.5),
        side = (tall ? 1.25 : 2.5) - S.near * (tall ? -0.12 : 0.25);
      S.sky = (S.sky ?? 0) + ((high ? 1 : 0) - (S.sky ?? 0)) * ease(high ? 5 : 4, dt);
      // 玩家浮在空中時也退遠、抬高
      const float = p.air ?? 0,
        k = S.sky,
        far = float * 1.5 + (tall ? 4.4 : 6) * k,
        near = 0.72 - 0.5 * k;
      eye.set(
        p.x + ux * (back + far) + uz * side,
        mix((tall ? 3.4 : 2.95) - up * (tall ? 1 : 0.8) + float * 0.4, tall ? 2.8 : 2.4, k),
        p.z + uz * (back + far) - ux * side,
      );
      aim.set(
        q.x * near + p.x * (1 - near),
        mix(1.15 + up * (tall ? 1.1 : 1.05) + float * 0.8, tall ? 2.7 : 3.4, k),
        q.z * near + p.z * (1 - near),
      );
    }
    const R = hypot(eye.x, eye.z);
    if (R > 35) {
      eye.x *= 35 / R;
      eye.z *= 35 / R;
    }
    const k = S.lensOn ? ease(close ? 5 : 8, dt) : 1;
    S.lensOn = true;
    eyeNow.lerp(eye, k);
    aimNow.lerp(aim, k);
    camera.position.lerp(eyeNow, S.lens);
    tmp.set(cam0.x, cam0.y, cam0.z).lerp(aimNow, S.lens);
    camera.lookAt(tmp);
    camera.updateMatrixWorld();
  }
  // 看向場外的事：玩家睡著時轉向亮起的那根樁，或看著她
  const far = V(),
    turnTo = new THREE.Matrix4(),
    look = new THREE.Quaternion(),
    UP = V(0, 1, 0);
  function gaze(dt) {
    const g = game(),
      b = g.boss,
      slot = anti.slotOf('player'),
      pole = slot && slot.t > 0.5 && slot.t < 1.6 && !g.over ? 1 : 0;
    S.pole = (S.pole ?? 0) + (pole - (S.pole ?? 0)) * ease(pole ? 4.5 : 3, dt);
    S.her = max(0, (S.her ?? 0) - dt);
    S.toHer = (S.toHer ?? 0) + ((S.her > 0 && !g.over ? 1 : 0) - (S.toHer ?? 0)) * ease(5, dt);
    if (max(S.pole, S.toHer) < 0.004) return;
    const aimAt = (x, y, z, k) => {
      far.set(x, y, z);
      turnTo.lookAt(camera.position, far, UP);
      look.setFromRotationMatrix(turnTo);
      camera.quaternion.slerp(look, k);
    };
    if (S.pole > 0.004 && slot) {
      const a = ((slot.i + 0.5) / CFG.arena.pillars) * PI * 2;
      S.poleAt ??= {};
      S.poleAt.x = sin(a) * CFG.arena.pillarR;
      S.poleAt.z = cos(a) * CFG.arena.pillarR;
    }
    if (S.pole > 0.004 && S.poleAt) aimAt(S.poleAt.x, 6, S.poleAt.z, 0.5 * S.pole);
    if (S.toHer > 0.004) aimAt(b.x, 1.5 + (b.air || 0), b.z, 0.85 * S.toHer);
    camera.updateMatrixWorld();
  }
  const tmp = V(),
    cam0 = {
      get x() {
        return S.eyes ? at.x : game().boss.x;
      },
      y: 1.3,
      get z() {
        return S.eyes ? at.z : game().boss.z;
      },
    };
  return { shoulder, lens, gaze };
}
