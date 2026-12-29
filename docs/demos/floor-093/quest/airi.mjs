// 艾芮站在北城門（floors/floor-093/npcs/npc-squire.md、quests/quest-main-bloom-day.md 第 1 章）。
// 這裡只管她的人：站姿、轉頭看人、走路、揮木劍的動作。要說什麼、什麼時候說在 gate.mjs，三劍的規則在 lesson.mjs。
import * as THREE from 'three';
import { pose } from '../models/captain.mjs';
import { buildSquire, STAND } from '../models/squire.mjs';
import { fuse } from '../core/fuse.mjs';
import { sin, cos, min, hypot, atan2, clamp, wrap, ease, abs, mix, smooth } from '../core/math.mjs';

// 站的地方：城門通道的東側，誓詞板旁邊。face 0 是面向城裡
export const POST = { x: 4.75, z: 129.2, face: -0.12 };
// 門閂靠在通道和誓詞板之間的牆上
export const BAR = { x: 4.28, z: 126.35, lean: -0.13 };
const NEAR = 55,
  WALK = 1.9;
// 說話時：右手抬到胸前；請人立誓時手往誓詞板那邊帶，自己的左手背在身後
export const TALK = { ...STAND, rx: -0.12, ry: 1.12, rz: 0.24, dx: 0.25, dy: 0.35, dz: 0.9, re: 0.1, nod: 0.04 };
export const SHOW = { ...STAND, rx: -0.3, ry: 1.2, rz: 0.3, dx: -0.2, dy: 0.1, dz: 0.97, lx: 0.1, ly: 0.93, lz: -0.17, le: 0.3, twist: -0.18 };
// 拿木劍：單手，左手背在身後。GUARD 劍尖斜指前上方
const BEHIND = { lx: 0.1, ly: 0.93, lz: -0.17, le: 0.3 };
export const GUARD = {
  ...STAND, ...BEHIND, hy: -0.03, lean: 0.03, rx: -0.15, ry: 1.02, rz: 0.36, dx: 0.12, dy: 0.72, dz: 0.68, re: 0.1, twist: 0.1,
  rfx: -0.07, rfz: 0.15, rfa: -0.1, lfx: 0.1, lfz: -0.16, lfa: 0.5,
};
// 舉劍行禮：劍身直立在臉前
export const SALUTE = { ...STAND, ...BEHIND, rx: -0.05, ry: 1.2, rz: 0.27, dx: 0.02, dy: 1, dz: 0.05, re: 0.2, nod: 0.08 };
// 揮劍：劍沿著斬線（ang，從對面的人看過去的方向）轉過身前。w 是劍轉到幾度：-20 度左右是舉起來，90 度指著前面，150 度是揮完。
// 四個方向同一條算式，所以劍一定走在花瓣讓開的那條縫上
export function swing(ang, w, more = {}) {
  const cx = cos(ang),
    cy = sin(ang),
    a = (w * Math.PI) / 180,
    c = cos(a),
    s = sin(a),
    turn = clamp((w - 90) / 70, -1, 1);
  return {
    ...STAND, ...BEHIND, hy: -0.04, lean: 0.06 + 0.1 * turn, twist: 0.42 * cx * turn, rx: -0.1 - cx * c * 0.33, ry: 1.16 - cy * c * 0.32,
    rz: 0.08 + 0.36 * s, dx: -cx * c, dy: -cy * c, dz: s, re: 0.15, rfx: -0.08, rfz: 0.22, rfa: -0.08, lfx: 0.12, lfz: -0.2, lfa: 0.5,
    ...more,
  };
}
export const RAISED = -24,
  THROUGH = 152;

