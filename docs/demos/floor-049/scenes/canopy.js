// The dome's underside (floor 50's belly): the artificial star curtain that lights at full night. environment.yaml full_night: "人工星幕亮起，色溫冷但照度極低——
// 它照不亮任何東西，只讓輪廓浮出來"; the ceiling is SKY_CEIL_M above the valley floor (pillars.js). The pillars, night beam and the sky fade need no
// new code: pillars.js already runs the shafts to SKY_CEIL_M under its fog-capped material, and the beam trusses are valley3d's own.
import {SKY_CEIL_M} from './pillars.js';

export const STAR_COUNT = 1400;   // stage choice: the setting gives no count

/** Star positions (x,y,z flat array) scattered over the terrain rectangle at the ceiling height. Pure, so selftest can run it. */
export function starPositions(T, spec, rand, n = STAR_COUNT){
  const b = T.terrainBounds(spec), p = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) p.set([b.x0 + rand() * (b.x1 - b.x0), SKY_CEIL_M, b.z0 + rand() * (b.z1 - b.z0)], i * 3);
  return p;
}

/** How lit the curtain is for a day-cycle look L: 1 at full night (lum 0.012), 0 once dusk light (lum >= 0.1) is back. */
export const starLevel = L => Math.max(0, Math.min(1, (0.1 - L.lum) / 0.08));

export function buildCanopy(ctx, rand){
  const {THREE, group, terrain: T, spec} = ctx, g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(starPositions(T, spec, rand), 3));
  // One point per ceiling lamp. Vary the fittings without advancing the scene RNG:
  // most are pinholes, with occasional brighter four-spoke apertures. No light spills onto the road.
  const level = {value: 0};
  const mat = new THREE.ShaderMaterial({
    uniforms: {level}, transparent: true, depthWrite: false, fog: false,
    vertexShader: `
      varying float strength;
      void main(){
        vec4 eye = modelViewMatrix * vec4(position, 1.);
        gl_Position = projectionMatrix * eye;
        float seed = fract(dot(position.xz, vec2(0.317, 0.173)));
        strength = seed * seed * seed;
        float distanceScale = clamp(position.y / max(1., -eye.z), 0.55, 1.65);
        gl_PointSize = (4. + 7. * strength) * distanceScale;
      }`,
    fragmentShader: `
      uniform float level;
      varying float strength;
      void main(){
        vec2 p = abs(gl_PointCoord * 2. - 1.);
        float r2 = dot(p, p);
        float core = exp(-15. * r2);
        float halo = 0.16 * exp(-4. * r2);
        float spokes = 0.28 * smoothstep(0.55, 1., strength)
                     * exp(-18. * min(p.x, p.y)) * (1. - smoothstep(0., 1., r2));
        vec3 tint = mix(vec3(0.35, 0.54, 0.94), vec3(0.89, 0.94, 1.), core);
        float alpha = min(1., core + halo + spokes) * (0.5 + 0.5 * strength);
        gl_FragColor = vec4(tint, alpha * level);
        #include <colorspace_fragment>
      }`
  });
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false; pts.renderOrder = -1; group.add(pts);
  return {update(L){ level.value = 0.85 * starLevel(L); pts.visible = level.value > 0.01; }};
}
