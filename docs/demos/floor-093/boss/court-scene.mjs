// 眠櫻庭的場景：沿用正式 Demo。改四件事：第四階段開始後，收走的極光要還給天空；南緣的庭門換成和櫻並木道同一道（scene/court-gate.mjs）；
// 巨櫻的花是結了霜的藍白，和庭門外一致；
// 樹皮、鋼板、石板的細節（court-dress.mjs）
import * as THREE from 'three';
import { buildCourtyard as build } from '../scene/court-scene.mjs';
import { buildGate, FROST } from '../scene/court-gate.mjs';
import { bloomMaterial, shadeBlooms } from '../core/build.mjs';
import { dressCourt } from './court-dress.mjs';
import { quality } from '../core/env.mjs';
import { fuse } from '../core/fuse.mjs';
import { createSlices } from '../core/slice.mjs';
import { smooth } from '../core/math.mjs';
export * from '../scene/court-scene.mjs';

const SOUTH = 36.9; // 正式 Demo 的庭門在這裡：離中央幾公尺
export function buildCourtyard(o) {
  const c = build(o),
    up = c.update;
  // 舊的那道沒有名字，只能看位置認：又薄又扁、正好在南緣
  const old = o.scene.children.find(m => {
    if (!m.isMesh || m.isInstancedMesh) return false;
    m.geometry.computeBoundingBox();
    const { min, max } = m.geometry.boundingBox;
    return max.z - min.z < 3 && Math.abs((max.z + min.z) / 2 - SOUTH) < 0.6 && max.y < 10;
  });
  if (old) {
    o.scene.remove(old);
    old.geometry.dispose();
  }
  let seed = 9344;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // 巨櫻的花：位置、數量與花落時怎麼變少都照舊，只換材質。越高越迎著極光，淡而白；低處背光，深而藍
  const crown = o.scene.children.find(m => m.isInstancedMesh && m.material.alphaTest === 0.5);
  if (crown) {
    const pink = crown.material,
      list = Array.from({ length: crown.count }, (_, i) => {
        const m = new THREE.Matrix4();
        crown.getMatrixAt(i, m);
        return m;
      });
    crown.material = bloomMaterial(rnd, FROST);
    // 庭院的環境光偏紫，照舊的亮度會變成灰的：花自己多發一點藍光，低處再深一些
    crown.material.emissiveIntensity = 1.05;
    crown.material.emissive.set('#8fb8ff');
    crown.material.color.set('#bcd2ff');
    shadeBlooms(crown, list, m => (m.elements[13] - 9) / 17, FROST);
    pink.map.dispose();
    pink.dispose();
  }
  dressCourt({ scene: o.scene, env: o.env, low: quality.low });
  // 手機：八百多個鍊環各少一半的面，離鏡頭二十公尺以上看不出來
  const links = quality.low && o.scene.getObjectByName('chains');
  if (links) {
    links.geometry.dispose();
    links.geometry = new THREE.TorusGeometry(0.2, 0.064, 3, 6).scale(1, 2, 1);
  }
  // 地上的主根分三塊、鋼樁十二根，各自只有一種材質，也都不會動
  for (const color of ['a59cab', '39424f']) {
    const some = o.scene.children.find(m => m.isMesh && !m.isInstancedMesh && m.material.color?.getHexString() === color);
    if (some) fuse(o.scene, { only: some.material });
  }
  const uT = { value: 0 },
    gate = buildGate({
      z0: SOUTH, env: o.env, inside: true, low: quality.low,
      uT,
      uDim: { value: 1 },
      rnd,
      black: new THREE.MeshStandardMaterial({
        color: '#2b3040', roughness: 0.74, metalness: 0.5, envMap: o.env, envMapIntensity: 1, emissive: '#141a38',
        emissiveIntensity: 0.55,
      }),
    });
  o.scene.add(gate.root);
  // 庭院合成幾塊大的，露出一角就全畫：切成小格，開畫之前由 core/one-pass.mjs 挑看得到的
  o.scene.userData.slices = createSlices(o.scene, 11);
  c.update = (dt, s) => {
    up.call(c, dt, { ...s, gather: s.gather && !s.boss?.released });
    // 進來之後門關著（boss.md 第 3 節），打贏、天亮了才開
    uT.value = s.clock;
    gate.update(s.clock, null, smooth(c.dawn));
    gate.fade(c.dawn);
  };
  return c;
}
