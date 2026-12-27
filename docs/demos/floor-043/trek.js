// 步行模式：共用主角（S03）、共用跟隨鏡頭（S21）和觸控搖桿。按下步行才載入，地圖瀏覽不受影響。
import { loadKiritoAvatar } from '../../shared/avatar/kirito-rig.js';
import { createFollowCamera } from '../../shared/camera/follow-camera.js';
import { T } from './kit.js';
import { createFigure, tilt } from './figure.js';
import { createFolk } from './folk.js';
import { placements } from './boulevard.js';
import { plazaBlocks } from './plaza-props.js';
import { standing } from './realm-plan.js';
import { floorAt } from './realm.js';
import { gate } from './layout.js';
import { PACE, createGround, gaitOf, heading, townSolids } from './walk.js';

const { min, max, hypot, atan2, PI } = Math;
const wrap = (a) => a - 2 * PI * Math.floor((a + PI) / (2 * PI)),
  ease = (rate, dt) => 1 - Math.exp(-rate * dt);

export function createScenery() {
  // 望塔街靠廣場一段走動時不顯示街心擺設，也就不擋路。
  const furniture = placements().filter((p) => !(p.inner && hypot(p.x, p.z) < 340)),
    ground = createGround({ footing: floorAt, solids: townSolids(furniture) });
  // 廣場的花圃、城外的岩塊和各境主景陸續搭好，到齊一批就補進來。
  const taken = new Map();
  function refresh() {
    let grown = false;
    const take = (list, make) => {
      const from = taken.get(list) ?? 0;
      if (list.length === from) return;
      taken.set(list, list.length);
      grown = true;
      ground.add(list.slice(from).map(make));
    };
    take(plazaBlocks, (o) => ({ ...o, top: o.r > 2.2 ? 4 : 0, base: 0, reach: o.r }));
    take(standing, (o) => o);
    return grown;
  }
  refresh();
  return { ...ground, refresh };
}

