// 骨骼：一種模型一次繪製。頂點記骨骼編號，矩陣放在貼圖，構裝、守層者與會動的機關都走這裡，不用一個零件畫一次。
// MIT. ai_assisted: true, human_reviewed: false
import * as THREE from 'three';

const RAD = Math.PI / 180, STRIDE = 7;                              // 每根骨骼：轉角 xyz（YXZ 順序，弧度）、位移 xyz、縮放
const EASE = { lin: (x) => x, in: (x) => x * x * x, out: (x) => 1 - (1 - x) ** 3, io: (x) => x * x * (3 - 2 * x), hit: (x) => 1 - (1 - x) ** 5, hold: () => 0 };

/**
 * info：{ bones: [{ name, parent, at: [x, y, z] }] }。parent 為 -1 的是根；at 是靜止姿勢下、模型座標裡的轉軸位置，父骨骼要排在前面。
 * 靜止姿勢的骨骼座標軸一律和模型相同（x 右、y 上、z 朝前），轉角的意義因此每根都一樣：x 正＝往前點、y 正＝往左轉、z 正＝往左倒。
 * 場內機關（橋、桿）朝向各不相同，可另給 yaw（弧度，俯視逆時針）：轉角與位移改用轉過 yaw 的座標軸。
 */
export function createRig({ gltf, info, world, max = 1, shadow = false, node = null }) {
  let src = null;
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => { if (o.isMesh && o.name !== 'collider' && (!node || o.name === node)) src ??= o; });
  if (!src) throw new Error(`rig: ${node ?? 'mesh'} not found`);
  const g0 = src.geometry, geo = new THREE.InstancedBufferGeometry(), p0 = g0.attributes.position, p = new Float32Array(p0.count * 3), v = new THREE.Vector3();
  for (let i = 0; i < p0.count; i++) v.fromBufferAttribute(p0, i).applyMatrix4(src.matrixWorld).toArray(p, i * 3);      // 量化格還原成公尺
  for (const [k, a] of Object.entries(g0.attributes)) if (k !== 'position') geo.setAttribute(k, a);
  geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
  geo.setIndex(g0.index);
  geo.instanceCount = 0;
  src.material.dispose();

  const bones = info.bones, n = bones.length, id = Object.fromEntries(bones.map((b, i) => [b.name, i])), W = n * 3 + 2;
  bones.forEach((b, i) => { if (b.parent >= i) throw new Error(`rig: bone order ${b.name}`); });
  const at = bones.map((b) => new THREE.Vector3(...b.at)), rel = bones.map((b, i) => (b.parent < 0 ? at[i].clone() : at[i].clone().sub(at[b.parent])));
  const data = new Float32Array(W * max * 4), tex = new THREE.DataTexture(data, W, max, THREE.RGBAFormat, THREE.FloatType);
  tex.minFilter = tex.magFilter = THREE.NearestFilter;
  const { material, depth } = world.boned(n, { value: tex });
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'rig';
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  mesh.customDepthMaterial = depth;
  const actors = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), t = new THREE.Vector3(), s = new THREE.Vector3(), one = new THREE.Matrix4(), turn = bones.map((b) => (b.yaw ? [new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), b.yaw), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -b.yaw)] : null));

  function matrices(a) {
    one.compose(a.pos, q.setFromEuler(e.set(a.tilt, a.yaw, 0)), s.setScalar(a.scale));
    for (let i = 0; i < n; i++) {
      const o = i * STRIDE, c = a.pose, par = bones[i].parent;
      q.setFromEuler(e.set(c[o], c[o + 1], c[o + 2]));
      v.set(c[o + 3], c[o + 4], c[o + 5]);
      if (turn[i]) { q.premultiply(turn[i][0]).multiply(turn[i][1]); v.applyQuaternion(turn[i][0]); }
      m.compose(t.copy(rel[i]).add(v), q, s.setScalar(c[o + 6]));
      a.mats[i].multiplyMatrices(par < 0 ? one : a.mats[par], m);
    }
  }
  return {
    mesh, bones, id, max, n, geometry: geo,
    /** 產生一個實例。light：開根號編碼的天光、反彈、燈火，和頂點烘焙同單位（見 lightField） */
    actor() {
      if (actors.length >= max) throw new Error('rig: too many actors');
      const a = {
        visible: true, pos: new THREE.Vector3(), yaw: 0, tilt: 0, scale: 1, light: [1, 1, 1], flash: 0, glow: 1, dissolve: 0, seed: actors.length * .37 % 1,
        pose: new Float32Array(n * STRIDE), mats: Array.from({ length: n }, () => new THREE.Matrix4()),
        /** 骨骼座標（以靜止姿勢的模型座標表示的點）換算成世界座標 */
        point(bone, local, out = new THREE.Vector3()) { return out.copy(local).sub(at[id[bone]]).applyMatrix4(a.mats[id[bone]]); },
        refresh() { matrices(a); }
      };
      for (let i = 0; i < n; i++) a.pose[i * STRIDE + 6] = 1;
      matrices(a);
      actors.push(a);
      return a;
    },
    remove(a) { const i = actors.indexOf(a); if (i >= 0) actors.splice(i, 1); },
    /** 每幀一次：算出看得見的實例，寫進貼圖 */
    update() {
      let row = 0;
      for (const a of actors) {
        if (!a.visible) continue;
        matrices(a);
        let o = row++ * W * 4;
        for (let i = 0; i < n; i++, o += 12) {
          const x = a.mats[i].elements, d = at[i];                   // 頂點以模型座標存放：先移回轉軸
          for (let r = 0; r < 3; r++) { data[o + r * 4] = x[r]; data[o + r * 4 + 1] = x[4 + r]; data[o + r * 4 + 2] = x[8 + r]; data[o + r * 4 + 3] = x[12 + r] - x[r] * d.x - x[4 + r] * d.y - x[8 + r] * d.z; }
        }
        data.set(a.light, o);
        data.set([a.flash, a.glow, a.dissolve, a.seed], o + 4);
      }
      geo.instanceCount = row;
      mesh.visible = row > 0;
      if (row) tex.needsUpdate = true;
    },
    dispose() { geo.dispose(); tex.dispose(); material.dispose(); depth.dispose(); mesh.removeFromParent(); }
  };
}

