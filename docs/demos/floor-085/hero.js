// 第 85 層玩家角色：沿用第 24 層已審過的英雄模型（hero_*.glb，手機用 _low）與它的步態、姿勢程式。
// 碰撞仍是 fight.js／world.js 的膠囊判定，這裡只換畫面上的模型。模型載入失敗時回傳 null，world.js 保留舊的簡化人形。
import * as T from '../floor-041/three.module.min.js';
import { getSmartGltfLoader } from '../floor-001/glb-rig-loader.js';
import { heroes as fighters } from '../floor-024/combat-data.js';
import { gaits, createGait } from '../floor-024/gait.js';
import { createPoser } from '../floor-024/poses.js';
import { begin, lengthOf, poseAt } from '../floor-024/moves.js';
import * as kirito from '../floor-024/kirito.js';
import * as asuna from '../floor-024/asuna.js';
import * as yuuki from '../floor-024/yuuki.js';
import { paint } from '../floor-024/expression.js';

const DIR = '../floor-024/';
// 第 24 層的隊伍：桐人、亞絲娜、有紀，預設桐人。手機用本層的 _phone（各約 6k 面，表情留在獨立臉部網格；武器也用減半的 _phone）
const PH = './models/';
const ROSTER = [
  { id: 'kirito', name: '桐人', mod: kirito, letter: 'K', arms: 'arms.glb', phone: PH + 'hero_kirito_phone.glb', phoneArms: PH + 'arms_phone.glb' },
  { id: 'asuna', name: '亞絲娜', mod: asuna, letter: 'A', arms: 'arms.glb', phone: PH + 'hero_asuna_phone.glb', phoneArms: PH + 'arms_phone.glb' },
  { id: 'yuuki', name: '有紀', mod: yuuki, letter: 'Y', arms: 'arms_yuuki.glb', phone: PH + 'hero_yuuki_phone.glb', phoneArms: PH + 'arms_yuuki_phone.glb' }
];
let fitted = false;
function fit() {
  if (fitted) return; fitted = true;
  yuuki.enlist(fighters, gaits); kirito.refit(gaits); asuna.refit(gaits);
}

async function loadOne(entry, low) {
  const loader = getSmartGltfLoader();
  const [{ scene: model }, { scene: kit }] = await Promise.all([
    loader.loadAsync(low && entry.phone ? entry.phone : `${DIR}hero_${entry.id}${low ? '_low' : ''}.glb`), loader.loadAsync(low && entry.phoneArms ? entry.phoneArms : DIR + entry.arms)]);
  const group = new T.Group();
  let face;
  model.traverse((n) => { if (n.isSkinnedMesh) { n.frustumCulled = false; n.castShadow = !low; if (n.morphTargetDictionary) face = n; } });
  group.add(model);
  const spec = fighters[entry.id];
  const body = { group, model, rig: { ...entry.mod.rig, knee: new T.Vector3(1, 0, 0) }, face, hasSkin: true,
    updatePose({ time = 0 }) { if (face && time > blink + 0.16) blink = time + 2.4 + 2.8 * Math.random(); if (face) paint(face, Math.sin(Math.PI * T.MathUtils.clamp((time - blink) / 0.16, 0, 1)), {}); } };
  let blink = 2;
  // 座標換算：第 24 層的模型面向 +X、隊伍容器再轉 -90°；第 85 層玩家正面是 -Z
  group.rotation.y = -Math.PI;
  const holder = new T.Group(); holder.add(group);
  const poser = createPoser(body, spec, gaits[entry.id]);
  const part = (name) => { const src = kit.getObjectByName(name + entry.letter); if (!src) return null; const m = new T.Mesh(src.geometry, src.material); m.castShadow = !low; return m; };
  const sword = part('Sword_'), scabbard = part('Scabbard_');
  if (scabbard) poser.sheath.add(scabbard);
  if (sword) poser.grip.add(sword);
  return { entry, holder, group, body, spec, poser, gait: createGait(gaits[entry.id]), ready: begin(spec.draw, { ...spec.ready, twist: 0, lean: 0, hand: [0.1, 0.27, 0.92], blade: [0.2, 0.1, -1] }) };
}

