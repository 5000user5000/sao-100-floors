// Floor 069 · MIT · AI-assisted · @luckystar7810
// 冰封的兵器：沉睡湖底和冰裂谷壁上共用。模型是四根冰柱那批 weapons_lod.glb，每把約 100 或 700 面。
import * as THREE from 'three';
import { glb } from './f069_files.js';
import { SUN, HAZE, common, out } from './ice_burst.js';
let file; const load = () => file ??= glb('./models/weapons_lod.glb');
/** list：[{ name:'axe_01_crescent', m:Matrix4 }]；deep：冰面高度，低於它的越深越藍（不在冰下就不給）。 */
export async function addArms(scene, list, { deep = null, lod = 1 } = {}) {
  const g = await load(), group = new THREE.Group(), by = {}; for (const a of list) (by[a.name] ??= []).push(a.m);
  const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { sun: { value: SUN }, hz: HAZE }, vertexShader: `attribute vec4 color; varying vec3 w, c; void main(){ vec4 q = instanceMatrix*vec4(position,1.); w = q.xyz; c = color.rgb; gl_Position = projectionMatrix*viewMatrix*q; }`,
    fragmentShader: common + `varying vec3 w, c; void main(){ vec3 d = w-cameraPosition; float n = length(d); vec3 V = -d/n, N = normalize(cross(dFdx(w),dFdy(w))); if (dot(N,V)<0.) N = -N; float L = max(dot(N,sun),0.); vec3 R = reflect(-V,N), k = c*(.30+.55*N.y*.5+.5*L) + skyc(R)*.22 + .25*pow(max(dot(R,sun),0.),18.);
      k = mix(k, vec3(.55,.64,.74), smoothstep(.55,.9,N.y)*${deep === null ? '.7' : '0.'}); ${deep === null ? '' : `float t = clamp((${deep.toFixed(2)}-w.y)/6.,0.,1.); k = mix((k+.05)*vec3(.85,1.05,1.15)*1.9, vec3(.030,.085,.115), t*.80);`} gl_FragColor = vec4(haze(k,n,-V),1.); ${out} }` });
  for (const [name, ms] of Object.entries(by)) { const geo = g.scene.getObjectByName(`${name}_${lod}`).geometry, im = new THREE.InstancedMesh(geo, mat, ms.length); ms.forEach((m, i) => im.setMatrixAt(i, m)); im.computeBoundingSphere(); group.add(im); }
  scene.add(group); return group;
}
export const KINDS = { blade: ['01_crescent', '02_uchigatana', '03_tachi', '04_nodachi', '05_chokuto', '06_willow', '07_zanbato', '08_sawback'], spear: ['01_diamond', '02_axespear', '03_jumonji', '04_hook', '05_glaive', '06_trident', '07_lance', '08_winged', '09_halberd'], sword: ['01_great', '02_slim', '03_arming', '06_black', '07_flame', '08_leaf', '10_relic'], axe: ['01_crescent', '02_double', '04_bearded', '05_pick', '06_executioner', '08_bardiche', '09_hammer'] };
export const seeded = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
