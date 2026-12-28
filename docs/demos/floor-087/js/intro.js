// 守層者登場的過場：抬頭看牠從天而降 → 地面低角度看牠砸進庭院 → 正面看牠怒吼 → 回到玩家的眼睛。
// 只管鏡頭、上下黑邊、名牌與略過；鯨魚自己的動作在 boss.js，何時開演由 court.js 決定。
// MIT. ai_assisted: true, human_reviewed: false
import * as THREE from 'three';
import { clamp, smooth } from './boss-clips.js';

const { atan2, cos, exp, hypot, sin, tan, PI } = Math;
/** 各段的秒數：鯨魚出現、著地、抬頭、怒吼、鏡頭回到玩家、結束 */
export const FILM = { wait: 1.0, fall: 2.7, slam: 3.7, front: 4.95, roar: 5.75, back: 8.35, end: 9.45 };
const CUT = [0, 2.35, FILM.front];

export function createIntro({ L, calm, coarse, text, floor }) {
  const box = document.createElement('div');
  box.id = 'film';
  box.hidden = true;
  box.innerHTML = '<i></i><i></i><p aria-live="polite"><b></b><small></small></p><button type="button"></button>';
  document.body.append(box);
  const [name, sub, skip] = ['b', 'small', 'button'].map((q) => box.querySelector(q));
  const pos = new THREE.Vector3(), aim = new THREE.Vector3(), eye = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), roll = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1);
  let t = 0, own = 0, on = false, shot = -1, quake = 0, seed = 0, spot = { x: 0, z: 0, yaw: 0 }, onSkip = () => {};
  const quit = (e) => { e?.preventDefault?.(); if (on && t > .5 && t < FILM.back) onSkip(); };
  skip.addEventListener('click', quit);
  const key = (e) => { if (on && e.code === 'Enter' && !e.repeat && !document.querySelector('dialog[open], #resume:not([hidden])')) quit(e); };
  addEventListener('keydown', key, true);
  /** 相對鯨魚落點的位置：f 往牠面對的方向、r 往牠的左手邊、h 離地高 */
  const at = (f, r, h, out) => out.set(spot.x + sin(spot.yaw) * f + cos(spot.yaw) * r, floor + h, spot.z + cos(spot.yaw) * f - sin(spot.yaw) * r);

  return {
    get on() { return on; }, get t() { return t; },
    /** 這一幀剛換鏡頭：陰影與遠近層級要立刻更新 */
    get cut() { return on && shot !== this.last; }, last: -1,
    start(where, whenSkip) {
      spot = where; onSkip = whenSkip; t = own = 0; on = true; shot = this.last = -1; quake = 0;
      name.textContent = L(text.whale); sub.textContent = L(text.title);
      skip.innerHTML = `${coarse ? '' : '<kbd>Enter</kbd> '}${L(text.skip)}`;
      box.hidden = false; box.className = '';
      document.body.classList.add('film');
    },
    stop() { if (!on) return; on = false; box.hidden = true; document.body.classList.remove('film'); },
    /** 震一下。k 0–1 */
    shake(k) { quake = Math.max(quake, k); },
    /** camera 進來時已是玩家的眼睛；aimAt 是鯨魚身體、mouth 是嘴 */
    update(dt, camera, whale, mouth) {
      if (!on) return;
      t += dt; seed += dt;
      this.last = shot;
      own ||= camera.fov;                                          // 玩家自己的視角，只在開頭記一次
      eye.copy(camera.position); E.copy(camera.quaternion);
      let fov = 55;
      shot = t < CUT[1] ? 0 : t < CUT[2] ? 1 : 2;
      if (shot === 0) {                                            // 從玩家的眼睛慢慢抬頭，跟著天上那一點光
        pos.copy(eye);
        aim.copy(whale);
        fov = own + (24 - own) * smooth((t - .4) / 1.7);           // 一路推近，看得出是什麼東西正在掉下來
      } else if (shot === 1) {                                     // 貼地仰望，牠迎面砸下來
        const k = t - CUT[1], after = clamp((t - FILM.slam) / 1.25, 0, 1);
        at(25 + 2.5 * after, 15 + 1.5 * after, 1.5 + .7 * after, pos);
        aim.copy(whale);
        aim.y = floor + 2.6 + (whale.y - floor - 2.6) * (t < FILM.slam ? 1 : exp(-9 * (t - FILM.slam)));
        fov = 66 - 5 * smooth(k / 1.2);
      } else {                                                     // 正面：煙塵裡抬起頭，張口怒吼
        const k = clamp((t - CUT[2]) / (FILM.back - CUT[2]), 0, 1), r = smooth((t - FILM.roar) / .18);
        at(35 - 3.5 * smooth(k * 1.5) + 1.4 * r, -7.5 + 2 * k, 1.5 + .4 * k, pos);
        aim.copy(mouth).lerp(at(4, 0, 6, eye2), .42);
        fov = 50 - 5 * smooth((t - CUT[2]) / .8) + 9 * r * (1 - .5 * smooth((t - FILM.roar - .5) / 1.5));
      }
      M.lookAt(pos, aim, UP); Q.setFromRotationMatrix(M);
      if (shot === 0) { roll.copy(Q); Q.copy(E).slerp(roll, smooth(t / 1.15)); }
      const home = smooth((t - FILM.back) / (FILM.end - FILM.back));
      if (camera.aspect < 1 && shot) fov = 2 * atan2(tan(fov * PI / 360) * 1.45, 1) * 180 / PI;      // 直式手機把上下視角放寬，鯨魚才不會只剩一截
      if (home) { pos.lerp(eye, home); Q.slerp(E, home); fov += (own - fov) * home; }
      // 震動：好幾個不同步的正弦，幅度依剩餘的力道平方；減少動態時不動
      quake = Math.max(0, quake - dt * .75);
      if (!calm() && quake > 0) {
        const k = quake * quake * (1 - home), s = seed;
        pos.x += k * .30 * (sin(s * 61) + .6 * sin(s * 97 + 1)); pos.y = Math.max(floor + .4, pos.y + k * .34 * (sin(s * 73 + 2) + .6 * sin(s * 113))); pos.z += k * .30 * (sin(s * 67 + 4) + .6 * sin(s * 89 + 3));
        Q.multiply(roll.setFromAxisAngle(Z, k * .022 * (sin(s * 53) + .5 * sin(s * 83))));
      }
      camera.position.copy(pos); camera.quaternion.copy(Q);
      if (Math.abs(camera.fov - fov) > .01) { camera.fov = fov; camera.updateProjectionMatrix(); }
      camera.updateMatrixWorld();
      box.classList.toggle('wide', t < FILM.back);
      box.classList.toggle('name', t > FILM.roar + .15 && t < FILM.back - .1);
      if (t >= FILM.end) this.stop();
    },
    relabel() { name.textContent = L(text.whale); sub.textContent = L(text.title); },
    /** 畫面邊緣往外拉的程度 */
    get zoom() { return on && !calm() ? Math.min(1, quake * quake * 1.1) * (t < FILM.back ? 1 : 0) : 0; },
    dispose() { this.stop(); box.remove(); removeEventListener('keydown', key, true); }
  };
}
const eye2 = new THREE.Vector3();