// player：第 85 層的玩家 Group（world.js 設定位置與 rotation.y = -yaw）
export async function createHero(player, { low = false, prefer = 'kirito' } = {}) {
  fit();
  const cache = new Map();
  let cur = null, last = null, move = null, moveT = 0, spin = 0, combo = 0;
  async function use(id) {
    const entry = ROSTER.find((r) => r.id === id) || ROSTER[0];
    let h = cache.get(entry.id);
    if (!h) { h = await loadOne(entry, low); cache.set(entry.id, h); }
    if (cur) cur.holder.removeFromParent();
    player.add(h.holder); cur = h; last = null; move = null;
    h.gait.reset({ ...bodyOf(), mode: 'walk' });
    return h;
  }
  // 第 24 層 gait 的方位：前方 = (-cos yaw, +sin yaw)；換算成第 85 層玩家的 rotation.y
  const bodyOf = () => ({ x: player.position.x, y: player.position.y, z: player.position.z, yaw: player.rotation.y - Math.PI / 2 });
  await use(prefer);
  return {
    get id() { return cur.entry.id; },
    party: () => ROSTER.map((r, i) => ({ slot: i + 1, id: r.id, name: r.name, active: r.id === cur.entry.id })),
    select: (slot) => { const r = ROSTER[slot - 1]; if (r && r.id !== cur.entry.id) use(r.id); },
    cycle() { const i = ROSTER.findIndex((r) => r.id === cur.entry.id); return use(ROSTER[(i + 1) % ROSTER.length].id); },
    // 攻擊：沿用第 24 層招式資料的一般連段（依序 1→2→3）
    attack(kind) {
      const moves = cur.spec.moves; const m = kind === 'arc' ? moves[moves.length - 1] : moves[combo++ % Math.min(3, moves.length)];
      move = begin(m, cur.spec.ready); moveT = 0;
    },
    dodge() { spin = 0.35; move = null; },
    // 每幀：dt 秒；run 是否奔跑；fighting 是否接戰中（拔劍架勢）
    update(dt, { time = 0, run = false, fighting = false } = {}) {
      if (!cur || dt <= 0) return;
      const b = bodyOf();
      const vx = last ? (b.x - last.x) / dt : 0, vz = last ? (b.z - last.z) / dt : 0; last = b;
      const mode = spin > 0 ? 'dodge' : fighting || move ? 'combat' : Math.hypot(vx, vz) > 9 || run ? 'run' : 'walk';
      cur.gait.step({ ...b, vx, vz, mode, top: mode === 'run' ? 18 : 7 }, dt);
      const stance = cur.gait.pose();
      let sword = null, arms = 0;
      if (move) {
        moveT += dt * 60; sword = poseAt(move, moveT); arms = 1;
        if (moveT >= lengthOf(move)) move = null;
      } else if (fighting) { sword = poseAt(cur.ready, 999); arms = 1; }
      if (spin > 0) spin = Math.max(0, spin - dt);
      cur.poser.tumble(sword && (sword.turn || sword.flip || sword.rise) ? sword : { turn: 0, flip: 0, rise: 0 });
      const s = sword || { hand: [0.1, 0.27, 0.92], blade: [0.2, 0.1, -1], twist: 0, lean: 0, hips: stance.hips };
      cur.poser.apply({ ...stance, hand: s.hand, blade: s.blade, twist: sword ? s.twist : stance.twist, lean: sword ? s.lean : stance.lean,
        hips: sword ? [s.hips?.[0] ?? stance.hips[0], s.hips?.[1] ?? stance.hips[1], stance.hips[2]] : stance.hips }, arms, dt, !move);
      cur.body.updatePose({ time });
    }
  };
}
