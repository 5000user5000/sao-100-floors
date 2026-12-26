// Steel, ash, shards, rings and glints · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { createSwordTrail } from '../../shared/sword-trail/sword-trail.js';
import { canvasMap, randomSource } from './materials.js';

const tones = {
  steel: [0xfff0cf, 0xffb35c], bronze: [0xffd9a0, 0xff9a45], stone: [0x9d9389, 0x6c645d], fur: [0xff8a4a, 0x8d4a30], ash: [0xb9aa9c, 0x7a6b62], ember: [0xffa04a, 0xff5a1e],
  shard: [0xbfe4ff, 0x7fb6ff], dawn: [0xffe9bd, 0xffc478], bone: [0xd8c9a8, 0x8d7f66], glass: [0x9fc4ff, 0xffc98a], dust: [0x6d655f, 0x4a4541], frost: [0xcfe2ff, 0x8fb2e6], blood: [0x8e2a22, 0x4c1512],
};
// How each kind of debris leaves the wound.
const flight = {
  ash: { spread: 2.6, rise: 1.7, fall: 0.7, life: 1.5, size: 0.02, jitter: 0.8 }, dust: { spread: 1.1, rise: 0.4, fall: 1.6, life: 2.2, size: 0.03, jitter: 0.7 }, frost: { spread: 1.6, rise: 1, fall: 0.8, life: 1.4, size: 0.016, jitter: 0.6 },
  stone: { spread: 3.6, rise: 3, fall: 9, life: 0.6, size: 0.028, jitter: 0.2 }, bone: { spread: 3.4, rise: 3.2, fall: 9.8, life: 0.9, size: 0.03, jitter: 0.3 }, fur: { spread: 3.6, rise: 3, fall: 9, life: 0.5, size: 0.026, jitter: 0.2 }, glass: { spread: 6, rise: 3.6, fall: 9.8, life: 1.3, size: 0.045, jitter: 1 },
  ember: { spread: 1.4, rise: 2.4, fall: -0.9, life: 1.3, size: 0.016, jitter: 0.4 }, blood: { spread: 2.4, rise: 2.2, fall: 9, life: 0.5, size: 0.02, jitter: 0.1 }, shard: { spread: 2.6, rise: 2.8, fall: -0.25, life: 1.9, size: 0.055, jitter: 0.9 },
};
const struck = { spread: 5.4, rise: 3.8, fall: 8.5, life: 0.36, size: 0.017 };