/**
 * 動作：{ dur, loop, keys: [[秒, 姿勢, 緩動], …], events: [[秒, 名稱], …] }。
 * 姿勢：{ 骨骼: [x, y, z]（度）, '骨骼@': [dx, dy, dz]（公尺）, '骨骼*': 縮放 }；沒寫到的骨骼取 clips.$base，再沒有就是靜止姿勢。緩動是「到這一格」的走法。
 */
export function compileClips(rig, clips) {
  const pack = (pose) => {
    const o = new Float32Array(rig.n * STRIDE);
    for (let i = 0; i < rig.n; i++) o[i * STRIDE + 6] = 1;
    for (const [k, x] of [...Object.entries(clips.$base ?? {}), ...Object.entries(pose)]) {
      const c = k.at(-1), name = c === '@' || c === '*' ? k.slice(0, -1) : k, i = rig.id[name];
      if (i === undefined) throw new Error(`clip: unknown bone ${name}`);
      if (c === '*') o[i * STRIDE + 6] = x; else if (c === '@') o.set(x, i * STRIDE + 3); else o.set(x.map((d) => d * RAD), i * STRIDE);
    }
    return o;
  };
  return Object.fromEntries(Object.entries(clips).filter(([k]) => k[0] !== '$').map(([k, c]) => [k, { name: k, dur: c.dur, loop: !!c.loop, events: c.events ?? [], keys: c.keys.map(([t, pose, ease = 'io']) => ({ t, v: pack(pose), ease: EASE[ease] })) }]));
}

