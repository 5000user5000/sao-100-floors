// Floor 069 · MIT · AI-assisted · @luckystar7810
// 白松林迷宮裡認路用的地標：石碑（刀痕越多離刀柱越近）、石像、冰晶，每一個都不一樣。位置在 f069_maze.js，石碑和石像由 maze_stones.py 產生。
import * as THREE from 'three';
import { glb } from './f069_files.js';
import { Soup, iceMat, stoneMat } from './f069_gate.js';
import { MAZE } from './f069_maze.js';
import { heightAt } from './f069_terrain.js';
const STATUES = ['keeper', 'bell', 'lantern', 'chain'];
export async function addMarks(scene) {
  const [slabs, art] = await Promise.all(['steles', 'statues'].map(n => glb(`./models/f069_prop_maze_${n}.glb`))), stone = stoneMat(.25), ice = iceMat(), all = [];
  for (const m of MAZE.marks) { const G = new THREE.Group(); G.position.set(m.x, heightAt(m.x, m.z) - .1, m.z); G.name = 'mark'; G.visible = false; scene.add(G);
    if (m.kind === 'stele') { const o = slabs.scene.getObjectByName('stele_' + (m.i + 1)), q = new THREE.Mesh((o.isMesh ? o : o.children[0]).geometry, stone); q.rotation.set(-.05, m.yaw, .04 * (m.i % 2 ? 1 : -1), 'YXZ'); G.add(q); }
    else if (m.kind === 'statue') { const o = art.scene.getObjectByName(STATUES[m.i % 4]), q = new THREE.Mesh((o.isMesh ? o : o.children[0]).geometry, stone); q.rotation.y = m.yaw; G.add(q); }
    else { const S = new Soup(), c = Math.cos(m.yaw), s = Math.sin(m.yaw), at = (x, z, lean, len, r) => S.crystal([x * c + z * s, -.6, -x * s + z * c], [lean * c, 1, -lean * s], len, r); if (m.i === 0) at(0, 0, .05, 9.5, .95); else if (m.i === 1) { at(-.75, 0, -.38, 7.5, .62); at(.75, 0, .38, 7.5, .62); } else if (m.i === 2) { at(-1.9, 0, .52, 6.6, .55); at(1.9, .2, -.52, 6.6, .55); } else for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283; S.crystal([Math.sin(a) * .7, -.5, Math.cos(a) * .7], [Math.sin(a) * .95, 1, Math.cos(a) * .95], 3.6, .34); }
      for (let k = 0; k < 8; k++) { const a = k * 2.4, r = 1.1 + (k % 3) * .35; S.crystal([Math.sin(a) * r, -.4, Math.cos(a) * r], [Math.sin(a) * .5, 1, Math.cos(a) * .5], .8 + (k * 7 % 5) * .22, .14 + (k % 3) * .03); } G.add(S.mesh(ice)); }
    all.push({ ...m, group: G }); }
  let here = null; return { list: all, get here() { return here; },
    /** 回傳剛走近的地標（只在靠近的那一刻），順便記到地圖上。 */
    update(cam, p) { for (const m of all) m.group.visible = Math.hypot(cam.x - m.x, cam.z - m.z) < 170; if (here && Math.hypot(p.x - here.x, p.z - here.z) > 20) here = null; const n = all.find(m => Math.hypot(p.x - m.x, p.z - m.z) < 12); if (n && n !== here) { here = n; MAZE.found.add(n.name); return n; } return null; } };
}
