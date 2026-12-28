// 步行模式：共用主角（S03）、共用跟隨鏡頭（S21）和觸控搖桿。按下步行才載入，地圖瀏覽不受影響。
import { loadKiritoAvatar } from '../../shared/avatar/kirito-rig.js';
import { clearDistance, createFollowCamera } from '../../shared/camera/follow-camera.js';
import { T } from './kit.js';
import { createFigure, tilt } from './figure.js';
import { createFolk } from './folk.js';
import { createSheds } from './sheds.js';
import { placements } from './boulevard.js';
import { plazaBlocks } from './plaza-props.js';
import { standing } from './realm-plan.js';
import { floorAt } from './realm.js';
import { gate } from './layout.js';
import { createSwimmer } from './swimmer.js';
import { LEVEL } from './tide-plan.js';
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
    // 趴在水面上時身子比站著長。
    body = createFigure(root, { wide: 1.15 }),
    swimmer = createSwimmer(avatar),
    folk = createFolk({ scene, sun, ground: world, admit }),
    sheds = createSheds({ scene, admit });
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
    eye = new T.Vector3(),
    palm = new T.Vector3(),
    thumb = new T.Vector3();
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
    // 打首領以前的鏡頭距離，打完要還回去。
    roomy = 0,
    // 戰鬥（clash.js）。沒有接上時照常走路。
    fight = null,
    vanished = false,
    // 坐在礦車上時，位置由 journey.js 決定。
    carried = null,
    drawnBack = 0,
    // 背後貼著牆時鏡頭抬高多少。
    raised = 0,
    // 這一幀有沒有人在打鬥。
    brisk = false,
    // 跳起來離地多高、往上的速度。
    lift = 0,
    rising = 0,
    // 在水裡：身子比水面低多少，往下掉多快，頂著岸多久了，還有正在撐上去的那一下。
    mode = 'dry',
    sink = 0,
    fall = 0,
    leaning = 0,
    mount = null,
    splash = 0;
  function put(p, look) {
    Object.assign(at, p);
    yaw = look;
    facing = look + PI;
    speed = lift = rising = sink = fall = 0;
    mount = null;
    swimmer.reset();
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
    // 鏡頭只跟著升高一點，跳躍才看得出高度。
    const dip = sink > 0 ? sink : sink * 0.42;
    // 打鬥時退到牆邊，鏡頭往上抬，從頭頂上方看下來，才不會擠進主角身上。
    const tight = arm.state.pivot && fight?.focus;
    if (tight || raised > 0.01) {
      const flat = Math.cos(pitch),
        room = tight ? clearDistance(arm.state.pivot, { x: Math.sin(yaw) * flat, y: Math.sin(pitch), z: Math.cos(yaw) * flat }, 3.4, arm.options) : 3.4;
      // 對手離得遠就少抬一點，免得把牠抬出畫面。
      const far = tight ? min(1, max(0, (hypot(tight.x - at.x, tight.z - at.z) - 4) / 7)) : 0;
      raised += (max(0, 0.98 - 0.7 * far - pitch) * min(1, max(0, (3.2 - room) / 1.9)) - raised) * ease(room < 3 ? 7 : 2.5, dt);
    } else raised = 0;
    arm.update(lift || dip ? { x: at.x, y: at.y + lift * 0.3 + dip, z: at.z } : at, yaw, pitch + raised, dt);
    arm.apply(camera);
    root.visible = on && shown && !vanished && arm.state.opacity > 0.02;
    camera.updateMatrixWorld();
  }
  function plant() {
    body.plant(at, facing, sun);
    // 腳下的坡度。台階和路緣不算。
    if (hypot(at.x, at.z) > gate) tilt(body.slope, (p) => world.heightAt(p), at);
    else body.slope.set(0, 1, 0);
    // 影子留在地上。
    root.position.y += lift + sink;
    eye.set(at.x, at.y + 1.6 + lift + max(sink, -1), at.z);
  }
  // 身子在水面上下的位置。掉下去時越落越快，浮著時跟著水起伏。
  function soak(dt) {
    const goal = mode === 'swim' ? swimmer.sink : mode === 'ice' ? 0.1 : 0,
      high = at.y + sink;
    if (sink > goal + 0.4 || fall > 0) {
      fall += 21 * dt;
      sink = max(goal - (mode === 'swim' ? min(0.45, fall * 0.05) : 0), sink - fall * dt);
      if (mode !== 'dry' && high > LEVEL && at.y + sink <= LEVEL && fall > 2.4) splash = min(1, fall / 7);
      if (sink <= goal + 0.02) fall = 0;
    } else sink += (goal - sink) * ease(mode === 'swim' ? 5 : 11, dt);
    if (Math.abs(sink) < 1e-3 && !goal) sink = 0;
  }
  // 撐上岸要一秒左右：先往上拔，再往前踏。
  const CLIMB = 0.95;
  function hoist(dt) {
    mount.t += dt;
    const k = min(1, mount.t / CLIMB),
      curve = (v) => ((v = min(1, max(0, v))), v * v * (3 - 2 * v)),
      far = curve((k - 0.38) / 0.55),
      y = mount.high + (mount.to.y - mount.high) * curve(k / 0.66);
    at.x = mount.from.x + (mount.to.x - mount.from.x) * far;
    at.z = mount.from.z + (mount.to.z - mount.from.z) * far;
    at.y = mount.to.y;
    sink = y - mount.to.y;
    if (k >= 1) {
      Object.assign(at, mount.to);
      sink = 0;
      mount = null;
    }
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
    get facing() {
      return facing;
    },
    // 製輪院的車床轉不轉。
    awake: false,
    // 水裡的狀態，畫浪花用。
    get water() {
      const hit = splash;
      splash = 0;
      return { mode, x: at.x, z: at.z, y: at.y + sink, speed, facing, splash: hit, climbing: !!mount, stroke: swimmer.stroke, hand: swimmer.hand };
    },
    // 原地或跑動中跳一下。騰空時不能再跳。
    hop() {
      if (mode === 'swim' || mount) return false;
      if (lift || rising || regard || lens || !shown) return false;
      rising = 5.9;
      return true;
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
      this.carry(null);
      this.peer(null);
      this.face(null);
      folk.leave();
      sheds.hide();
      lift = rising = 0;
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
    // 交給礦車帶著走。傳 null 放手。
    carry(fn) {
      if (!fn) swimmer.hang(null);
      if (!!fn === !!carried) return void (carried = fn);
      carried = fn;
      lift = rising = speed = 0;
      if (fn) {
        const o = fn(0);
        Object.assign(at, { x: o.x, y: o.y, z: o.z });
        facing = o.facing;
        yaw = o.facing + PI + (o.veer ?? 0);
        pitch = 0.2;
        arm.reset();
        drawnBack = arm.options.distance;
      } else arm.setOptions({ distance: drawnBack });
      touched = true;
    },
    get carried() {
      return !!carried;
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
      world.stand(at.y);
      if (world.refresh() && !world.free(at.x, at.z)) Object.assign(at, world.settle(at) ?? at);
      dress();
      if (carried) {
        const o = carried(dt);
        Object.assign(at, { x: o.x, y: o.y, z: o.z });
        lift = o.up;
        facing = wrap(facing + wrap(o.facing - facing) * ease(14, dt));
        // 鏡頭跟在車後，速度越快退得越遠。玩家轉開以後慢慢回正。
        yaw = wrap(yaw + wrap(o.facing + PI + (o.veer ?? 0) - yaw) * ease(o.calm ? 6 : 2.6, dt));
        pitch += ((o.calm ? 0.12 : 0.24 - (o.pitch ?? 0) * 0.35) - pitch) * ease(2, dt);
        const far = o.calm ? 4.6 : 4.9 + 0.09 * (o.speed ?? 0);
        arm.setOptions({ distance: arm.options.distance + (far - arm.options.distance) * ease(2, dt) });
        mode = 'dry';
        sink = fall = 0;
        fight?.step(dt, at, { moving: false, sprint: false, facing: null, carried: true });
        avatar.update(dt, { speed: 0, walkPhase: 0, grounded: !lift });
        swimmer.hang(o.hang ?? null);
        swimmer.update(dt, { swimming: false, speed: 0 });
        plant();
        body.slope.set(0, 1, 0);
        aim(dt);
        brisk = !!fight?.after(dt, lens);
        folk.advance(dt, at, lively, camera);
        sheds.advance(lively ? dt : 0, at, this.awake);
        touched = false;
        return true;
      }
      const press = heading(keys, yaw),
        sprint = keys.has('shift'),
        way = press && atan2(press.x, press.z);
      fight?.aimed(way);
      // 說話和看望遠鏡時怪物也停下來。
      const wish = fight && !regard && !lens ? fight.step(dt, at, { moving: !!press, sprint, facing: way }) : null,
        go = wish?.hold || mount ? null : press,
        want = go ? (sprint ? PACE.sprint : PACE.run) * (wish?.pace ?? 1) : 0;
      mode = wish?.mode ?? 'dry';
      if (wish?.hold || mount) speed = 0;
      if (go) shift = go;
      speed += (want - speed) * ease(go ? 9 : 13, dt);
      if (!go && speed < 0.12) speed = 0;
      const before = { x: at.x, y: at.y, z: at.z };
      if (mount) hoist(dt);
      else if (speed) {
        const next = world.move(at, shift.x * speed * dt, shift.z * speed * dt),
          gone = hypot(next.x - at.x, next.z - at.z);
        at.x = next.x;
        at.z = next.z;
        // 踏上台階時身體平順地升高。
        at.y += (next.y - at.y) * ease(16, dt);
        if (hypot(at.x, at.z) > gate) at.y = next.y;
        // 頂著岸游，搆得到就撐上去。
        leaning = (mode === 'swim' || mode === 'ice') && go && gone < speed * dt * 0.45 ? leaning + dt : 0;
        if (leaning > 0.16) {
          const to = world.ledge(at, atan2(go.x, go.z));
          leaning = 0;
          if (to) {
            mount = { t: 0, from: { x: at.x, z: at.z }, high: at.y + sink, to };
            facing = atan2(go.x, go.z);
            swimmer.climb(CLIMB);
          }
        }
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
      if (wish?.push && !mount) {
        const next = world.move(at, wish.push.x, wish.push.z);
        Object.assign(at, next);
      }
      // 從岸上踏進海裡，或從深水踩到階梯，地面高度會跳一段。差額先記在身子上，再慢慢落下去。
      if (!mount && hypot(at.x, at.z) > gate - 1 && Math.abs(at.y - before.y) > 0.3) sink += before.y - at.y;
      if (!mount) soak(dt);
      // 鎖定目標時鏡頭留在身後，把目標放在正前方。
      const mark = fight?.focus;
      if (mark && !regard && !lens) {
        // 鏡頭偏在肩後，貼身時偏得多一些，主角才不會擋住對手。
        const aside = 0.2 + 0.34 * max(0, 1 - hypot(mark.x - at.x, mark.z - at.z) / 9);
        yaw = wrap(yaw + wrap(atan2(mark.x - at.x, mark.z - at.z) + PI + aside - yaw) * ease(5, dt));
        pitch += (0.26 - pitch) * ease(3, dt);
      }
      // 首領比人高一倍，鏡頭退遠一些才看得到牠整個人。
      const far = mark?.wide && !regard && !lens;
      if (far && !roomy) roomy = arm.options.distance;
      if (roomy && !regard) {
        const to = far ? max(roomy, 6.6) : roomy;
        arm.setOptions({ distance: arm.options.distance + (to - arm.options.distance) * ease(2.4, dt) });
        if (!far && Math.abs(arm.options.distance - roomy) < 0.03) roomy = 0;
      }
      if (typeof wish?.face === 'number') facing = wrap(facing + wrap(wish.face - facing) * ease(26, dt));
      else if (go) facing = wrap(facing + wrap(atan2(shift.x, shift.z) - facing) * ease(13, dt));
      // 鎖定後站著不動時面向對手。
      else if (mark && !wish?.hold) facing = wrap(facing + wrap(atan2(mark.x - at.x, mark.z - at.z) - facing) * ease(12, dt));
      if (rising || lift) {
        // 上升時輕一些，落下時重一些，起跳俐落、落地不飄。
        rising -= (rising > 0 ? 17 : 23) * dt;
        lift = max(0, lift + rising * dt);
        if (!lift) rising = 0;
        touched = true;
      }
      const moved = speed > 0 || hypot(at.x - before.x, at.y - before.y, at.z - before.z) > 1e-4,
        old = camera.position.clone(),
        afloat = mode === 'swim';
      if (moved || lively || fight) avatar.update(dt, { speed: afloat || mount ? 0 : gaitOf(speed), walkPhase: stride * 2.6, grounded: !lift && fall < 2, wade: mode === 'wade' });
      swimmer.update(dt, { swimming: afloat, speed });
      swimmer.bear(dt, !!fight?.burden);
      plant();
      if (fight?.burden) {
        root.updateMatrixWorld(true);
        const [l, r] = [swimmer.hand('L', palm), swimmer.hand('R', thumb)];
        fight.bear({ x: (l.x + r.x) / 2 + 0.06 * Math.sin(facing), y: (l.y + r.y) / 2 + 0.1, z: (l.z + r.z) / 2 + 0.06 * Math.cos(facing) }, facing);
      }
      aim(dt);
      brisk = !!fight?.after(dt, lens);
      const changed = [folk.advance(dt, at, lively, camera), sheds.advance(lively ? dt : 0, at, this.awake)].some(Boolean);
      const drift = changed || brisk || moved || touched || mode !== 'dry' || sink !== 0 || old.distanceTo(camera.position) > 5e-4;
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
