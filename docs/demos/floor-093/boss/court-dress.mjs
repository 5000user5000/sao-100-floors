// 眠櫻庭的舊材質加上細節：樹幹與根有樹皮、樁與鐵鍊有鋼板接縫、朝上的面積霜、側緣映著極光，外圈的石板積著霜瓣。
// 正式 Demo 的檔案不能改，所以建好之後在這裡加。圖沒有載到就維持原樣。中央 14 公尺不加東西，招式才看得清楚。
import { materials } from '../core/build.mjs';
import { tile } from '../core/tile.mjs';
import { GL } from '../core/look.mjs';

// 上緣的霜、側緣的極光。rim、frost：各多亮
const edge = (rim, frost) =>
  `float rim = pow(1. - abs(dot(wn, normalize(cameraPosition - vW))), 2.6), up = smoothstep(.4, .95, wn.y), fr = n2(vW.xz * 2.3 + vW.y * 1.7) * .6 + n2(vW.xz * 7. + vW.y * 5.) * .4;
  diffuseColor.rgb = mix(diffuseColor.rgb, ${GL.frost} * .6, smoothstep(.3, .62, fr) * up * ${frost.toFixed(2)}); totalEmissiveRadiance += mix(${GL.rimA}, ${GL.rimB}, .5 + .5 * wn.x) * (rim * ${rim.toFixed(2)} + up * .05);`;
const START = 'vec3 wn = inverseTransformDirection(normal, viewMatrix);';
// 手機的石板不查環境反射：地板蓋掉半個畫面，光這一項就佔了地板八成的時間（一格的 9%）。
// 反射很糊，看起來只是一層均勻的底光，所以用常數補回來。四個角度用最小平方算出來的，和原本平均差不到 1／255（2026-12-25）
const FLAT = 'totalEmissiveRadiance += diffuseColor.rgb * vec3(.0934, .1278, .1646) + vec3(.00243, .00448, .00574);';

// low：手機。細紋在小螢幕上看不出來，只留霜與邊光；庭院是最吃緊的一張地圖
export function dressCourt({ scene, env, low = false }) {
  const bark = tile('bark'),
    plate = tile('plate'),
    frost = tile('frost');
  if (!bark || !plate || !frost) return;
  const { emit } = materials({ env }),
    // 樹皮：原本的裂紋與透出來的極光照舊，再疊一層近看的紋理
    grown = (size, light, rim) =>
      low
        ? `{ ${START} ${edge(rim, 0.75)} }`
        : `{ ${START} vec3 sk = skin(vW / ${size.toFixed(1)}, wn); diffuseColor.rgb *= .35 + dot(sk, vec3(${light.toFixed(1)})); normal = dent(normal, dot(sk, vec3(.5)), .3); ${edge(rim, 0.75)} }`,
    done = new Set();
  // 鐵鍊有八百多環、又細又遠，貼圖看不出來：和樁分開，只留霜與邊光
  const chains = scene.getObjectByName('chains');
  if (chains) {
    chains.material = chains.material.clone();
    emit(chains.material, `{ ${START} ${edge(0.4, 0.8)} }`, 'court-chain');
    done.add(chains.material);
  }
  for (const o of scene.children) {
    const m = o.isMesh && o.material;
    if (!m?.isMeshStandardMaterial || done.has(m)) continue;
    const color = '#' + m.color.getHexString(),
      floor = o.geometry.type === 'CircleGeometry' && o.geometry.parameters.radius > 30;
    if (o.name === 'sleeping-tree') emit(m, grown(4.5, 5, 0.34), 'court-tree', bark);
    else if (color === '#a59cab') emit(m, grown(2.6, 4.6, 0.42), 'court-root', bark);
    else if (color === '#cfc4d8') low || emit(m, grown(5, 3.6, 0.1), 'court-wall', bark);
    else if (color === '#39424f')
      emit(
        m,
        low
          ? `{ ${START} ${edge(0.4, 0.8)} }`
          : `{ ${START} vec3 sk = skin(vW / 3., wn); diffuseColor.rgb = sk * .7; normal = dent(normal, dot(sk, vec3(.4)), .14); ${edge(0.4, 0.8)} }`,
        'court-steel',
        plate,
      );
    else if (floor) {
      if (low) m.envMap = null;
      emit(
        m,
        `{ float r = length(vW.xz); vec2 at = vW.xz / 5., ax = dFdx(at), ay = dFdy(at); if (r > 14.) { float lay = smoothstep(14., 35., r) * smoothstep(.3, .62, n2(vW.xz * .23) * .6 + n2(vW.xz * 1.1 + 5.) * .4); diffuseColor.rgb = mix(diffuseColor.rgb, textureGrad(uSkin, at, ax, ay).rgb * .75, lay * .8); } ${low ? FLAT : ''} }`,
        'court-floor',
        frost,
      );
    } else continue;
    m.needsUpdate = true;
    done.add(m);
  }
}
