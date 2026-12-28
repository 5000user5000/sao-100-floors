// Floor 069 · MIT · AI-assisted · @luckystar7810
// 狼窩山洞：den_build.py 的模型。模型座標：原點在洞口中央的地面，u 往右、v 往洞外（洞裡是負的）。
import * as THREE from 'three';
import { glb } from './f069_files.js';
import { SUN, HAZE, common } from './ice_burst.js';
import { litByMap } from './hearth_lit.js';
const D = './models/f069_arch_wolfden';
/** 地形要壓到洞內地板以下的範圍，和岩體外緣（地形可以從這裡往外升高）。都是 [u, v]。 */
export const FLAT = [[-7, 14], [-6, 2], [-5, -8], [-9, -12], [-15, -17], [-15.5, -27], [-9, -33], [3, -33.5], [11, -30.5], [19, -29], [19, -21], [13, -17], [7, -11], [6, -2], [7, 14]];
export const OUTLINE = [[-12, 8], [-13, 5], [-18, -3], [-22, -11], [-23.5, -19], [-22.5, -28], [-17, -37], [-8, -42], [2, -43], [11, -41], [19, -35], [23, -26], [23.5, -17], [21, -9], [16, -1], [13, 9]];
const inPoly = (P, u, v) => { let k = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > v) !== (P[j][1] > v) && u < (P[j][0] - P[i][0]) * (v - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) k = !k; return k; };

