// 第 85 層合照（S37 共用模組 docs/shared/group-photo/）：三位主角、第 24 層的姿勢資料（group-poses.js），本層的檢查與面數預算。
// 角色沿用 hero.js 載入的模型、姿勢程式與步態；同伴是隊伍裡沒在操作的兩位（手機用 _phone 模型）。
import * as T from '../floor-041/three.module.min.js';
import { createGroupPhoto } from '../../shared/group-photo/group-photo.js';
import { paint } from '../floor-024/expression.js';
import { groupPoses, poseFor } from './group-poses.js';

const lerp = T.MathUtils.lerp;
// 朝向換算：合照模組的 heading h 面向 (sin h, cos h)；本層角色容器 rotation.y = h + π；第 24 層步態的 yaw = rotation.y − π/2。
const toRot = (h) => h + Math.PI, toHeading = (r) => r - Math.PI;

// 把合照姿勢以比例 k 混進站姿：數字與數字陣列漸進，其他直接採用。
function mix(base, want, k) {
  const out = { ...base };
  for (const [key, value] of Object.entries(want)) {
    const from = base[key];
    if (typeof value === 'number' && (typeof from === 'number' || from === undefined)) out[key] = lerp(from ?? 0, value, k);
    else if (Array.isArray(value) && Array.isArray(from)) out[key] = from.map((v, i) => (i < value.length ? lerp(v, value[i], k) : v));
    else if (value && typeof value === 'object' && !Array.isArray(value) && from && typeof from === 'object') out[key] = mix(from, value, k);
    else out[key] = value;
  }
  return out;
}

/**
 * hero：hero.js 的 createHero 結果；player：玩家容器。其餘照合照模組的選項。
 * 合照期間 world.js 不再套用玩家位置、朝向與走路姿勢（photo.busy）。
 */
export function createFloorPhoto({ renderer, scene, camera, render, player, hero, ground, free, level, notify, canShoot, budget, hideForShot, lights, look, floorName }) {
  const actors = new Map();
  function actor(h, lead) {
    const id = h.entry.id, holder = lead ? player : new T.Group();
    if (!lead) { holder.name = 'GroupPhoto ' + id; holder.add(h.holder); scene.add(holder); }
    const { poser, gait, sword } = h, face = h.body.face;
    const body = () => ({ x: holder.position.x, y: holder.position.y, z: holder.position.z, yaw: holder.rotation.y - Math.PI / 2 });
    const was = { pos: holder.position.clone(), rot: holder.rotation.y, sword: sword?.visible ?? false };
    gait.reset({ ...body(), mode: 'walk' });
    // 同伴不投影：陰影要再畫一次，面數算在本層預算內。主控保留群體的影子。
    const shadows = [];
    if (!lead) h.holder.traverse((n) => { if (n.isMesh && n.castShadow) { n.castShadow = false; shadows.push(n); } });
    const lit = [];
    const apply = (pose, arms, dt) => { poser.tumble({ turn: 0, flip: 0, rise: 0 }); poser.apply(pose, arms, dt, true); };
    // 沒握劍的姿勢把劍藏起來（本層的劍一直在手上，沒有收劍位置）
    const hold = (inHand) => { if (sword) sword.visible = inHand; };
    return {
      id, object: holder,
      where: () => ({ x: holder.position.x, y: holder.position.y, z: holder.position.z, heading: toHeading(holder.rotation.y) }),
      place({ x, y, z, heading }) { holder.position.set(x, y, z); holder.rotation.y = toRot(heading); },
      walk({ speed, dt }) {
        const yaw = holder.rotation.y - Math.PI / 2, vx = -Math.cos(yaw) * speed, vz = Math.sin(yaw) * speed;
        hold(false);
        if (dt) gait.step({ ...body(), vx, vz, mode: 'walk', top: 7 }, dt);
        apply(gait.pose(), 0, dt || 1 / 60);
      },
      pose(set, { since, dt, slot }) {
        const want = poseFor(set, id, slot);
        if (dt) gait.step({ ...body(), vx: 0, vz: 0, mode: 'walk', top: 7 }, dt);
        if (!want) { hold(false); return apply(gait.pose(), 0, dt || 1 / 60); }
        hold(Boolean(want.sword));
        const { sword: s, ...rest } = want, k = Math.min(1, since / 0.3);
        apply(mix(gait.pose(), rest, k * k * (3 - 2 * k)), s ? 1 : 0, dt || 1 / 60);
      },
      face({ smile, blink }) { if (face) paint(face, blink || 0, { smile }); if (face && blink && face.morphTargetDictionary.Blink !== undefined) face.morphTargetInfluences[face.morphTargetDictionary.Blink] = blink; },
      opacity(v) {
        if (v >= 1 && !lit.length) return;
        if (!lit.length) h.holder.traverse((n) => { for (const m of [n.material].flat().filter(Boolean)) lit.push([m, m.transparent, m.opacity, m.depthWrite]); });
        for (const [m, transparent, opacity, depthWrite] of lit) {
          m.transparent = v < 1 || transparent; m.opacity = opacity * v; m.depthWrite = v >= 1 ? depthWrite : depthWrite && v > 0.6; m.needsUpdate = true;
        }
        if (v >= 1) lit.length = 0;
      },
      leave() {
        this.opacity(1);
        if (sword) sword.visible = was.sword;
        shadows.forEach((n) => { n.castShadow = true; });
        if (!lead) { h.holder.removeFromParent(); holder.removeFromParent(); }
        else { holder.rotation.y = was.rot; gait.reset({ ...body(), mode: 'walk' }); }
        actors.delete(id);
      },
      release() { this.leave(); },
    };
  }
  const leadActor = () => { const h = hero.current; if (!actors.has(h.entry.id)) actors.set(h.entry.id, actor(h, true)); return actors.get(h.entry.id); };
  const leader = new Proxy({}, { get: (_, k) => {
    if (k === 'release') return () => actors.get(hero.id)?.leave();
    const a = leadActor(), v = a[k];
    return typeof v === 'function' ? v.bind(a) : v;
  } });
  return createGroupPhoto({
    THREE: T, renderer, scene, camera, render,
    leader,
    companions: () => hero.party().filter((p) => !p.active).map((p) => p.id),
    loadCompanion: async (id) => { const a = actor(await hero.loaded(id), false); actors.set(id, a); return a; },
    poses: groupPoses,
    ground, free, level, notify, canShoot, budget, hideForShot, look,
    key: 'KeyP',
    defaults: { inward: 0 },
    quality: { pixelRatio: 2, phoneRatio: 1.5, shadow: 2048, lights },
    watermark: { floor: floorName, date: true },
  });
}
