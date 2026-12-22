// Steel, ash and shards · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { createSwordTrail } from '../../shared/sword-trail/sword-trail.js';
import { canvasMap, randomSource } from './materials.js';

const tones = {
  steel: [0xfff0cf, 0xffb35c], bronze: [0xffd9a0, 0xff9a45], stone: [0x9d9389, 0x6c645d], fur: [0xff8a4a, 0x8d4a30],
  ash: [0xb9aa9c, 0x7a6b62], shard: [0xbfe4ff, 0x7fb6ff], dawn: [0xffe9bd, 0xffc478],
};

export function effects(scene, camera, touch) {
  const slash = createSwordTrail({ THREE: T, scene, camera, level: touch ? 'phone' : 'full',
    colors: { steel: { color: '#a9b8cc', inner: 0.42 }, skill: { color: '#ffb469', inner: 0.3 } } });

  // One pool of splinters for every blow on the floor.
  const count = touch ? 220 : 420, random = randomSource(131);
  const pieces = Array.from({ length: count }, () => ({ p: new T.Vector3(), v: new T.Vector3(), age: 1, life: 1, size: 0, fall: 6, spin: random() * 6, tone: new T.Color() }));
  const bits = new T.InstancedMesh(new T.OctahedronGeometry(1), new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false, fog: false }), count);
  bits.instanceMatrix.setUsage(T.DynamicDrawUsage);
  bits.frustumCulled = false;
  bits.setColorAt(0, new T.Color(1, 1, 1));
  scene.add(bits);
  let head = 0, busy = 0;
  const m = new T.Object3D(), c = new T.Color(), a = new T.Color(), b = new T.Color();
  function emit(point, kind, n, shape) {
    a.set(tones[kind][0]);
    b.set(tones[kind][1]);
    for (let i = 0; i < n; i++) {
      const q = pieces[head = (head + 1) % count];
      const { spread, rise, fall, life, size, jitter = 0.05 } = shape;
      q.p.set(point.x + (random() - 0.5) * jitter, point.y + (random() - 0.5) * jitter * 1.4, point.z + (random() - 0.5) * jitter);
      q.v.set((random() - 0.5) * spread, random() * rise, (random() - 0.5) * spread);
      q.tone.copy(a).lerp(b, random());
      Object.assign(q, { age: 0, life: life * (0.6 + random() * 0.7), size: size * (0.5 + random()), fall });
    }
    busy = 3;
  }

  // The path of a committed lunge, faint as disturbed ash.
  const lane = new T.Mesh(new T.PlaneGeometry(1, 1).translate(0, 0.5, 0), new T.MeshBasicMaterial({ map: canvasMap(128, g => {
    const side = g.createLinearGradient(0, 0, 128, 0);
    for (const [stop, k] of [[0, 0], [0.12, 0.75], [0.3, 0.2], [0.7, 0.2], [0.88, 0.75], [1, 0]]) side.addColorStop(stop, 'rgba(255,92,38,' + k + ')');
    g.fillStyle = side;
    g.fillRect(0, 0, 128, 128);
    g.globalCompositeOperation = 'destination-in';
    const far = g.createLinearGradient(0, 0, 0, 128);
    far.addColorStop(0, '#fff0');
    far.addColorStop(0.35, '#fff');
    far.addColorStop(1, '#fff5');
    g.fillStyle = far;
    g.fillRect(0, 0, 128, 128);
  }), transparent: true, depthWrite: false, toneMapped: false }));
  lane.rotation.order = 'YXZ';
  lane.rotation.x = -Math.PI / 2;
  lane.visible = false;
  scene.add(lane);

  // The bell's ring over the floor, and the small circles where plates will land.
  const halo = canvasMap(256, g => {
    const r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    for (const [stop, k] of [[0, 0], [0.7, 0.02], [0.9, 0.5], [0.955, 1], [0.99, 0.2], [1, 0]]) r.addColorStop(stop, 'rgba(255,214,150,' + k + ')');
    g.fillStyle = r;
    g.fillRect(0, 0, 256, 256);
  });
  const flat = new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const wave = new T.Mesh(flat, new T.MeshBasicMaterial({ map: halo, transparent: true, depthWrite: false, toneMapped: false, blending: T.AdditiveBlending }));
  wave.visible = false;
  scene.add(wave);
  const marks = new T.InstancedMesh(flat, new T.MeshBasicMaterial({ map: halo, transparent: true, depthWrite: false, toneMapped: false, blending: T.AdditiveBlending }), 16);
  const falling = new T.InstancedMesh(new T.BoxGeometry(0.16, 0.38, 0.025), new T.MeshStandardMaterial({ color: 0xe0cfa2, metalness: 0.7, roughness: 0.35 }), 16);
  for (const mesh of [marks, falling]) { mesh.count = 0; mesh.frustumCulled = false; scene.add(mesh); }

  let cutting = null;
  return {
    trail(blade, look) {
      if (look) slash.sample(blade.start, blade.end, look, { hand: 0 });
      else if (cutting) slash.end(0);
      cutting = look;
    },
    mark(point, along, heavy) { slash.mark(point, along, !!heavy, heavy ? 'skill' : 'steel'); },
    spark(point, kind = 'steel', n = 16) {
      if (kind === 'ash') emit(point, kind, n, { spread: 2.6, rise: 1.7, fall: 0.7, life: 1.5, size: 0.02, jitter: 0.8 });
      else if (kind === 'stone' || kind === 'fur') emit(point, kind, n, { spread: 3.6, rise: 3, fall: 9, life: 0.5, size: 0.026, jitter: 0.2 });
      else emit(point, kind, n, { spread: 5.4, rise: 3.8, fall: 8.5, life: 0.36, size: 0.017 });
    },
    shatter(point, kind = 'shard', n = 80, wide = 1) {
      emit(point, 'shard', n, { spread: 2.6 * wide, rise: 2.8 * wide, fall: -0.25, life: 1.9, size: 0.055, jitter: 0.9 * wide });
      if (kind !== 'shard') emit(point, kind, Math.round(n * 0.5), { spread: 1.6 * wide, rise: 1.4 * wide, fall: 0.5, life: 1.6, size: 0.025, jitter: 1.1 * wide });
    },
    aim(pos, yaw, length, windup) {
      lane.visible = windup > 0;
      if (!windup) return;
      lane.position.set(pos.x, pos.y + 0.06, pos.z);
      lane.rotation.y = yaw;
      lane.scale.set(1.5, length, 1);
      lane.material.opacity = 0.2 + 0.6 * windup;
    },
    ring(r) {
      wave.visible = !!r;
      if (!r) return;
      wave.position.set(r.x, 0.05, r.z);
      wave.scale.setScalar(r.r / 0.955);
      wave.material.opacity = 0.95 * (1 - (r.r / r.end) ** 3);
    },
    omens(list) {
      marks.count = falling.count = Math.min(16, list.length);
      for (let i = 0; i < marks.count; i++) {
        const o = list[i], f = Math.min(1, o.age / 0.95);
        m.position.set(o.x, 0.05, o.z);
        m.rotation.set(0, 0, 0);
        m.scale.setScalar(o.down ? (o.keep ? 0.6 + Math.sin(o.age * 6) * 0.05 : 0) : o.r * (0.4 + 0.6 * f));
        m.updateMatrix();
        marks.setMatrixAt(i, m.matrix);
        m.position.y = o.down ? 0.03 : 0.2 + (1 - f * f) * 9;
        m.rotation.set(o.down ? Math.PI / 2 : f * 9, i * 1.3, f * 5 * (o.down ? 0 : 1));
        m.scale.setScalar(1);
        m.updateMatrix();
        falling.setMatrixAt(i, m.matrix);
      }
      marks.instanceMatrix.needsUpdate = falling.instanceMatrix.needsUpdate = true;
    },
    update(dt, floor) {
      slash.update(dt);
      bits.visible = busy > 0;
      if (busy <= 0) return;
      busy -= dt;
      pieces.forEach((q, i) => {
        q.age += dt;
        const f = q.age / q.life;
        if (f >= 1) { m.scale.setScalar(0); m.updateMatrix(); bits.setMatrixAt(i, m.matrix); return; }
        q.v.y -= q.fall * dt;
        q.p.addScaledVector(q.v, dt);
        if (q.p.y < floor + 0.02) { q.p.y = floor + 0.02; q.v.multiplyScalar(0.4); }
        m.position.copy(q.p);
        m.rotation.set(q.spin + q.age * 6, q.spin * 2.1, q.spin - q.age * 3);
        m.scale.set(q.size, q.size * 2.8, q.size).multiplyScalar(1 - f * f);
        m.updateMatrix();
        bits.setMatrixAt(i, m.matrix);
        bits.setColorAt(i, c.copy(q.tone).multiplyScalar(1 - f));
      });
      bits.instanceMatrix.needsUpdate = bits.instanceColor.needsUpdate = true;
    },
    clear() { slash.clear(); busy = 0; bits.visible = lane.visible = wave.visible = false; marks.count = falling.count = 0; },
    dispose() { slash.dispose(); },
  };
}