/** x、z、y 是洞口中央的地面，yaw 是洞口朝向（group.rotation.y）。env 可以傳入戶外的環境貼圖。 */
export async function addDen(renderer, scene, { x = 0, z = 0, y = 0, yaw = 0, env } = {}) {
  const [model, col] = await Promise.all(['.glb', '_col.glb'].map(e => glb(D + e).then(g => g.scene)));
  const group = new THREE.Group(); group.position.set(x, y, z); group.rotation.y = yaw; group.add(model); scene.add(group); group.updateMatrixWorld(true);
  const flat = c => { const s = new THREE.Scene(); s.background = new THREE.Color(...c); return new THREE.PMREMGenerator(renderer).fromScene(s).texture; }, day = env || flat([.27, .31, .36]);
  const inv = { value: group.matrixWorld.clone().invert() }, sun = { value: SUN };
  // 即時光和烘好的光在洞口混合：外面全用即時光，往洞裡 6 公尺內漸漸換成燈光圖。岩石另外加大範圍的深淺和朝上面的薄雪
  const hook = (inside, rock) => ({ key: `den:${+inside}${+rock}`, edit(s) { s.uniforms.uInv = inv; s.uniforms.sun = sun; s.uniforms.hz = HAZE;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vDen; uniform mat4 uInv;').replace('#include <project_vertex>', '#include <project_vertex>\nvDen = (uInv * modelMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${common}\nvarying vec3 vDen;
      float dh(vec3 p){ p = fract(p*.3183+.1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      float dn(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(dh(i),dh(i+vec3(1,0,0)),f.x),mix(dh(i+vec3(0,1,0)),dh(i+vec3(1,1,0)),f.x),f.y),mix(mix(dh(i+vec3(0,0,1)),dh(i+vec3(1,0,1)),f.x),mix(dh(i+vec3(0,1,1)),dh(i+vec3(1,1,1)),f.x),f.y),f.z); }
      float dayPart(){ float a = smoothstep(-6., .5, vDen.z); ${inside ? 'return a;' : 'float w = (1.-smoothstep(3.8,5.4,abs(vDen.x)))*(1.-smoothstep(5.2,6.8,vDen.y)); return mix(1., a, w);'} }`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${rock ? `{ float m = dn(vDen*vec3(.16,.3,.16))*.65 + dn(vDen*vec3(.5,1.1,.5))*.35; diffuseColor.rgb *= .62 + .76*m;
        float up = inverseTransformDirection(normalize(vNormal), viewMatrix).y, g = dn(vDen*2.3)*.6 + dn(vDen*7.)*.4; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62,.70,.79), dayPart()*smoothstep(.62,.80, up + .45*(g-.5))*.85); }` : ''}`)
      .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\nfloat dp = dayPart(); reflectedLight.directDiffuse *= dp; reflectedLight.directSpecular *= dp; irradiance *= dp;')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\ntotalEmissiveRadiance *= 1. - dp;')
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb = haze(gl_FragColor.rgb, length(vViewPosition), normalize((vec4(-vViewPosition, 0.)*viewMatrix).xyz));'); } });
  const nameOf = o => { while (o && !/^den_/.test(o.name)) o = o.parent; return o?.name || ''; }, parts = {}, made = new Map(); let draws = 0, tris = 0;
  model.traverse(o => { if (!o.isMesh) return; const part = nameOf(o).replace(/^den_(out|in|props|cloth).*/, '$1'), key = part + o.material.name; (parts[part] ||= []).push(o); draws++; tris += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3;
    let m = made.get(key); if (!m) { m = o.material.clone(); if (m.userData.lightFrom) m.userData.lightFrom = new THREE.Vector3(...o.material.userData.lightFrom).applyMatrix4(group.matrixWorld).toArray(); m.envMap = day; m.envMapIntensity = part === 'out' ? .9 : .5; if (/straw|fur|scratch/.test(m.name)) m.side = THREE.DoubleSide; litByMap(m, hook(part !== 'out', /den_rock/.test(m.name))); for (const k of ['map', 'normalMap']) if (m[k]) m[k].anisotropy = 8; made.set(key, m); }
    o.material = m; o.castShadow = o.receiveShadow = part === 'out'; });
  // 遠處看不到洞裡，用一片暗色擋住洞口
  const plug = new THREE.Mesh(new THREE.PlaneGeometry(11, 9), new THREE.MeshBasicMaterial({ color: 0x0b0e13 })); plug.position.set(.3, 3.4, -2.6); plug.visible = false; group.add(plug);
  // 裂縫飄下來的細雪
  const N = 90, P = new Float32Array(N * 3), seed = Array.from({ length: N }, (_, i) => [Math.sin(i * 91.7) * .5 + .5, Math.sin(i * 47.3 + 1) * .5 + .5, Math.sin(i * 13.1 + 2) * .5 + .5]), pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(P, 3)); const flakes = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xcfdbe6, size: .035, transparent: true, opacity: .75, depthWrite: false })); flakes.frustumCulled = false; group.add(flakes);
  col.position.copy(group.position); col.rotation.copy(group.rotation); col.updateMatrixWorld(true); const shells = [], bm = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); col.traverse(o => { if (o.isMesh) { o.material = bm; shells.push(o); } });
  const c = Math.cos(yaw), s = Math.sin(yaw), at = (u, v) => [x + u * c + v * s, z - u * s + v * c], local = (X, Z) => [(X - x) * c - (Z - z) * s, (X - x) * s + (Z - z) * c]; let clothOn = true;
  return { group, shells, at, draws, tris, local, footprint: FLAT.map(p => at(...p)), outline: OUTLINE.map(p => at(...p)),
    /** 站在洞裡（包含洞口的通道）嗎？ */ inside: (X, Z) => { const [u, v] = local(X, Z); return v < 0 && inPoly(FLAT, u, v); },
    /** 顯示或收走擦槍布。 */ cloth(show = true) { clothOn = show; for (const o of parts.cloth || []) o.visible = show; },
    update(t, eye) { const [u, v] = local(eye.x, eye.z), d = Math.hypot(u, v + 18), far = d > 300 || v < -46; for (const o of parts.in) o.visible = !far; plug.visible = far; const near = d < 75; for (const o of parts.props) o.visible = near; for (const o of parts.cloth || []) o.visible = near && clothOn; flakes.visible = d < 40;
      if (flakes.visible) { for (let i = 0; i < N; i++) { const [a, b, q] = seed[i], f = (q + t * (.045 + .02 * a)) % 1; P[i * 3] = -5 + (a - .5) * 4.6 + .25 * Math.sin(t * .7 + i); P[i * 3 + 1] = 8.6 * (1 - f) + .3; P[i * 3 + 2] = -23.6 - (a - .5) * 1.9 + (b - .5) * 1.2 + .2 * Math.cos(t * .6 + i * 2); } pg.attributes.position.needsUpdate = true; } } };
}
