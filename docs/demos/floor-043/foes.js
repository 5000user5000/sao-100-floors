// 花海的怪物：載入模型、擺姿勢、頭頂的光標，還有倒下時碎成的多邊形。規則在 duel.js，這裡只負責畫面。
import { createAssets } from '../../shared/assets/assets.js';
import { getSmartGltfLoader } from '../../shared/models/rig-loader.js';
import { createGroundWarn } from '../../shared/ground-warn/ground-warn.js';
import { T } from './kit.js';
import { LAYER } from './critters.js';
import { createFigure, tilt } from './figure.js';
import { bind, crown, pose } from './puppet-rig.js';
import { kinds } from './duel-plan.js';

const { sin, cos, min, max, random, hypot, PI } = Math;
// 晃動、碎片這些東西放在走動的圖層，不寫入靜態的陰影和間接光。
export function onStage(o) {
  o.traverse((m) => {
    m.layers.set(LAYER);
    m.frustumCulled = false;
    m.castShadow = false;
    m.userData.live = m.userData.lively = true;
  });
  return o;
}

// 碎成多邊形。從身體表面取點，每點一片發亮的三角形，先往外迸開再往上飄散。
export function createShards(scene, count = 420) {
  const tri = new T.BufferGeometry();
  tri.setAttribute('position', new T.Float32BufferAttribute([-0.5, -0.32, 0, 0.55, -0.24, 0, 0.02, 0.6, 0], 3));
  const mesh = onStage(new T.InstancedMesh(tri, new T.MeshBasicMaterial({ transparent: true, opacity: 0.9, side: T.DoubleSide, depthWrite: false, toneMapped: false }), count)),
    bits = Array.from({ length: count }, () => ({ p: new T.Vector3(), v: new T.Vector3(), spin: new T.Vector3(), q: new T.Euler(), age: 9, life: 1, size: 0 })),
    pen = new T.Object3D(),
    spot = new T.Vector3(),
    hue = new T.Color();
  mesh.name = 'floor43_shards';
  mesh.renderOrder = 4;
  mesh.count = 0;
  mesh.setColorAt(0, hue.set(0xffffff));
  scene.add(mesh);
  let next = 0;
  const lit = [
    [0.75, 1.9, 2.6],
    [1.5, 2.3, 2.7],
    [0.35, 1.15, 2.4],
  ];
  function put(at, away, push, tints = lit, size = 1) {
    const b = bits[next],
      k = next;
    next = (next + 1) % count;
    b.p.copy(at);
    b.v.copy(away).multiplyScalar(push * (0.5 + random())).add({ x: random() - 0.5, y: 0.5 + random() * 0.9, z: random() - 0.5 });
    b.spin.set(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(13);
    b.q.set(random() * 6, random() * 6, random() * 6);
    b.age = 0;
    b.life = 0.7 + random() * 0.9;
    b.size = (0.05 + 0.13 * random() ** 2) * size;
    mesh.setColorAt(k, hue.setRGB(...tints[k % tints.length]));
    mesh.instanceColor.needsUpdate = true;
  }
  return {
    // meshes 是要碎掉的身體，heart 是中心。
    burst(meshes, heart, many = 150) {
      const list = meshes.filter((m) => m.visible && m.geometry.attributes.position);
      if (!list.length) return;
      for (let i = 0; i < many; i++) {
        const m = list[i % list.length],
          n = m.geometry.attributes.position.count,
          k = (random() * n) | 0;
        if (m.isSkinnedMesh) m.getVertexPosition(k, spot);
        else spot.fromBufferAttribute(m.geometry.attributes.position, k);
        m.localToWorld(spot);
        put(spot, spot.clone().sub(heart).normalize(), 1.7);
      }
    },
    // 傷口、結晶和紅線斷開時的少量碎片。
    chips(at, way, many, tints, push = 2.2) {
      for (let i = 0; i < many; i++) put(at, way.clone().add({ x: random() - 0.5, y: random() * 0.6, z: random() - 0.5 }).normalize(), push, tints, 0.55);
    },
    update(dt) {
      let n = 0;
      for (let k = 0; k < count; k++) {
        const b = bits[k],
          alive = (b.age += dt) < b.life;
        if (alive) {
          b.v.multiplyScalar(Math.exp(-2.6 * dt));
          b.v.y += 0.75 * dt;
          b.p.addScaledVector(b.v, dt);
          b.q.x += b.spin.x * dt;
          b.q.y += b.spin.y * dt;
          n = k + 1;
        }
        pen.position.copy(b.p);
        pen.rotation.copy(b.q);
        pen.scale.setScalar(alive ? b.size * min(1, 3 * (1 - b.age / b.life)) : 0);
        pen.updateMatrix();
        mesh.setMatrixAt(k, pen.matrix);
      }
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
      return n > 0;
    },
    clear() {
      for (const b of bits) b.age = 9;
      mesh.count = 0;
    },
    mesh,
  };
}

// 光標的顏色看等級差：比自己弱的是淺粉色，越強越深，強出很多時近乎黑紅。
export function threat(foe, hero) {
  const d = foe - hero;
  return d <= -8 ? '#ffb9be' : d < -3 ? '#ff7d80' : d <= 3 ? '#ff3a3f' : d < 8 ? '#c20f22' : '#7a0418';
}
const gem = new T.OctahedronGeometry(0.082, 0);
gem.scale(1, 1.75, 1);
function cursor(tint) {
  const m = onStage(new T.Mesh(gem, new T.MeshStandardMaterial({ color: tint, emissive: tint, emissiveIntensity: 0.85, roughness: 0.18, metalness: 0.1, flatShading: true, transparent: true, opacity: 0.94 })));
  m.renderOrder = 3;
  return m;
}
// 傷口：被劃開的地方留下一道發紅光的切面，過幾秒才消失。
const slit = new T.BufferGeometry();
{
  const n = 10,
    p = [],
    id = [];
  for (let i = 0; i <= n; i++) {
    const x = i / n - 0.5,
      h = 0.5 * (1 - 4 * x * x) * (i % 2 ? 1 : 0.72);
    p.push(x, h, 0, x, -h, 0);
    if (i < n) id.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
  }
  slit.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  slit.setIndex(id);
}
const gash = () => {
  const m = onStage(new T.Mesh(slit, new T.MeshBasicMaterial({ color: new T.Color(3, 0.16, 0.12), transparent: true, side: T.DoubleSide, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4 })));
  m.renderOrder = 2;
  m.visible = false;
  return m;
};

// 飛針留下的紅線網。
function web(r) {
  const p = [],
    n = 9,
    line = (a, b, w) => {
      const [dx, dz] = [b[0] - a[0], b[1] - a[1]],
        l = hypot(dx, dz) || 1,
        [nx, nz] = [(-dz / l) * w, (dx / l) * w];
      p.push(a[0] + nx, 0, a[1] + nz, a[0] - nx, 0, a[1] - nz, b[0] + nx, 0, b[1] + nz, b[0] + nx, 0, b[1] + nz, a[0] - nx, 0, a[1] - nz, b[0] - nx, 0, b[1] - nz);
    },
    at = (k, q) => [sin((k / n) * 2 * PI) * q * r * (0.9 + 0.1 * sin(k * 5)), cos((k / n) * 2 * PI) * q * r * (0.9 + 0.1 * sin(k * 5))];
  for (let k = 0; k < n; k++) {
    line([0, 0], at(k, 1), 0.012);
    for (const q of [0.36, 0.66, 0.94]) line(at(k, q), at(k + 1, q), 0.01);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  const m = onStage(new T.Mesh(g, new T.MeshBasicMaterial({ color: new T.Color(2.2, 0.1, 0.14), transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false, toneMapped: false })));
  m.renderOrder = 2;
  return m;
}

// 預警離地的高度。營地是踩平的空地，太高會蓋到腿。
const LIFT = 0.24;
export function createFoes({ scene, sun, ground, admit, calm = false }) {
  const root = new T.Group();
  root.name = 'floor43_foes';
  scene.add(root);
  const shards = createShards(scene),
    bodies = new Map(),
    props = new Map(),
    moulds = {},
    warns = [];
  let state = 'away',
    tried = 0;
  const heightAt = (p) => ground.heightAt(p) ?? 0;
  const paint = (m) => {
    const c = m.clone();
    c.emissive = new T.Color(0x000000);
    c.emissiveMap = null;
    c.envMapIntensity = 1.1;
    return c;
  };
  async function load(camp) {
    state = 'coming';
    tried = performance.now();
    try {
      const store = createAssets({ base: import.meta.url, manifest: './asset-manifest.json' });
      await Promise.all(
        [...new Set(camp.map((q) => q.kind))].map(async (kind) => {
          moulds[kind] ??= bind(kind, (await getSmartGltfLoader().parseAsync(await store.bytes(kinds[kind].model), '')).scene);
        }),
      );
      for (const q of camp) {
        if (bodies.has(q.id)) continue;
        const rig = moulds[q.kind].raise(q.plan.tall, paint),
          group = new T.Group(),
          mark = cursor('#ff3a3f');
        group.name = 'floor43_' + q.id;
        group.add(rig.root);
        const body = createFigure(group, { wide: q.plan.tall * 0.62, tall: q.plan.tall * 1.25 });
        body.dress();
        const cuts = Array.from({ length: 4 }, gash);
        for (const c of cuts) rig.bone.torso.add(c);
        mark.position.y = crown(rig) + 0.34;
        group.add(mark);
        group.visible = false;
        root.add(group);
        const b = { rig, group, body, mark, cuts, age: random() * 9, phase: 0, flash: 0, gone: 0, ready: false, shown: false, cut: 0, at: new T.Vector3() };
        bodies.set(q.id, b);
        group.updateMatrixWorld(true);
        admit(group, () => (b.ready = true));
      }
      state = 'here';
    } catch (e) {
      // 下載失敗時花海照常走動，只是沒有怪物。走遠再回來會重試。
      console.warn('[floor-043] foes', e);
      state = 'missing';
    }
  }
  // 同時最多幾個預警。
  function warner() {
    let w = warns.find((v) => !v.mesh.visible);
    if (!w) {
      w = createGroundWarn({ THREE: T, scene: root, lift: LIFT, calm });
      onStage(w.mesh);
      warns.push(w);
    }
    return w;
  }
  const chest = (b) => b.rig.bone.torso.getWorldPosition(new T.Vector3()).add({ x: 0, y: b.rig.tall * 0.13, z: 0 });
  return {
    root,
    shards,
    get ready() {
      return state === 'here' && [...bodies.values()].every((b) => b.ready);
    },
    heart: (id) => chest(bodies.get(id)),
    // 頭頂，血條跟著它。
    top(id, out) {
      const b = bodies.get(id);
      return b?.shown ? out.copy(b.group.position).add({ x: 0, y: crown(b.rig) + 0.34, z: 0 }) : null;
    },
    // 挨了一刀。along 是刀走的方向。
    wound(id, along, from, heavy) {
      const b = bodies.get(id);
      if (!b) return;
      b.flash = 1;
      const c = b.cuts[b.cut++ % b.cuts.length],
        bone = b.rig.bone.torso,
        tall = b.rig.tall,
        // 傷口貼在朝向玩家的那一面。
        out = new T.Vector3(from.x - b.group.position.x, 0, from.z - b.group.position.z).normalize(),
        at = chest(b).addScaledVector(out, tall * 0.115);
      at.y += (random() - 0.5) * tall * 0.12;
      const flat = along.clone().addScaledVector(out, -along.dot(out)).normalize(),
        up = new T.Vector3().crossVectors(out, flat),
        turn = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(flat, up, out));
      c.position.copy(bone.worldToLocal(at));
      c.quaternion.copy(bone.getWorldQuaternion(new T.Quaternion()).invert()).multiply(turn);
      c.scale.set(heavy ? 0.36 : 0.24, heavy ? 0.045 : 0.026, 1);
      c.userData.age = 0;
      c.visible = true;
    },
    wind(q, { area, time, crush }) {
      const b = bodies.get(q.id);
      if (!b) return;
      b.warn?.cancel();
      b.warn = warner();
      b.warn.show({ ...area, y: heightAt(area), color: crush ? '#ff2a3a' : '#ff7a2c' });
      b.time = time;
    },
    drop: (id) => void (bodies.get(id)?.warn?.cancel(), bodies.get(id) && (bodies.get(id).warn = null)),
    land(id) {
      const b = bodies.get(id);
      b?.warn?.land();
      if (b) b.warn = null;
    },
    trap(t) {
      const y = heightAt(t);
      if (t.kind === 'net') {
        const m = web(t.r);
        m.position.set(t.x, y + LIFT * 0.7, t.z);
        root.add(m);
        props.set(t.id, { t, m });
        return;
      }
      // 替身：同一副身體，褪成暗紅色，垂著頭等引線燒完。
      const rig = moulds.shears?.raise(kinds.shears.tall, (m) => Object.assign(paint(m), { color: new T.Color(0x8c3038), emissive: new T.Color(0x5a0410) }));
      if (!rig) return;
      const m = onStage(new T.Group().add(rig.root)),
        warn = warner();
      m.position.set(t.x, y, t.z);
      m.rotation.y = t.facing;
      pose(rig, { name: 'stagger', t: 0.4, hold: 9, age: 0.4 });
      root.add(m);
      warn.show({ ...t.area, y, color: '#ff2a3a' });
      props.set(t.id, { t, m, rig, warn });
    },
    clear(t) {
      const o = props.get(t.id);
      if (!o) return;
      props.delete(t.id);
      if (o.warn) t.t >= t.fuse ? o.warn.land() : o.warn.cancel();
      if (o.rig) shards.burst(o.rig.skins, o.m.position.clone().add({ x: 0, y: 1, z: 0 }), 130);
      o.m.removeFromParent();
    },
    // 每幀呼叫。list 是規則裡的怪物，level 是玩家等級。傳回畫面有沒有在動。
    update(dt, list, eye, level, camera) {
      if (state === 'away' || (state === 'missing' && performance.now() - tried > 20000)) {
        if (list.some((q) => hypot(q.x - eye.x, q.z - eye.z) < 170)) load(list);
        return shards.update(dt);
      }
      let astir = shards.update(dt);
      for (const w of warns) w.update(dt);
      for (const q of list) {
        const b = bodies.get(q.id);
        if (!b?.ready) continue;
        const away = hypot(q.x - eye.x, q.z - eye.z);
        b.age += dt;
        if (q.state === 'dead') {
          // 先整個泛白停住，再碎開。
          b.gone += dt;
          if (b.shown && b.gone > 0.2) {
            shards.burst(b.rig.skins, chest(b), q.plan.named ? 260 : 150);
            b.shown = false;
          }
        } else {
          b.gone = 0;
          b.shown = away < 120;
        }
        b.group.visible = b.shown && (b.group.position.set(q.x, heightAt(q), q.z), !!b.body.patch(camera));
        if (!b.group.visible) continue;
        astir = true;
        b.at.copy(b.group.position);
        b.phase += q.gait * dt * (q.kind === 'puppet' ? 3.1 : 1.9);
        if (!b.gone) {
          const m = q.move;
          pose(b.rig, m ? { name: 'attack', t: q.t, wind: m.plan.wind, clip: m.plan.clip, age: b.age } : { name: q.state, t: q.t, hold: q.hold, pace: q.gait, phase: b.phase, age: b.age });
          if (m && b.warn) {
            b.warn.follow({ x: m.area.x, y: heightAt(m.area), z: m.area.z, facing: m.area.facing });
            b.warn.progress(q.t / m.plan.wind);
          }
        }
        tilt(b.body.slope, heightAt, b.at);
        b.body.plant(b.at, q.facing, sun);
        b.body.cast(away < 40);
        b.flash = max(0, b.flash - dt * 7);
        const pop = q.state === 'pop' ? 1 - q.t / 1.2 : 0,
          white = b.gone ? min(1, b.gone * 7) : pop,
          // 蓄力重擊前身上泛紅。
          hot = q.move?.plan.crush && q.t < q.move.plan.wind ? 0.5 * min(1, q.t / q.move.plan.wind) : 0;
        for (const s of b.rig.skins) s.material.emissive.setRGB(1.1 * white + 0.3 * b.flash + hot, 1.9 * white + 0.12 * b.flash, 2.4 * white + 0.12 * b.flash);
        b.mark.visible = !b.gone;
        b.mark.position.y = crown(b.rig) + 0.34 + 0.03 * sin(b.age * 2.1);
        b.mark.rotation.y = b.age * 1.5 - q.facing;
        b.mark.material.color.set(threat(q.level, level));
        b.mark.material.emissive.copy(b.mark.material.color);
        for (const c of b.cuts)
          if (c.visible) {
            c.userData.age += dt;
            c.material.opacity = min(1, 3 - c.userData.age);
            c.visible = c.userData.age < 3;
          }
      }
      for (const { t, m, warn } of props.values()) {
        astir = true;
        if (warn) {
          warn.progress(t.t / t.fuse);
          m.traverse((o) => o.material?.emissive?.setRGB(0.35 + 1.6 * (t.t / t.fuse) ** 3 * (0.6 + 0.4 * sin(t.t * 34)), 0.02, 0.05));
        } else {
          m.scale.setScalar(min(1, t.t * 5));
          m.material.opacity = min(1, t.t * 5, (t.life - t.t) * 2) * (0.62 + 0.2 * sin(t.t * 4));
        }
      }
      return astir;
    },
    reset() {
      for (const b of bodies.values()) {
        b.warn?.hide();
        b.warn = null;
        for (const c of b.cuts) c.visible = false;
      }
      for (const o of props.values()) o.m.removeFromParent(), o.warn?.hide();
      props.clear();
    },
    hide() {
      root.visible = false;
      shards.clear();
    },
    show() {
      root.visible = true;
    },
    patches: (view) => [...bodies.values()].filter((b) => b.group.visible).map((b) => b.body.patch(view)),
    dispose() {
      for (const b of bodies.values()) b.body.dispose();
      for (const w of warns) w.dispose();
      root.removeFromParent();
      shards.mesh.removeFromParent();
    },
  };
}
