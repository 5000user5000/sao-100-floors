// 轉移門廣場的圖紋：嵌在街石裡的銀。中央與外圈各一道花環，中間十二把劍，劍尖朝向轉移門（十二騎士）。
// 原本是三圈平的環加十二條直線，遠看像球場的白線。
import * as THREE from 'three';
import { merge } from '../core/build.mjs';
import { tile } from '../core/tile.mjs';
import { GL } from '../core/look.mjs';
const { PI } = Math;

const poly = pts => new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))));
// 葉子形的一瓣：根在原點，往 +y 長
const leaf = (long, half, seg = 4) => {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.quadraticCurveTo(half * 1.5, long * 0.42, 0, long);
  s.quadraticCurveTo(-half * 1.5, long * 0.42, 0, 0);
  return new THREE.ShapeGeometry(s, seg);
};
// 一把劍，沿著 +y：0 是劍尖，往外是護手、握柄、花形的柄頭。
// 劍身只用細線勾邊，裡面刻一排葉紋：整片填滿的話，轉移門的光照上去會是兩塊刺眼的白
function sword() {
  const l = [],
    HILT = 10.2,
    LINE = 0.075,
    edge = [
      [0, 0],
      [0.1, 1],
      [0.17, 2.4],
      [0.215, 4.6],
      [0.25, HILT - 0.1],
    ],
    inner = [[0, 0.95], ...edge.slice(2).map(([x, y]) => [x - LINE, y])];
  for (const s of [-1, 1])
    l.push(
      poly([...edge, ...inner.toReversed()].map(([x, y]) => [s * x, y])),
      // 護手：往劍尖的方向微微彎，末端收尖
      poly(
        [
          [0, HILT],
          [0.5, HILT + 0.02],
          [1.32, HILT - 0.34],
          [0.62, HILT + 0.3],
          [0, HILT + 0.36],
        ].map(([x, y]) => [s * x, y]),
      ),
    );
  for (let i = 0; i < 9; i++)
    l.push(
      leaf(0.62, 0.05, 3)
        .rotateZ(i % 2 ? 0.13 : -0.13)
        .translate(i % 2 ? 0.03 : -0.03, 2.5 + i * 0.8, 0),
    );
  // 握柄：一段一段纏起來
  for (let i = 0; i < 6; i++) {
    const y = HILT + 0.54 + i * 0.44;
    l.push(
      poly([
        [-0.11, y],
        [0.11, y + 0.1],
        [0.11, y + 0.4],
        [-0.11, y + 0.3],
      ]),
    );
  }
  for (let i = 0; i < 5; i++)
    l.push(
      leaf(0.46, 0.17)
        .rotateZ((i / 5) * PI * 2)
        .translate(0, HILT + 3.72, 0),
    );
  return merge(l.map(g => ({ g: g.index ? g.toNonIndexed() : g })));
}
const ring = (r, w, n) => ({ g: new THREE.RingGeometry(r - w / 2, r + w / 2, n) });

export function plazaInlay({ mats, env, x = 0, z = 320 }) {
  const l = [ring(9.25, 0.11, 72), ring(10.35, 0.11, 72), ring(28, 0.13, 120), ring(29.3, 0.13, 120)],
    blade = sword();
  for (let i = 0; i < 12; i++)
    l.push({
      g: blade
        .clone()
        .translate(0, 12.1, 0)
        .rotateZ((i / 12) * PI * 2),
    });
  // 兩道環中間的花葉：左右交替斜著，連起來像一條藤
  const vine = (r, n, long, half) => {
    for (let i = 0; i < n; i++)
      l.push({
        g: leaf(long, half, 3)
          .translate(0, -long / 2, 0)
          .rotateZ(PI / 2 + (i % 2 ? 0.5 : -0.5))
          .translate(0, r, 0)
          .rotateZ((i / n) * PI * 2),
      });
  };
  vine(9.8, 48, 0.95, 0.15);
  vine(28.65, 132, 1.15, 0.17);
  const rime = tile('rime'),
    m = mats.emit(
      mats.std('#8d9fb6', { metalness: 0.7, roughness: 0.55, envMap: env, envMapIntensity: 0.9 }),
      // 霜蓋過街石的地方也蓋過銀線，看起來才是嵌在裡面（算法同 core/build.mjs 的 ice）。光很淡，慢慢從外圈往門流
      `{ float lay = smoothstep(.4, .82, n2(vW.xz * .42) * .6 + n2(vW.xz * 1.7) * .4), ${rime ? 'fern = texture2D(uSkin, vW.xz / .82).r' : 'fern = .5'}, fr = smoothstep(.2, .86, lay + (fern - .5) * .62 * lay);
      diffuseColor.rgb = mix(diffuseColor.rgb * mix(.6, 1.05, n2(vW.xz * 2.3)), ${GL.frost} * .5, fr * .72); metalnessFactor *= 1. - fr * .9; roughnessFactor = mix(roughnessFactor, 1., fr);
      float r = length(vW.xz - vec2(${x.toFixed(1)}, ${z.toFixed(1)})), wave = pow(.5 + .5 * sin(r * .3 + uT * .5), 6.); totalEmissiveRadiance += mix(${GL.cool}, ${GL.deep}, .4) * (.05 + wave * .2) * (1. - fr * .7) * uDim; }`,
      'w-inlay' + (rime ? 'R' : ''),
      rime,
    ),
    o = new THREE.Mesh(
      merge(l)
        .rotateX(-PI / 2)
        .translate(x, 0.045, z),
      m,
    );
  o.name = 'plaza-inlay';
  return o;
}
