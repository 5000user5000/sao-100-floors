// The rock of the Shear-Wind Canyon: its shape, its material and a piece of its land as a mesh. Used by the canyon itself and by the
// meadow at the Quiet Elm, from which one sees its mouth. Course and width: canyon-rules.js.
import * as THREE from 'three';
import { halfWidth, locate } from './canyon-rules.js';
import { landHeight } from './danac-horizon.js';

const clamp = THREE.MathUtils.clamp, ease = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const waves = (x, z) => 0.5 * Math.sin(x * 0.21 + z * 0.13) + 0.3 * Math.sin(x * 0.47 - z * 0.39 + 1) + 0.2 * Math.sin(x * 0.93 + z * 1.07 + 2);
/** Ground: the floor sinks from the mouth to the cleft; on both sides walls that rise in steps, and the hills behind them. */
export const floorY = (s) => -8.5 * ease(6, 190, s);
export function canyonHeight(x, z) {
  const at = locate(x, z), out = at.d - halfWidth(at.s), bed = floorY(at.s) + 0.22 * waves(x, z) * ease(0.4, 3, Math.abs(at.side));
  if (out <= 0) return bed;
  const high = (24 + 6 * Math.sin(at.s * 0.05 + (at.side > 0 ? 2 : 0)) + 5 * waves(x * 0.6, z * 0.6)) * ease(-90, -112, x), u = clamp(out / (9 + 2 * waves(z, x)), 0, 1) * 4, n = Math.floor(u), f = u - n, wall = high * (n + (n < 4 ? Math.pow(f, 0.2) * ease(0, 0.12, f) : 0)) / 4;
  const top = bed + wall, k = ease(14, 44, out); return top + (landHeight(x, z, () => 0) - top) * k;
}


// Layers of sand-coloured stone, with bands of obsidian that grow towards the cleft
export const rock = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, flatShading: true });
const dress = (plain) => (s) => { s.uniforms.plain = { value: plain };
    s.vertexShader = 'varying vec3 wp;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n wp = (modelMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = 'varying vec3 wp; float glass; uniform float plain;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float w = wp.y + .5 * sin(wp.x * .11 + wp.z * .07) + .18 * sin(wp.x * .5 - wp.z * .4), layer = .5 + .5 * sin(w * 2.6 + 1.3 * sin(w * .9)), steep = 1. - smoothstep(.55, .85, abs(normalize(cross(dFdx(wp), dFdy(wp))).y));
      float deep = smoothstep(-150., -290., wp.x); glass = steep * smoothstep(.72 - .5 * deep, .8 - .5 * deep, .5 + .5 * sin(w * 1.15 + .8)) * smoothstep(-120., -170., wp.x) * step(diffuseColor.g, diffuseColor.r) * plain;
      diffuseColor.rgb *= mix(1., .68 + .5 * layer, steep * smoothstep(-.03, .03, diffuseColor.r - diffuseColor.g)) * (.94 + .12 * fract(sin(floor(w * 5.)) * 43.7)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.022, .021, .034), glass);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, .2, glass);');
  };
export const loose = rock.clone(); // boulders, without the bands of obsidian
rock.onBeforeCompile = dress(1); loose.onBeforeCompile = dress(0); loose.customProgramCacheKey = () => 'loose'; rock.shadowSide = loose.shadowSide = THREE.DoubleSide;

/** The land of the area {x0, x1, z0, z1, step}; lift(x, z): the height of the ground it stands on; green: the colour of the grass there, which it takes on towards its edge; skirt: how far the edge is let down. */
export function canyonLand({ step, lift = () => 0, green = 0x56703f, skirt = 14, ...area }) {
  const nx = Math.round((area.x1 - area.x0) / step), nz = Math.round((area.z1 - area.z0) / step), p = [], c = [], index = [], sand = new THREE.Color(0x9c7f5c), red = new THREE.Color(0x8a5a40), dust = new THREE.Color(0xa08e70), grass = new THREE.Color(green), tint = new THREE.Color();
  for (let k = 0; k <= nz; k++) for (let i = 0; i <= nx; i++) {
    const x = area.x0 + i * step, z = area.z0 + k * step, at = locate(x, z), out = at.d - halfWidth(at.s), edge = Math.min(i, k, nx - i, nz - k);
    p.push(x, lift(x, z) + canyonHeight(x, z) - (edge < 1 ? skirt : 0), z); tint.copy(sand).lerp(red, 0.5 + 0.5 * waves(x * 0.3, z * 0.3)); if (out < 0) tint.lerp(dust, 0.75); tint.lerp(grass, Math.max(ease(9, 14, out), ease(-104, -92, x) * ease(2, 6, at.d)) * 0.85); tint.lerp(grass, ease(9, 2, edge)); c.push(tint.r, tint.g, tint.b);
    if (i < nx && k < nz) { const a = k * (nx + 1) + i; index.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(index); g.computeVertexNormals();
  const land = new THREE.Mesh(g, rock); land.castShadow = land.receiveShadow = true; return land;
}
