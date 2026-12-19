// Floor 068 · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { canvasMap, randomSource } from './materials.js';

export function bladeEffects(scene) {
  // The chevrons show the locked bite path, including the reach of the jaw.
  const warning = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({
    map: canvasMap(256, g => {
      const gradient = g.createLinearGradient(0, 0, 256, 0);
      for (const [stop, opacity] of [[0,0],[0.09,0.63],[0.5,0.23],[0.91,0.63],[1,0]]) {
        gradient.addColorStop(stop, 'rgba(255,64,28,' + opacity + ')');
      }
      g.fillStyle = gradient;
      g.fillRect(0, 0, 256, 256);
      g.strokeStyle = '#ffc57c';
      g.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        g.beginPath();
        g.moveTo(36, 32 + 85*i);
        g.lineTo(128, 4 + 85*i);
        g.lineTo(220, 32 + 85*i);
        g.stroke();
      }
    }), transparent: true, depthWrite: false, toneMapped: false,
  }));
  warning.rotation.x = -Math.PI / 2;
  const lane = new T.Group();
  lane.add(warning);
  scene.add(lane);
  function aim(pos, angle, length, windup) {
    lane.visible = windup > 0;
    lane.position.copy(pos);
    lane.rotation.y = angle;
    warning.position.set(0, 0.065, -length / 2);
    warning.scale.set(1.57, length, 1);
    warning.material.opacity = 0.6 + 0.4 * windup;
  }

  const trail = new T.BufferGeometry();
  const count = 9;
  const vertices = new T.BufferAttribute(new Float32Array(count * 6), 3);
  const colors = [], index = [];
  for (let i = 0; i < count; i++) {
    const strength = (1 - i / (count - 1)) ** 2;
    colors.push(0, 0.03 * strength, 0.09 * strength, 0.6 * strength, 1.16 * strength, 1.48 * strength);
    const j = i * 2;
    if (i > 0) index.push(j - 2, j - 1, j, j, j - 1, j + 1);
  }
  trail.setAttribute('position', vertices);
  trail.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  trail.setIndex(index);
  const ribbon = new T.Mesh(trail, new T.MeshBasicMaterial({
    vertexColors: true, transparent: true, blending: T.AdditiveBlending,
    side: T.DoubleSide, depthWrite: false, toneMapped: false,
  }));
  ribbon.frustumCulled = false;
  scene.add(ribbon);
  function sweep(blade, active) {
    if (active) {
      vertices.array.copyWithin(6, 0, vertices.array.length - 6);
      for (let i = 0; i < (ribbon.visible ? 1 : count); i++) {
        blade.start.toArray(vertices.array, i * 6);
        blade.end.toArray(vertices.array, i * 6 + 3);
      }
      vertices.needsUpdate = true;
    }
    ribbon.visible = active;
  }

  const random = randomSource(131);
  const particles = new T.InstancedMesh(new T.OctahedronGeometry(1), new T.MeshBasicMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false,
  }), 124);
  const speeds = Array.from({ length: particles.count }, () =>
    new T.Vector3((random() - 0.5) * 4.8, 0.4 + random() * 3, (random() - 0.5) * 4.8));
  const origin = new T.Vector3(), piece = new T.Object3D();
  particles.instanceMatrix.setUsage(T.DynamicDrawUsage);
  particles.matrixAutoUpdate = false;
  scene.add(particles);
  let age, shatter;
  function burst(point, final) {
    shatter = final;
    age = 0;
    origin.copy(point);
    particles.position.copy(point);
    particles.updateMatrix();
    particles.material.color.set(final ? 0x9bdcff : 0xffb45a);
    particles.count = final ? speeds.length : 33;
    particles.visible = true;
  }
  function animate(dt) {
    if (!particles.visible) return;
    age += dt;
    const life = age / (shatter ? 1.22 : 0.34);
    if (life >= 1) { particles.visible = false; return; }
    particles.material.opacity = 1 - life * life;
    for (let i = 0; i < particles.count; i++) {
      piece.position.copy(speeds[i]).multiplyScalar(age);
      piece.position.y -= age * age * (shatter ? 0.85 : 6);
      piece.position.y = Math.max(-3.96 - origin.y, piece.position.y);
      piece.rotation.set(i + age * 6, i * 2.1, i - age * 3);
      piece.scale.setScalar((1 - life) * (shatter ? 0.091 : 0.026));
      piece.scale.y *= 2.6;
      piece.updateMatrix();
      particles.setMatrixAt(i, piece.matrix);
    }
    particles.instanceMatrix.needsUpdate = true;
    particles.computeBoundingSphere();
  }
  function clear() {
    particles.visible = ribbon.visible = lane.visible = false;
  }
  clear();
  return { aim, sweep, burst, animate, clear };
}
