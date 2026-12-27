// 把載好的圖做成可以重複鋪的貼圖。圖在 stone.mjs 載入。
import * as THREE from 'three';
import { stones } from './stone.mjs';

const maps = {};
// sharp：斜著看時多取幾點才清楚。地面需要，直立的牆與樹幹不必
export function tiled(image, sharp = 8) {
  const t = new THREE.Texture(image);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = sharp;
  t.needsUpdate = true;
  return t;
}
// 依世界座標貼的圖，各地圖共用一張；沒有載到是 null，材質會改用素色
export const tile = name => (stones()[name] ? (maps[name] ??= tiled(stones()[name], name === 'frost' ? 8 : 3)) : null);
