// Braziers, light shafts and the small pool of lamps that follows the player · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { randomSource } from './materials.js';

const noise = `
  float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
  float grain(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }`;

// Every flame on the floor in one draw. `size` 0 keeps a brazier cold.
export function flames(scene, spots) {
  const quad = new T.PlaneGeometry(1, 1);
  quad.translate(0, 0.5, 0);
  const g = new T.InstancedBufferGeometry();
  g.index = quad.index;
  g.attributes.position = quad.attributes.position;
  g.attributes.uv = quad.attributes.uv;
  const at = new T.InstancedBufferAttribute(new Float32Array(spots.length * 4), 4);
  spots.forEach(({ x, y, z, size }, i) => at.setXYZW(i, x, y, z, size));
  g.setAttribute('at', at);
  g.instanceCount = spots.length;
  const uniforms = { uTime: { value: 0 } };
  const mesh = new T.Mesh(g, new T.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
    vertexShader: `attribute vec4 at; varying vec2 vUv; varying float vSeed;
      void main(){ vUv = uv; vSeed = at.x * 1.7 + at.z;
        vec4 centre = viewMatrix * vec4(at.xyz, 1.);
        vec3 up = (viewMatrix * vec4(0., 1., 0., 0.)).xyz;
        vec3 side = normalize(vec3(up.y, -up.x, 0.));
        gl_Position = projectionMatrix * vec4(centre.xyz + side * position.x * at.w * .92 + up * position.y * at.w * 1.5, 1.); }`,
    fragmentShader: `uniform float uTime; varying vec2 vUv; varying float vSeed; ${noise}
      void main(){ vec2 p = vUv; float t = uTime * 1.9 + vSeed * 7.;
        float n = grain(vec2(p.x * 5. + vSeed, p.y * 3.4 - t)) * .6 + grain(vec2(p.x * 11., p.y * 7. - t * 1.7)) * .4;
        p.x += (n - .5) * .34 * p.y;
        float w = .34 * pow(1. - p.y, .75) * smoothstep(-.02, .16, p.y) + .02;
        float body = 1. - smoothstep(w * .25, w, abs(p.x - .5));
        float f = body * smoothstep(1., .25, p.y + (n - .5) * .75);
        vec3 c = mix(vec3(.75, .09, .015), vec3(1., .42, .09), smoothstep(.12, .62, f));
        c = mix(c, vec3(1., .86, .5), smoothstep(.62, 1., f));
        gl_FragColor = vec4(c * f * 1.9, f); }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  scene.add(mesh);
  return {
    update(time) { uniforms.uTime.value = time; },
    size(i, value) { if (at.getW(i) !== value) { at.setW(i, value); at.needsUpdate = true; } },
  };
}

// Dusty beams. They are cut off softly where the eye is inside them.
export function shafts(scene, list) {
  const g = new T.CylinderGeometry(1, 1.35, 1, 28, 1, true);
  g.translate(0, -0.5, 0);
  const uniforms = { uTime: { value: 0 } };
  const meshes = list.map(({ from, to, r, color, power }) => {
    const strength = { value: power }, tint = { value: new T.Color(color) };
    const mesh = new T.Mesh(g, new T.ShaderMaterial({
      uniforms: { uTime: uniforms.uTime, uTint: tint, uPower: strength },
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
      vertexShader: `varying vec2 vUv; varying vec3 vN, vV; varying float vNear;
        void main(){ vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.); vV = normalize(-p.xyz); vNear = -p.z;
          vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * p; }`,
      fragmentShader: `uniform float uTime, uPower; uniform vec3 uTint; varying vec2 vUv; varying vec3 vN, vV; varying float vNear; ${noise}
        void main(){ float edge = pow(abs(dot(vN, vV)), 2.2);
          float motes = .6 + .55 * grain(vec2(vUv.x * 26., vUv.y * 5. + uTime * .05)) + .2 * grain(vec2(vUv.x * 60., vUv.y * 14. - uTime * .03));
          float a = edge * motes * smoothstep(0., .3, vUv.y) * smoothstep(1., .82, vUv.y) * smoothstep(1., 7., vNear) * uPower;
          gl_FragColor = vec4(uTint * a, a); }`,
    }));
    const a = new T.Vector3(...from), b = new T.Vector3(...to), d = b.clone().sub(a);
    mesh.position.copy(a);
    mesh.scale.set(r, d.length(), r);
    mesh.quaternion.setFromUnitVectors(new T.Vector3(0, -1, 0), d.normalize());
    mesh.renderOrder = 3;
    scene.add(mesh);
    return { mesh, strength, tint };
  });
  return { meshes, update(time) { uniforms.uTime.value = time; } };
}

// The floor lists as many lights as it likes. Only the nearest few exist, so shaders never recompile.
export function lightPool(scene, spots, size) {
  const pool = Array.from({ length: size }, () => {
    const light = new T.PointLight(0xffffff, 0, 10, 1.5);
    scene.add(light);
    return { light, spot: null, power: 0 };
  });
  const flicker = randomSource(77), phase = spots.map(() => flicker() * 9);
  function update(time, dt, player) {
    const wanted = spots.filter(s => (s.on?.() ?? true) && (s.power > 0))
      .map(s => ({ s, d: Math.hypot(s.x - player.x, (s.y - player.y) * 1.5, s.z - player.z) }))
      .filter(({ s, d }) => d < s.range + 22).sort((a, b) => a.d / a.s.range - b.d / b.s.range).slice(0, size).map(({ s }) => s);
    for (const p of pool) {
      const keep = p.spot && wanted.includes(p.spot);
      if (!keep && p.power < 0.03) {
        p.spot = wanted.find(s => !pool.some(q => q.spot === s)) ?? null;
        if (p.spot) {
          p.light.position.set(p.spot.x, p.spot.y, p.spot.z);
          p.light.color.set(p.spot.color);
          p.light.distance = p.spot.range;
          p.light.decay = p.spot.decay ?? 1.5;
        }
      }
      p.power = T.MathUtils.damp(p.power, keep || (p.spot && wanted.includes(p.spot)) ? 1 : 0, 5, dt);
      const i = spots.indexOf(p.spot);
      const breath = p.spot?.fire ? 0.9 + 0.07 * Math.sin(time * 9 + phase[i]) + 0.05 * Math.sin(time * 17.3 + phase[i]) : 1;
      p.light.intensity = p.spot ? p.spot.power * p.power * breath : 0;
    }
  }
  return { update, spots };
}

// Ash that hangs in a doorway and does not fall.
export function ashVeil(scene, [x, y, z], width, height) {
  const uniforms = { uTime: { value: 0 }, uShow: { value: 1 } };
  const mesh = new T.Mesh(new T.PlaneGeometry(width, height), new T.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: T.DoubleSide,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uTime, uShow; varying vec2 vUv; ${noise}
      void main(){ vec2 p = vUv * vec2(4., 5.); float t = uTime * .12;
        float n = grain(p + vec2(t, t * 1.6)) * .5 + grain(p * 2.3 - vec2(t * 1.4, -t * 2.)) * .3 + grain(p * 5.1 + vec2(0., t * 4.)) * .2;
        float edge = smoothstep(0., .12, vUv.x) * smoothstep(1., .88, vUv.x) * smoothstep(1., .72, vUv.y);
        float a = smoothstep(.22, .78, n + .22 * (1. - vUv.y)) * edge * uShow;
        gl_FragColor = vec4(mix(vec3(.035, .03, .036), vec3(.2, .185, .19), n), a * .93); }`,
  }));
  mesh.position.set(x, y + height / 2, z);
  mesh.renderOrder = 5;
  scene.add(mesh);
  return (on, time) => {
    uniforms.uTime.value = time;
    uniforms.uShow.value += ((on ? 1 : 0) - uniforms.uShow.value) * 0.03;
    mesh.visible = uniforms.uShow.value > 0.01;
  };
}