export function effects(scene, camera, touch) {
  const slash = createSwordTrail({ THREE: T, scene, camera, level: touch ? 'phone' : 'full', colors: { steel: { color: '#a9b8cc', inner: 0.42 }, skill: { color: '#ffb469', inner: 0.3 } } });

  // One pool of splinters for every blow on the floor.
  const count = touch ? 260 : 560, random = randomSource(131);
  const pieces = Array.from({ length: count }, () => ({ p: new T.Vector3(), v: new T.Vector3(), age: 1, life: 1, size: 0, fall: 6, spin: random() * 6, floor: 0, tone: new T.Color() }));
  const bits = new T.InstancedMesh(new T.OctahedronGeometry(1), new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false, fog: false }), count);
  bits.instanceMatrix.setUsage(T.DynamicDrawUsage); bits.frustumCulled = false; bits.setColorAt(0, new T.Color(1, 1, 1)); scene.add(bits);
  let head = 0, busy = 0;
  const m = new T.Object3D(), c = new T.Color(), a = new T.Color(), b = new T.Color();
  function emit(point, kind, n, { spread, rise, fall, life, size, jitter = 0.05 }, floor = point.y - 1.6) {
    a.set(tones[kind][0]); b.set(tones[kind][1]);
    for (let i = 0; i < n; i++) {
      const q = pieces[head = (head + 1) % count];
      q.p.set(point.x + (random() - 0.5) * jitter, point.y + (random() - 0.5) * jitter * 1.4, point.z + (random() - 0.5) * jitter);
      q.v.set((random() - 0.5) * spread, random() * rise, (random() - 0.5) * spread); q.tone.copy(a).lerp(b, random());
      Object.assign(q, { age: 0, life: life * (0.6 + random() * 0.7), size: size * (0.5 + random()), fall, floor });
    }
    busy = 3;
  }

  // The path of a committed lunge, faint as disturbed ash.
  const lanes = {}, laneMap = canvasMap(128, g => {
    const side = g.createLinearGradient(0, 0, 128, 0);
    for (const [stop, k] of [[0, 0], [0.12, 0.75], [0.3, 0.2], [0.7, 0.2], [0.88, 0.75], [1, 0]]) side.addColorStop(stop, 'rgba(255,92,38,' + k + ')');
    g.fillStyle = side; g.fillRect(0, 0, 128, 128); g.globalCompositeOperation = 'destination-in';
    const far = g.createLinearGradient(0, 0, 0, 128); for (const [stop, k] of [[0, '#fff0'], [0.35, '#fff'], [1, '#fff5']]) far.addColorStop(stop, k);
    g.fillStyle = far; g.fillRect(0, 0, 128, 128);
  }), strip = new T.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  function lane(id) {
    if (lanes[id]) return lanes[id];
    const mesh = new T.Mesh(strip, new T.MeshBasicMaterial({ map: laneMap, transparent: true, depthWrite: false, toneMapped: false }));
    mesh.rotation.order = 'YXZ'; mesh.rotation.x = -Math.PI / 2; mesh.visible = false; scene.add(mesh); return lanes[id] = mesh;
  }

  // Rings that a bell sends over the floor, and the small circles where plates will land.
  const halo = canvasMap(256, g => {
    const r = g.createRadialGradient(128, 128, 0, 128, 128, 128); for (const [stop, k] of [[0, 0], [0.7, 0.02], [0.9, 0.5], [0.955, 1], [0.99, 0.2], [1, 0]]) r.addColorStop(stop, 'rgba(255,214,150,' + k + ')');
    g.fillStyle = r; g.fillRect(0, 0, 256, 256);
  });
  const flat = new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), glow = { map: halo, transparent: true, depthWrite: false, toneMapped: false, blending: T.AdditiveBlending };
  const waves = {};
  function wave(id) { if (waves[id]) return waves[id]; const mesh = new T.Mesh(flat, new T.MeshBasicMaterial(glow)); mesh.visible = false; mesh.renderOrder = 3; scene.add(mesh); return waves[id] = mesh; }
  const marks = new T.InstancedMesh(flat, new T.MeshBasicMaterial(glow), 16), falling = new T.InstancedMesh(new T.BoxGeometry(0.16, 0.38, 0.025), new T.MeshStandardMaterial({ color: 0xe0cfa2, metalness: 0.7, roughness: 0.35 }), 16);
  for (const mesh of [marks, falling]) { mesh.count = 0; mesh.frustumCulled = false; scene.add(mesh); }

  // Small things left lying about. A glint you notice from the far end of a room.
  const star = canvasMap(64, g => {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); for (const [stop, k] of [[0, 1], [0.12, 0.6], [0.4, 0.12], [1, 0]]) r.addColorStop(stop, 'rgba(255,255,255,' + k + ')');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64); g.globalCompositeOperation = 'lighter';
    for (const [w, h] of [[64, 2], [2, 64]]) { const l = w > h ? g.createLinearGradient(0, 0, 64, 0) : g.createLinearGradient(0, 0, 0, 64); l.addColorStop(0, '#fff0'); l.addColorStop(0.5, '#fffc'); l.addColorStop(1, '#fff0'); g.fillStyle = l; g.fillRect((64 - w) / 2, (64 - h) / 2, w, h); }
  });
  const glintMax = 48, quad = new T.PlaneGeometry(1, 1), glintGeometry = new T.InstancedBufferGeometry(); glintGeometry.index = quad.index; for (const k of ['position', 'uv']) glintGeometry.setAttribute(k, quad.attributes[k]);
  const glintAt = new T.InstancedBufferAttribute(new Float32Array(glintMax * 4), 4), glintTone = new T.InstancedBufferAttribute(new Float32Array(glintMax * 3), 3); glintGeometry.setAttribute('at', glintAt); glintGeometry.setAttribute('tone', glintTone); glintGeometry.instanceCount = 0;
  const glintTime = { value: 0 }, glints = new T.Mesh(glintGeometry, new T.ShaderMaterial({
    uniforms: { uMap: { value: star }, uTime: glintTime }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `attribute vec4 at; attribute vec3 tone; uniform float uTime; varying vec2 vUv; varying vec3 vTone;
      void main(){ vUv = uv; float beat = 0.62 + 0.38 * sin(uTime * 2.1 + at.x * 3.1 + at.z * 1.7); vec4 c = viewMatrix * vec4(at.xyz + vec3(0., 0.05 * sin(uTime * 1.3 + at.x), 0.), 1.);
        float far = -c.z; vTone = tone * beat * smoothstep(46., 26., far) * smoothstep(0.5, 1.6, far); c.xy += position.xy * at.w * (0.7 + 0.3 * beat) * (1. + far * 0.03); c.z += 0.12; gl_Position = projectionMatrix * c; }`,
    fragmentShader: 'uniform sampler2D uMap; varying vec2 vUv; varying vec3 vTone; void main(){ gl_FragColor = vec4(vTone * texture2D(uMap, vUv).a * 2.6, 1.); }',
  })); glints.frustumCulled = false; glints.renderOrder = 4; scene.add(glints);

  let cutting = null;
  return {
    trail(blade, look) { if (look) slash.sample(blade.start, blade.end, look, { hand: 0 }); else if (cutting) slash.end(0); cutting = look; },
    mark(point, along, heavy) { slash.mark(point, along, !!heavy, heavy ? 'skill' : 'steel'); },
    spark(point, kind = 'steel', n = 16) { emit(point, tones[kind] ? kind : 'steel', n, flight[kind] ?? struck); },
    shatter(point, kind = 'shard', n = 80, wide = 1) {
      const heavy = kind === 'stone' || kind === 'bone' || kind === 'glass', way = flight[kind] ?? flight.shard;
      if (heavy) { emit(point, kind, n, { ...way, spread: way.spread * wide, rise: way.rise * wide, jitter: 0.9 * wide }); emit(point, 'dust', Math.round(n * 0.4), { ...flight.dust, spread: 1.6 * wide, jitter: 1.2 * wide }); return; }
      emit(point, 'shard', n, { ...flight.shard, spread: 2.6 * wide, rise: 2.8 * wide, jitter: 0.9 * wide });
      if (kind !== 'shard') emit(point, kind, Math.round(n * 0.5), { spread: 1.6 * wide, rise: 1.4 * wide, fall: 0.5, life: 1.6, size: 0.025, jitter: 1.1 * wide });
    },
    // Ash sifting off something overhead. The warning you get if you happen to look.
    sift(point, n = 2) { emit(point, 'dust', n, { spread: 0.14, rise: 0.02, fall: 2.4, life: 1.7, size: 0.016, jitter: 0.34 }, point.y - 9); },
    aim(pos, yaw, length, windup, id = 'one', width = 1.5) {
      const mesh = lane(id); mesh.visible = windup > 0; if (!windup) return;
      mesh.position.set(pos.x, pos.y + 0.06, pos.z); mesh.rotation.y = yaw; mesh.scale.set(width, length, 1); mesh.material.opacity = 0.2 + 0.6 * windup;
    },
    ring(r, id = 'toll') {
      const mesh = wave(id); mesh.visible = !!r; if (!r) return;
      mesh.position.set(r.x, (r.y ?? 0) + 0.05, r.z); mesh.scale.setScalar(r.r / 0.955); mesh.material.color.set(r.tone ?? 0xffffff); mesh.material.opacity = (r.power ?? 0.95) * (1 - (r.r / r.end) ** 3);
    },
    omens(list) {
      marks.count = falling.count = Math.min(16, list.length);
      for (let i = 0; i < marks.count; i++) {
        const o = list[i], y = o.y ?? 0, f = Math.min(1, o.age / 0.95);
        m.position.set(o.x, y + 0.05, o.z); m.rotation.set(0, 0, 0); m.scale.setScalar(o.down ? (o.keep ? 0.6 + Math.sin(o.age * 6) * 0.05 : 0) : o.r * (0.4 + 0.6 * f)); m.updateMatrix(); marks.setMatrixAt(i, m.matrix);
        m.position.y = o.down ? y + 0.03 : y + 0.2 + (1 - f * f) * 9; m.rotation.set(o.down ? Math.PI / 2 : f * 9, i * 1.3, f * 5 * (o.down ? 0 : 1)); m.scale.setScalar(1); m.updateMatrix(); falling.setMatrixAt(i, m.matrix);
      }
      marks.instanceMatrix.needsUpdate = falling.instanceMatrix.needsUpdate = true;
    },
    // Each { x, y, z, size, tone }. The whole list, every time it changes.
    glints(list) {
      const n = glintGeometry.instanceCount = Math.min(glintMax, list.length);
      for (let i = 0; i < n; i++) { const g = list[i]; glintAt.setXYZW(i, g.x, g.y, g.z, g.size ?? 0.5); c.set(g.tone ?? 0xffd9a0); glintTone.setXYZ(i, c.r, c.g, c.b); }
      glintAt.needsUpdate = glintTone.needsUpdate = true;
    },
    update(dt) {
      slash.update(dt); glintTime.value += dt; bits.visible = busy > 0; if (busy <= 0) return; busy -= dt;
      pieces.forEach((q, i) => {
        q.age += dt; const f = q.age / q.life;
        if (f >= 1) { m.scale.setScalar(0); m.updateMatrix(); bits.setMatrixAt(i, m.matrix); return; }
        q.v.y -= q.fall * dt; q.p.addScaledVector(q.v, dt); if (q.p.y < q.floor + 0.02) { q.p.y = q.floor + 0.02; q.v.multiplyScalar(0.4); }
        m.position.copy(q.p); m.rotation.set(q.spin + q.age * 6, q.spin * 2.1, q.spin - q.age * 3); m.scale.set(q.size, q.size * 2.8, q.size).multiplyScalar(1 - f * f); m.updateMatrix();
        bits.setMatrixAt(i, m.matrix); bits.setColorAt(i, c.copy(q.tone).multiplyScalar(1 - f));
      });
      bits.instanceMatrix.needsUpdate = bits.instanceColor.needsUpdate = true;
    },
    clear() { slash.clear(); busy = 0; bits.visible = false; for (const mesh of [...Object.values(lanes), ...Object.values(waves)]) mesh.visible = false; marks.count = falling.count = 0; },
    dispose() { slash.dispose(); },
  };
}