// admit(root, appear) 先備妥著色器再叫 appear。
export async function createTrek({ scene, camera, sun, admit }) {
  const avatar = await loadKiritoAvatar({ form: 'relaxed', weaponPreset: 'straight_sword', offhandPreset: null, frustumCulled: false });
  if (!avatar) throw Error('shared avatar unavailable');
  const world = createScenery(),
    root = new T.Group(),
    body = createFigure(root),
    folk = createFolk({ scene, sun, ground: world, admit });
  root.name = 'floor43_hero';
  root.add(avatar.group);
  root.visible = false;
  scene.add(root);
  // 佩劍晚一點才掛上，掛上以後再整理一次。
  let dressed = null;
  function dress() {
    const mark = avatar.getState().rightWeapon ?? '';
    if (dressed === mark) return;
    dressed = mark;
    body.dress(avatar.group);
  }
  dress();

  const arm = createFollowCamera({ distance: 4.4, height: 1.52, minDistance: 0.5, follow: 16, cast: world.cast });
  const at = { x: 0, y: 0, z: 0 },
    eye = new T.Vector3();
  let on = false,
    shown = false,
    yaw = 0,
    pitch = 0.16,
    facing = 0,
    speed = 0,
    stride = 0,
    start = null,
    touched = true,
    // 看望遠鏡時鏡頭固定在別處，身旁有人說話時轉過去。
    lens = null,
    regard = null,
    side = 0,
    reach = 0,
    // 戰鬥（clash.js）。沒有接上時照常走路。
    fight = null,
    vanished = false,
    // 這一幀有沒有人在打鬥。
    brisk = false;
  function put(p, look) {
    Object.assign(at, p);
    yaw = look;
    facing = look + PI;
    speed = 0;
    pitch = 0.16;
    arm.reset();
    aim(0);
    touched = true;
  }
  // 鏡頭繞著人轉。yaw 為零時鏡頭在南側，望向北方。
  function aim(dt) {
    if (lens) {
      camera.position.copy(lens.eye);
      camera.lookAt(lens.target.x, lens.target.y, lens.target.z);
      root.visible = false;
      camera.updateMatrixWorld();
      return;
    }
    arm.update(at, yaw, pitch, dt);
    arm.apply(camera);
    root.visible = on && shown && !vanished && arm.state.opacity > 0.02;
    camera.updateMatrixWorld();
  }
  function plant() {
    body.plant(at, facing, sun);
    // 腳下的坡度。台階和路緣不算。
    if (hypot(at.x, at.z) > gate) tilt(body.slope, (p) => world.heightAt(p), at);
    else body.slope.set(0, 1, 0);
    eye.set(at.x, at.y + 1.6, at.z);
  }
  let shift = { x: 0, z: 0 };
  return {
    avatar,
    root,
    ground: world,
    eye,
    folk,
    get on() {
      return on;
    },
    get at() {
      return { ...at, yaw };
    },
    get speed() {
      return speed;
    },
    // 著色器備妥以後才現身。
    appear() {
      shown = true;
      touched = true;
    },
    // 倒下以後身體碎掉，重新開始才再出現。
    vanish(gone) {
      vanished = gone;
      touched = true;
    },
    get brisk() {
      return brisk;
    },
    get fight() {
      return fight;
    },
    set fight(f) {
      fight = f;
    },
    get lens() {
      return lens;
    },
    // 方向鍵現在指的方向。沒有按時為 null。
    wayOf(keys) {
      const go = heading(keys, yaw);
      return go && atan2(go.x, go.z);
    },
    begin(p, look) {
      world.refresh();
      const spot = world.settle(p);
      if (!spot) return false;
      on = true;
      start = [spot, look];
      put(spot, look);
      plant();
      fight?.begin();
      return true;
    },
    end() {
      on = false;
      speed = 0;
      root.visible = false;
      this.peer(null);
      this.face(null);
      folk.leave();
      fight?.leave();
      avatar.update(0, { speed: 0 });
    },
    // 換成固定的鏡頭，例如望遠鏡。傳 null 回到身後。
    peer(view) {
      if (view === lens) return;
      lens = view;
      camera.zoom = view?.zoom ?? 1;
      camera.updateProjectionMatrix();
      arm.reset();
      touched = true;
    },
    // 站著轉向說話的對象，鏡頭繞到側面靠近一些，兩個人都看得到。傳 null 恢復原來的遠近。
    face(p) {
      if (p && !regard) {
        const to = atan2(at.x - p.x, at.z - p.z);
        // 往離現在比較近的一側繞。
        side = to + (wrap(yaw - to) < 0 ? -0.62 : 0.62);
        reach = arm.options.distance;
        arm.setOptions({ distance: min(reach, 3.1) });
      } else if (!p && regard) arm.setOptions({ distance: reach });
      regard = p;
      touched = true;
    },
    // 直接換到另一個地方。
    to(p, look) {
      put(world.settle(p) ?? start[0], look);
      plant();
    },
    home() {
      if (start) put(...start);
    },
    turn(dx, dy) {
      yaw = wrap(yaw - dx * 0.004);
      pitch = min(1.25, max(-0.5, pitch + dy * 0.004));
      touched = true;
    },
    zoom(f) {
      arm.setOptions({ distance: min(9, max(1.8, arm.options.distance * f)) });
      touched = true;
    },
    // 走一幀。傳回畫面是否需要整張重畫。
    advance(dt, keys, lively) {
      // 剛搭好的景物可能正好壓在腳下，讓到旁邊。
      if (world.refresh() && !world.free(at.x, at.z)) Object.assign(at, world.settle(at) ?? at);
      dress();
      const press = heading(keys, yaw),
        sprint = keys.has('shift'),
        way = press && atan2(press.x, press.z);
      fight?.aimed(way);
      // 說話和看望遠鏡時怪物也停下來。
      const wish = fight && !regard && !lens ? fight.step(dt, at, { moving: !!press, sprint, facing: way }) : null,
        go = wish?.hold ? null : press,
        want = go ? (sprint ? PACE.sprint : PACE.run) * (wish?.pace ?? 1) : 0;
      if (wish?.hold) speed = 0;
      if (go) shift = go;
      speed += (want - speed) * ease(go ? 9 : 13, dt);
      if (!go && speed < 0.12) speed = 0;
      const before = { x: at.x, y: at.y, z: at.z };
      if (speed) {
        const next = world.move(at, shift.x * speed * dt, shift.z * speed * dt),
          gone = hypot(next.x - at.x, next.z - at.z);
        at.x = next.x;
        at.z = next.z;
        // 踏上台階時身體平順地升高。
        at.y += (next.y - at.y) * ease(16, dt);
        if (hypot(at.x, at.z) > gate) at.y = next.y;
        // 頂著牆走時腳步慢下來，不原地狂奔。
        if (dt > 0) speed = min(speed, max(gone / dt, go ? 0.9 : 0));
        stride += gone;
      } else {
        const y = world.heightAt(at);
        if (y !== null && Math.abs(y - at.y) > 1e-4) at.y += (y - at.y) * ease(16, dt);
      }
      if (regard && !lens) {
        const swing = wrap(side - yaw);
        if (Math.abs(swing) > 0.002) yaw = wrap(yaw + swing * ease(5, dt));
        pitch += (0.1 - pitch) * ease(5, dt);
      }
      if (regard && !go) facing = wrap(facing + wrap(atan2(regard.x - at.x, regard.z - at.z) - facing) * ease(9, dt));
      if (wish?.push) {
        const next = world.move(at, wish.push.x, wish.push.z);
        Object.assign(at, next);
      }
      // 鎖定目標時鏡頭留在身後，把目標放在正前方。
      const mark = fight?.focus;
      if (mark && !regard && !lens) {
        // 鏡頭偏在肩後，貼身時偏得多一些，主角才不會擋住對手。
        const aside = 0.2 + 0.34 * max(0, 1 - hypot(mark.x - at.x, mark.z - at.z) / 9);
        yaw = wrap(yaw + wrap(atan2(mark.x - at.x, mark.z - at.z) + PI + aside - yaw) * ease(5, dt));
        pitch += (0.26 - pitch) * ease(3, dt);
      }
      if (typeof wish?.face === 'number') facing = wrap(facing + wrap(wish.face - facing) * ease(26, dt));
      else if (go) facing = wrap(facing + wrap(atan2(shift.x, shift.z) - facing) * ease(13, dt));
      // 鎖定後站著不動時面向對手。
      else if (mark && !wish?.hold) facing = wrap(facing + wrap(atan2(mark.x - at.x, mark.z - at.z) - facing) * ease(12, dt));
      const moved = speed > 0 || hypot(at.x - before.x, at.y - before.y, at.z - before.z) > 1e-4,
        old = camera.position.clone();
      if (moved || lively || fight) avatar.update(dt, { speed: gaitOf(speed), walkPhase: stride * 2.6 });
      plant();
      aim(dt);
      brisk = !!fight?.after(dt, lens);
      const changed = folk.advance(dt, at, lively, camera);
      const drift = changed || brisk || moved || touched || old.distanceTo(camera.position) > 5e-4;
      touched = false;
      return drift;
    },
    // 停下來時要重畫的範圍：自己和看得見的人。
    patches(view) {
      return [root.visible && body.patch(view), ...folk.patches(view), ...(fight?.patches(view) ?? [])].filter(Boolean);
    },
    dispose() {
      on = false;
      fight?.dispose();
      avatar.dispose();
      folk.dispose();
      body.dispose();
    },
  };
}

// 觸控：沿用共用 HUD 的搖桿、疾跑鍵和右半邊轉鏡頭。戰鬥用的按鍵本層還沒有，由 systems.css 收起。
export async function mountTouch(adapter, look) {
  const [{ createTouchHud }, { createActionBridge }] = await Promise.all([
    import('../../shared/aincrad-hud/hud.js'),
    import('../../shared/aincrad-hud/action-bridge.js'),
  ]);
  if (!document.getElementById('hudStyle')) {
    const link = Object.assign(document.createElement('link'), { id: 'hudStyle', rel: 'stylesheet', href: new URL('../../shared/aincrad-hud/hud.css', import.meta.url).href });
    const ready = new Promise((next) => (link.onload = link.onerror = next));
    document.head.append(link);
    await ready;
  }
  const bridge = createActionBridge(
    {
      dispatch(e) {
        if (e.id !== 'camera.look') return adapter.dispatch(e);
        look(e.dx, e.dy);
        return 'accepted';
      },
      reset: adapter.reset,
    },
    { scheme: 'b' },
  );
  return createTouchHud({ bridge });
}