export function createAiri({ env, scene, stand, low = false }) {
  const f = buildSquire({ env, low }),
    at = { ...POST };
  f.root.name = 'airi';
  scene.add(f.root, f.world);
  const bar = gateBar();
  bar.position.set(BAR.x, stand(BAR.x, BAR.z), BAR.z);
  bar.rotation.set(BAR.lean, 0.1, 0.045);
  scene.add(bar);
  let look = 0,
    turn = at.face,
    want = STAND,
    rate = 6,
    facing = null,
    to = null, // 要走去哪裡 { x, z }
    armed = false;
  const place = () => {
    f.root.position.set(at.x, stand(at.x, at.z), at.z);
    f.root.rotation.y = turn;
  };
  const draw = on => {
    if (armed === on) return;
    armed = on;
    f.draw(on);
  };
  place();
  f.pose(pose(STAND), 99, 1);
  const A = {
    root: f.root,
    at,
    figure: f,
    get turn() {
      return turn;
    },
    get walking() {
      return !!to;
    },
    // 換姿勢；rate 是多快換過去
    act(p, k = 6) {
      want = p;
      rate = k;
    },
    // 整個人轉過去面對誰（一個有 x、z 的東西），null 是轉回原本的方向；now：馬上轉好，換鏡頭時用
    face(p, now = false) {
      facing = p;
      if (now) turn = p ? atan2(p.x - at.x, p.z - at.z) : POST.face;
    },
    draw,
    // 走過去。直接換位置用 put
    go(p) {
      to = p && hypot(p.x - at.x, p.z - at.z) > 0.08 ? { x: p.x, z: p.z } : null;
    },
    put(p) {
      Object.assign(at, { x: p.x, z: p.z });
      to = null;
      place();
    },
    // 回到原本站的地方，收起木劍
    rest() {
      draw(false);
      facing = null;
      A.act(STAND);
      A.go(POST);
    },
    // cut：練習中的她（lesson.mjs 的 her），位置與面向都照規則的
    update(dt, clock, p, cut = null) {
      const d = hypot(p.x - at.x, p.z - at.z),
        on = d < NEAR;
      f.root.visible = f.world.visible = on;
      if (!on) {
        if (to) A.put(to);
        return;
      }
      if (cut) {
        Object.assign(at, { x: cut.x, z: cut.z });
        turn = cut.f;
        to = null;
      } else {
        let aim = facing ? atan2(facing.x - at.x, facing.z - at.z) : POST.face;
        if (to) {
          const left = hypot(to.x - at.x, to.z - at.z),
            go = min(left, WALK * dt),
            a = atan2(to.x - at.x, to.z - at.z);
          at.x += sin(a) * go;
          at.z += cos(a) * go;
          if (left > 0.25) aim = a;
          if (left - go < 0.01) to = null;
        }
        turn = wrap(turn + wrap(aim - turn) * ease(5, dt));
      }
      place();
      const a = wrap(atan2(p.x - at.x, p.z - at.z) - turn),
        see = d < 8 && abs(a) < 1.9 ? clamp(a, -0.95, 0.95) : 0;
      look += (see - look) * ease(4, dt);
      const breath = sin(clock * 1.25) * 0.006;
      let [q, k] = [want, rate];
      if (cut)
        if (cut.state === 'tele') [q, k] = [swing(cut.ang, RAISED), 5];
        else if (cut.state === 'strike') [q, k] = [swing(cut.ang, mix(RAISED, THROUGH, smooth(cut.t / 0.24))), 60];
        else [q, k] = [GUARD, 5];
      f.pose(pose({ ...q, hy: (q.hy ?? 0) + breath, look, nod: (q.nod ?? 0) - (d < 3 ? 0.04 : 0) }), k, dt);
      f.update(dt);
    },
    dispose: () => f.dispose?.(),
  };
  return A;
}
// 靠在門塔上的門閂：每天由她一個人抬上抬下。木頭有裂紋，四道鐵箍，中間被肩膀磨亮
export function gateBar() {
  const g = new THREE.Group(),
    H = 2.75,
    wood = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }),
    [dark, pale, iron, k] = ['#2c2622', '#75665a', '#262931', '#000000'].map(c => new THREE.Color(c)),
    add = (geo, y, tone) => {
      const p = geo.attributes.position,
        c = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        tone(p, i);
        c.set([k.r, k.g, k.b], i * 3);
      }
      geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, wood);
      m.position.y = y;
      g.add(m);
    };
  add(new THREE.BoxGeometry(0.24, H, 0.19, 9, 40, 7), H / 2, (p, i) => {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)],
      grain = 0.5 + 0.5 * sin(x * 118 + z * 84 + sin(y * 2.4) * 1.6 + sin(y * 9 + x * 30) * 0.5),
      worn = Math.exp(-(((y - 0.1) / 0.36) ** 2));
    p.setXYZ(i, x + 0.005 * sin(y * 7 + z * 20), y, z + 0.005 * sin(y * 5 + x * 24));
    k.copy(dark).lerp(pale, 0.12 + 0.5 * grain * grain + 0.35 * worn);
  });
  for (const y of [0.22, 0.95, 1.8, 2.53]) add(new THREE.BoxGeometry(0.262, 0.1, 0.212), y, () => k.copy(iron));
  // 五塊併成一次畫完
  fuse(g);
  g.name = 'gate-bar';
  return g;
}
