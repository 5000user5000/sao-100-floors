// Birds. There are none in the city; they are on the other side of the shutters, until somebody opens them · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { air } from './surface.js';
import { randomSource } from './materials.js';

export function createFlock(scene, count = 26) {
  // A body and two wings of two joints each: x runs out along the wing, z towards the tail.
  const p = [], quad = (a, b, c, d) => p.push(...a, ...b, ...c, ...a, ...c, ...d), tri = (a, b, c) => p.push(...a, ...b, ...c);
  for (const s of [-1, 1]) { quad([s * 0.05, 0, -0.12], [s * 0.05, 0, 0.12], [s * 0.42, 0, 0.1], [s * 0.4, 0, -0.14]); tri([s * 0.4, 0, -0.14], [s * 0.42, 0, 0.1], [s * 1, 0, 0.16]); }
  quad([-0.06, 0, -0.2], [0.06, 0, -0.2], [0.06, 0, 0.24], [-0.06, 0, 0.24]); tri([-0.06, 0, -0.2], [0, 0.01, -0.36], [0.06, 0, -0.2]); tri([-0.05, 0, 0.24], [0.05, 0, 0.24], [0, 0, 0.44]);
  const g = new T.InstancedBufferGeometry(), rnd = randomSource(414), who = new Float32Array(count * 4); g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  for (let i = 0; i < count; i++) who.set([rnd(), 0.35 + rnd() * 0.65, (rnd() - 0.4) * 1.4, (0.16 + rnd() * 0.1) * (rnd() < 0.8 ? 1 : -1)], i * 4);
  g.setAttribute('aWho', new T.InstancedBufferAttribute(who, 4)); g.instanceCount = count;
  const uniforms = { uTime: air.uTime, uSunWay: air.uSunWay, uAround: { value: new T.Vector3() }, uWide: { value: new T.Vector3(30, 8, 24) }, uSun: { value: new T.Color() }, uShade: { value: new T.Color() }, uHere: { value: 0 } };
  const mesh = new T.Mesh(g, new T.ShaderMaterial({ uniforms, side: T.DoubleSide, toneMapped: false,
    vertexShader: /* glsl */`
      attribute vec4 aWho; uniform float uTime, uHere; uniform vec3 uAround, uWide; varying vec3 vUp; varying float vTip;
      void main() {
        float s = aWho.x, turn = uTime * aWho.w + s * 6.2832, wide = aWho.y * (1.0 + 0.18 * sin(uTime * 0.11 + s * 31.0));
        vec3 at = uAround + vec3(cos(turn) * uWide.x * wide, (aWho.z + 0.35 * sin(uTime * 0.27 + s * 19.0)) * uWide.y, sin(turn) * uWide.z * wide) + vec3(sin(s * 51.0), 0.0, cos(s * 37.0)) * uWide * 0.3;
        vec3 way = normalize(vec3(-sin(turn) * uWide.x, 0.1 * uWide.y * cos(uTime * 0.27 + s * 19.0), cos(turn) * uWide.z) * sign(aWho.w)), out1 = normalize(cross(way, vec3(0.0, 1.0, 0.0))), up = cross(out1, way);
        float lean = 0.42 * sign(aWho.w); vec3 side = out1 * cos(lean) - up * sin(lean); up = up * cos(lean) + out1 * sin(lean);
        // They beat for a while, and then they only hold their wings out.
        float work = smoothstep(-0.15, 0.35, sin(uTime * 0.5 + s * 43.0)), beat = sin(uTime * 8.5 + s * 90.0) * work, along = abs(position.x), lift = along * (0.16 + 0.5 * beat) - along * along * (0.2 + 0.16 * beat);
        vec3 p = at + (side * position.x * (1.0 - 0.12 * abs(beat)) + up * (position.y + lift) - way * position.z) * 0.78 * uHere;
        vUp = normalize(up - side * sign(position.x) * (0.2 + 0.7 * beat) * step(0.06, along)); vTip = smoothstep(0.62, 0.95, along); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: 'uniform vec3 uSunWay, uSun, uShade; varying vec3 vUp; varying float vTip; void main() { vec3 n = normalize(vUp) * (gl_FrontFacing ? 1.0 : -1.0); float lit = abs(dot(n, uSunWay)) * 0.7 + 0.3; gl_FragColor = vec4((uShade * 0.8 + uSun * lit * 0.55) * mix(vec3(0.92), vec3(0.16), vTip), 1.0); }' }));
  mesh.frustumCulled = false; mesh.visible = false; scene.add(mesh);
  return {
    // Where they are, how widely they range, and how much of a flock it is, 0 to 1.
    fly(at, wide, here, light) { mesh.visible = here > 0.01; if (!mesh.visible) return; uniforms.uAround.value.fromArray(at); uniforms.uWide.value.fromArray(wide); uniforms.uHere.value = Math.min(1, here * 1.4); g.instanceCount = Math.ceil(count * here); uniforms.uSun.value.copy(light.key).multiplyScalar(light.power * 0.16); uniforms.uShade.value.copy(light.sky); },
    mesh,
  };
}
