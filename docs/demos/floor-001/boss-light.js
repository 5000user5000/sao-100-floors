// Boss 房的省著畫：較輕的模型、只給陰影用的粗略外形、合併不動的石材、一次畫完的火花與碎片。
// 只有 boss.html 會用到，城鎮的模型與載入方式不變。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { loadSmartGlb } from './glb-rig-loader.js?v=17';

export const PHONE = matchMedia('(pointer:coarse)').matches;

// 每個輕量模型的索引最後這麼多個三角形是陰影用的外形，由 scripts/build_floor_001_boss_light.py 寫入。
const SHADE = {
  boss_illfang: 1000, minion_kobold_sentinel: 500, player_swordsman: 800, ally_rapier_fencer: 700,
  weapon_bone_axe: 300, weapon_nodachi: 250, weapon_rapier: 150, weapon_straight_sword: 150
};

// 畫面畫前段，陰影畫後段。兩段共用同一批頂點，所以骨架怎麼動，影子就怎麼動。
export function splitShade(root, shade = 0) {
  root.traverse(m => {
    if (!m.isMesh) return;
    const g = m.geometry;
    if (shade) g.userData.shade = 3 * shade;
    const tail = g.userData.shade;
    if (!tail) return;
    const body = g.index.count - tail;
    g.setDrawRange(0, body);
    m.onBeforeShadow = () => g.setDrawRange(body, tail);
    m.onAfterShadow = () => g.setDrawRange(0, body);
  });
}

// 沒有輕量檔時退回原本的檔案，自行替換模型的方式不變。
export async function loadLight(name, options) {
  const light = await loadSmartGlb(`${name}_${PHONE ? 'phone' : 'lite'}.glb`, options);
  if (!light) return loadSmartGlb(`${name}.glb`, options);
  splitShade(light.group, SHADE[name]);
  return light;
}

// 換掉的模型要還給顯示卡，不然每換一次武器就多一份貼圖。
export function release(root) {
  root.traverse(o => {
    if (!o.isMesh) return;
    o.geometry.dispose();
    o.skeleton?.dispose();
    for (const m of [o.material].flat()) {
      for (const t of Object.values(m)) if (t?.isTexture) t.dispose();
      m.dispose();
    }
  });
}

// 不動又不透明的網格，依材質、陰影設定與所在的四分之一合成一塊，看不到的那一側仍然不畫。
export function mergeStill(scene, except = []) {
  scene.updateMatrixWorld(true);
  const groups = new Map(), at = new THREE.Vector3();
  scene.traverse(m => {
    if (!m.isMesh || m.isInstancedMesh || m.material.transparent) return;
    for (let o = m; o; o = o.parent) if (except.includes(o)) return;
    m.getWorldPosition(at);
    const side = Math.hypot(at.x, at.z) > 10 ? Math.floor(2 + Math.atan2(at.z, at.x) / (Math.PI / 2)) % 4 : 'middle';
    const key = [m.material.uuid, m.castShadow, m.receiveShadow, side].join();
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(m);
  });
  const merged = new Set();
  const kept = new Set();
  for (const meshes of groups.values()) {
    if (meshes.length < 2) continue;
    const mergedGeo = mergeGeometries(meshes.map(m => m.geometry.applyMatrix4(m.matrixWorld)));
    const one = new THREE.Mesh(mergedGeo, meshes[0].material);
    one.castShadow = meshes[0].castShadow;
    one.receiveShadow = meshes[0].receiveShadow;
    scene.add(one);
    kept.add(mergedGeo);
    for (const m of meshes) {
      merged.add(m.geometry);
      m.removeFromParent();
    }
  }
  scene.traverse(m => { if (m.isMesh && m.geometry) kept.add(m.geometry); });
  for (const g of merged) if (!kept.has(g)) g.dispose();
}

// 同一種小東西一次畫完。每一件給 {x,y,z,color} 與 pose(物件)，alpha 是透明度。
export function createBits(scene, geometry, max, { fade = false } = {}) {
  const material = new THREE.MeshBasicMaterial({ transparent: fade });
  const alpha = new THREE.InstancedBufferAttribute(new Float32Array(max), 1);
  if (fade) {
    geometry.setAttribute('alpha', alpha);
    material.onBeforeCompile = s => {
      s.vertexShader = 'attribute float alpha; varying float vAlpha;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvAlpha = alpha;');
      s.fragmentShader = 'varying float vAlpha;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= vAlpha;');
    };
  }
  const mesh = new THREE.InstancedMesh(geometry, material, max), pen = new THREE.Object3D(), color = new THREE.Color();
  mesh.setColorAt(0, color);
  mesh.frustumCulled = false;
  mesh.userData.part = 'effects';
  mesh.count = 0;
  scene.add(mesh);
  return {
    mesh,
    draw(items, pose) {
      mesh.count = Math.min(max, items.length);
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) return;
      for (let i = 0; i < mesh.count; i++) {
        const one = items[i];
        pen.position.set(one.x, one.y, one.z);
        alpha.array[i] = pose(pen, one) ?? 1;
        pen.updateMatrix();
        mesh.setMatrixAt(i, pen.matrix);
        mesh.setColorAt(i, color.setHex(one.color));
      }
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = alpha.needsUpdate = true;
    }
  };
}