export class Animator {
  /** onEvent(名稱, 動作名稱) */
  constructor(rig, actor, clips, onEvent = () => {}) {
    Object.assign(this, { rig, actor, clips, onEvent, clip: null, t: 0, speed: 1, fade: 0, dur: 0, from: new Float32Array(actor.pose.length), out: new Float32Array(actor.pose.length), done: true });
  }

  /** 換動作：由目前姿勢淡入。同一個動作播放中不重來，除非 restart */
  play(name, { fade = .18, speed = 1, restart = false, at = 0 } = {}) {
    const c = this.clips[name];
    if (!c) throw new Error(`clip: ${name}`);
    this.speed = speed;
    if (this.clip === c && !restart && !this.done) return;
    this.from.set(this.actor.pose);
    Object.assign(this, { clip: c, t: at, fade: 0, dur: fade, done: false });
  }

  get name() { return this.clip?.name; }

  sample(c, t, o) {
    const k = c.keys;
    let i = 0;
    while (i + 1 < k.length && k[i + 1].t <= t) i++;
    const a = k[i], b = k[i + 1];
    if (!b) { o.set(a.v); return; }
    const u = b.ease(Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t))));
    for (let j = 0; j < o.length; j++) o[j] = a.v[j] + (b.v[j] - a.v[j]) * u;
  }

  update(dt) {
    const c = this.clip;
    if (!c) return;
    const was = this.t;
    this.t += dt * this.speed;
    for (const [t, name] of c.events) if (was <= t && this.t > t) this.onEvent(name, c.name);
    if (this.t >= c.dur) { if (c.loop) { this.t %= c.dur; } else { this.t = c.dur; this.done = true; } }
    this.sample(c, this.t, this.out);
    this.fade += dt;
    const k = this.dur ? EASE.io(Math.min(1, this.fade / this.dur)) : 1, p = this.actor.pose;
    for (let j = 0; j < p.length; j++) p[j] = k < 1 ? this.from[j] + (this.out[j] - this.from[j]) * k : this.out[j];
  }

  /** 在動作之上再加轉角（弧度），例如轉頭看玩家。update 之後呼叫 */
  add(bone, x = 0, y = 0, z = 0) { const o = this.rig.id[bone] * STRIDE, p = this.actor.pose; p[o] += x; p[o + 1] += y; p[o + 2] += z; }
}

/** 由地面頂點的烘焙光做成 2 m 見方的格子，讓會動的東西跟著所在位置變亮變暗。 */
export function lightField(meshes, size = 2) {
  const map = new Map(), key = (x, y, z) => `${Math.floor(x / size)},${Math.round((y + 1) / 4)},${Math.floor(z / size)}`, v = new THREE.Vector3();
  for (const o of meshes) {
    const { position: p, normal: n, color: c, _mat: f } = o.geometry.attributes;
    for (let i = 0; i < p.count; i++) {
      if (n.getY(i) < .9) continue;
      v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
      const k = key(v.x, v.y, v.z), e = map.get(k) ?? [0, 0, 0, 0], w = f ? f.getZ(i) : 0, u = w & 32 ? 255 / 31 : w & 16 ? 255 / 63 : 1;      // 位元數較少的烘焙光，見 material.js
      e[0] += c.getX(i) * u; e[1] += c.getY(i) * u; e[2] += c.getZ(i) * u; e[3]++;
      map.set(k, e);
    }
  }
  /** 附近九格平均，寫進 out；沒有資料時保留原值 */
  return (x, y, z, out, ease = 1) => {
    let a = 0, b = 0, c = 0, n = 0;
    for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const e = map.get(key(x + i * size, y, z + j * size)); if (e) { const w = i || j ? .5 : 1; a += e[0] / e[3] * w; b += e[1] / e[3] * w; c += e[2] / e[3] * w; n += w; } }
    if (n) { out[0] += (a / n - out[0]) * ease; out[1] += (b / n - out[1]) * ease; out[2] += (c / n - out[2]) * ease; }
    return out;
  };
}
