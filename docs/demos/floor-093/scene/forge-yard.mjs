// 鍛造區：全城唯一的火。布蘭特這十二年打的不是武器，是鎖鏈（floors/floor-093/README.md §3 第 3 章）：
// 吊架上掛著打好的、地上盤著一圈圈、鐵砧上還有一節燒紅的接在後面，最粗的那一捆裝上板車，準備送往北邊的眠櫻庭。
import * as THREE from 'three';
import { V, at, merge, instances } from '../core/build.mjs';
import { ANVIL, WAGON } from './castle-map.mjs';
import { sin, cos, PI, max, floor, hash } from '../core/math.mjs';

const PITCH = 0.27; // 一節鏈環多長
const IRON = '#5d6874',
  WOOD = '#4a3b33',
  DARK = '#2b2f37';

export function forgeYard({ mats, env, dawn, low, k, put }) {
  /* ---------- 鎖鏈：全部的鏈環一次畫完 ---------- */
  const links = [],
    up = V(0, 1, 0),
    // 沿著一條路徑一節一節排，每一節和前一節差九十度
    chain = (pts, size = 1) => {
      const c = new THREE.CatmullRomCurve3(pts),
        n = max(2, floor(c.getLength() / (PITCH * size)));
      for (let i = 0; i < n; i++) {
        const p = c.getPointAt((i + 0.5) / n),
          turn = new THREE.Quaternion().setFromUnitVectors(up, c.getTangentAt((i + 0.5) / n));
        turn.multiply(new THREE.Quaternion().setFromAxisAngle(up, (i % 2 ? PI / 2 : 0) + (hash(i, size) - 0.5) * 0.5));
        links.push(new THREE.Matrix4().compose(p, turn, V(0.8 * size, 1.15 * size, 0.8 * size)));
      }
    },
    // 盤成一圈圈：turns 圈、layers 層
    coil = (x, y, z, r0, r1, turns, layers, size = 1) => {
      const P = [];
      for (let l = 0; l < layers; l++)
        for (let i = 0; i < turns * 10; i++) {
          const t = i / (turns * 10),
            r = l % 2 ? r1 + (r0 - r1) * t : r0 + (r1 - r0) * t,
            a = (l * turns + t * turns) * PI * 2;
          P.push(V(x + cos(a) * r, y + (l + 0.45) * 0.15 * size + (hash(i, l) - 0.5) * 0.03, z + sin(a) * r));
        }
      chain(P, size);
    };
  for (let i = 0; i < 12; i++)
    for (let j = 0; j < 16; j++)
      links.push(
        at(-126.4 + i * 1.17, 7.4 - j * 0.27 * (0.8 + 0.2 * hash(i)), 303.5, 0, ((j % 2) * PI) / 2, 0, V(0.8, 1.15, 0.8)),
      );
  coil(-123.4, 0, 312.6, 0.3, 0.74, 2, low ? 2 : 3);
  coil(-121.7, 0, 313.9, 0.28, 0.62, 2, 2);
  // 從鐵砧垂到地上，一路拖到盤好的那一堆
  chain([
    V(ANVIL.x + 0.34, 0.9, ANVIL.z),
    V(ANVIL.x + 0.66, 0.74, ANVIL.z - 0.05),
    V(ANVIL.x + 0.82, 0.3, ANVIL.z - 0.16),
    V(ANVIL.x + 1.1, 0.06, ANVIL.z - 0.6),
    V(ANVIL.x + 2.1, 0.05, ANVIL.z - 2.2),
    V(ANVIL.x + 2.4, 0.05, ANVIL.z - 4.4),
    V(ANVIL.x + 3.9, 0.05, ANVIL.z - 6.6),
    V(-123.4, 0.12, 313.3),
  ]);
  const { x: X, z: Z, f: F } = WAGON,
    on = (x, y, z) => V(X + x * cos(F) + z * sin(F), y, Z - x * sin(F) + z * cos(F));
  {
    const c = on(-0.1, 0, 0);
    coil(c.x, 0.72, c.z, 0.26, 0.6, 1.5, low ? 2 : 3, 1.7);
    chain([on(0.5, 1.36, 0.2), on(0.95, 1.05, 0.45), on(1.12, 0.5, 0.62), on(1.3, 0.09, 0.95), on(2.2, 0.08, 1.3)], 1.7);
  }
  put(
    instances(
      new THREE.TorusGeometry(0.17, 0.055, low ? 4 : 5, low ? 7 : 8),
      mats.std('#59636f', { metalness: 0.85, roughness: 0.45, envMap: env }),
      links,
      'chains',
    ),
  );

  /* ---------- 鐵砧、工作台、板車：一個網格，顏色寫在頂點 ---------- */
  const list = [],
    add = (g, x, y, z, c, ry = 0, rx = 0, rz = 0) => list.push({ g, m: at(x, y, z, rx, ry, rz), c }),
    box = (w, h, d, x, y, z, c, ry = 0, rz = 0) =>
      add(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), x, y, z, c, ry, 0, rz),
    rod = (r, l, x, y, z, c, ry = 0, rz = 0, r1 = r, n = 7) =>
      add(new THREE.CylinderGeometry(r1, r, l, n), x, y, z, c, ry, 0, rz),
    band = (r, thick, x, y, z, c, ry = 0, flat = true) =>
      add(new THREE.TorusGeometry(r, thick, 5, 16).rotateX(flat ? PI / 2 : 0), x, y, z, c, ry);
  {
    // 鐵砧立在樹墩上：腳寬腰細，一頭是圓角，一頭是平尾
    const { x, z } = ANVIL,
      s = new THREE.Shape();
    rod(0.4, 0.4, x, 0.2, z, WOOD, 0, 0, 0.37, 12);
    for (const y of [0.08, 0.33]) band(0.395, 0.022, x, y, z, DARK);
    s.moveTo(-0.32, 0);
    s.lineTo(0.32, 0);
    s.lineTo(0.32, 0.07);
    s.quadraticCurveTo(0.15, 0.11, 0.14, 0.21);
    s.quadraticCurveTo(0.15, 0.3, 0.4, 0.33);
    s.lineTo(0.5, 0.37);
    s.lineTo(0.5, 0.46);
    s.lineTo(-0.34, 0.46);
    s.lineTo(-0.34, 0.33);
    s.quadraticCurveTo(-0.14, 0.3, -0.14, 0.21);
    s.quadraticCurveTo(-0.15, 0.11, -0.32, 0.07);
    add(
      new THREE.ExtrudeGeometry(s, {
        depth: 0.26, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1, curveSegments: 4,
      }).translate(0, 0, -0.13),
      x,
      0.4,
      z,
      IRON,
    );
    add(new THREE.CylinderGeometry(0.015, 0.125, 0.56, 10).rotateZ(PI / 2).scale(1, 0.85, 1), x - 0.61, 0.765, z, IRON);
    // 靠著樹墩的長鎚與鉗子
    rod(0.022, 1, x + 0.52, 0.48, z + 0.32, WOOD, 0, 0.3);
    box(0.13, 0.12, 0.26, x + 0.37, 0.92, z + 0.32, DARK, 0, 0.3);
  }
  {
    // 工作台：厚木板、鐵腳，檯面上排著彎到一半的鏈環
    const [x, z] = [-126, 336];
    for (let i = 0; i < 4; i++) box(3.6, 0.1, 0.36, x, 0.9 + (hash(i, 2) - 0.5) * 0.015, z - 0.57 + i * 0.38, WOOD);
    for (const e of [-1, 1]) for (const f of [-1, 1]) box(0.12, 0.9, 0.12, x + e * 1.6, 0, z + f * 0.6, DARK);
    for (const f of [-1, 1]) box(3.2, 0.1, 0.08, x, 0.24, z + f * 0.6, DARK);
    box(3.2, 0.05, 1.2, x, 0.32, z, WOOD);
    for (let i = 0; i < 7; i++)
      add(
        new THREE.TorusGeometry(0.15, 0.045, 5, 9, PI * (1.05 + i * 0.13)).scale(1, 1.3, 1).rotateX(PI / 2),
        x - 1.35 + i * 0.36,
        1.05,
        z - 0.36,
        IRON,
        0.4,
      );
    for (let i = 0; i < 3; i++) {
      rod(0.02, 0.52, x + 0.4 + i * 0.36, 1.04, z + 0.3, WOOD, 0.2 * i, PI / 2);
      box(0.1, 0.1, 0.2, x + 0.66 + i * 0.36, 1.0, z + 0.3 - 0.05 * i, DARK, 0.2 * i);
    }
    // 檯鉗
    box(0.2, 0.3, 0.24, x - 1.5, 1, z + 0.42, DARK);
    box(0.26, 0.12, 0.3, x - 1.5, 1.24, z + 0.42, IRON);
    rod(0.018, 0.5, x - 1.5, 1.14, z + 0.7, IRON, PI / 2, PI / 2);
    // 底下的層架：一捆捆鐵條
    for (let i = 0; i < 9; i++)
      rod(0.035, 2.4, x + 0.1, 0.42 + floor(i / 4) * 0.07, z - 0.3 + (i % 4) * 0.08, IRON, 0.02 * (i % 3), PI / 2);
  }
  {
    // 板車：木板、鐵箍輪子、四根立柱擋著鏈子
    const part = (g, x, y, z, c, ry = 0, rx = 0, rz = 0) => {
      const p = on(x, y, z);
      add(g, p.x, p.y, p.z, c, F + ry, rx, rz);
    };
    for (let i = 0; i < 5; i++) part(new THREE.BoxGeometry(2.7, 0.08, 0.29), -0.05, 0.66, -0.6 + i * 0.3, WOOD);
    for (const e of [-1, 1]) part(new THREE.BoxGeometry(2.8, 0.14, 0.1), 0, 0.55, e * 0.5, DARK);
    for (const x of [-0.9, 0.85]) {
      part(new THREE.CylinderGeometry(0.05, 0.05, 1.8, 7).rotateX(PI / 2), x, 0.44, 0, DARK);
      for (const e of [-1, 1]) {
        part(new THREE.TorusGeometry(0.4, 0.05, 6, 18), x, 0.44, e * 0.84, DARK);
        part(new THREE.CylinderGeometry(0.09, 0.09, 0.16, 9).rotateX(PI / 2), x, 0.44, e * 0.84, IRON);
        for (let i = 0; i < 4; i++) part(new THREE.BoxGeometry(0.78, 0.06, 0.05).rotateZ((i / 4) * PI), x, 0.44, e * 0.84, WOOD);
      }
      for (const e of [-1, 1]) part(new THREE.BoxGeometry(0.08, 0.7, 0.08), x * 1.35, 1, e * 0.66, DARK);
    }
    for (const e of [-1, 1])
      part(new THREE.CylinderGeometry(0.035, 0.035, 1.7, 7).rotateZ(PI / 2), 2.1, 0.5, e * 0.34, WOOD, 0, 0, -0.16);
    part(new THREE.CylinderGeometry(0.035, 0.035, 0.8, 7).rotateX(PI / 2), 2.92, 0.36, 0, WOOD);
  }
  const props = put(
    new THREE.Mesh(
      merge(list),
      mats.emit(
        mats.std('#ffffff', { vertexColors: true, roughness: 0.62, metalness: 0.45, envMap: env }),
        // 朝上的面有一層薄霜，靠近爐火的地方沒有
        `{ vec3 wn = inverseTransformDirection(normal, viewMatrix); float fr = n2(vW.xz * 4.) * .6 + n2(vW.xz * 13. + vW.y * 5.) * .4, cold = smoothstep(9., 17., length(vW.xz - vec2(-138., 320.)));
        diffuseColor.rgb *= .75 + .5 * n2(vW.xz * 9. + vW.y * 12.); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.3, .38, .5), smoothstep(.36, .66, fr) * smoothstep(.55, 1., wn.y) * cold * .8); }`,
        'w-forge',
      ),
    ),
  );
  props.name = 'forge-props';

  /* ---------- 吊架；鐵砧上燒紅的那一節 ---------- */
  for (const e of [-1, 1]) k.box(0.5, 8, 0.5, -120 + e * 7, 0, 303.5);
  k.box(15, 0.5, 0.5, -120, 7.6, 303.5);
  const hot = put(
    new THREE.Mesh(
      new THREE.TorusGeometry(0.12, 0.035, 8, 16)
        .scale(1, 1.35, 1)
        .rotateX(PI / 2)
        .translate(ANVIL.x, 0.9, ANVIL.z),
      new THREE.MeshStandardMaterial({
        color: '#3a3f48', metalness: 0.8, roughness: 0.5, envMap: env, emissive: '#ff5a1c',
        emissiveIntensity: dawn ? 0 : 2.2,
      }),
    ),
  );
  hot.name = 'hot-link';
}
