// 懸穀城的穀秤旗。兩側山牆的麥芒與秤盤共用圖案，布邊的經緯線隨距離淡去。
import * as THREE from 'three';
import { Kit, mat4 } from './build.js';
import { rng } from './util.js';

function weave() {
  const w = 192, h = w * 2, data = new Uint8Array(w * h * 4);
  const red = [145, 30, 39], gold = [255, 205, 108], cream = [255, 233, 164], dark = [70, 17, 31];
  const random = rng(5214);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = Math.abs(i + .5 - w / 2), y = j + .5;
    const seam = Math.min(96 - x, y, h - y);
    let color = seam < 5 ? dark : red;
    if (seam < 3 || (seam > 8 && seam < 11) || (seam > 14 && seam < 16 && (i + j) % 5 < 3)) color = gold;
    // 八角星與雙層菱形邊框
    const frame = x + Math.abs(y - 180) * .62;
    if (frame < 78) color = dark;
    if (Math.abs(frame - 76) < 1.6 || Math.abs(frame - 69) < .9) color = gold;
    for (const cy of [42, 318]) {
      const dy = Math.abs(y - cy);
      if (Math.max(x, dy) + Math.min(x, dy) * 2.1 < 18 || Math.abs(dy) < 1.5 && x > 22 && x < 61) color = gold;
    }
    // 中軸、橫桿、吊索、秤盤及穿過中軸的麥穗
    if (x < 2.5 && y > 105 && y < 258 || x < 51 && Math.abs(y - 167) < 2.6 ||
        x < 18 && Math.abs(y - 248) < 2.6 || Math.hypot(x, y - 167) < 8) color = gold;
    if (y > 166 && y < 203 && Math.abs(Math.abs(x - 37) - (y - 166) * .39) < 1.6) color = cream;
    if (y >= 202 && Math.hypot(x - 37, (y - 202) * 1.7) < 17) color = gold;
    for (let a = 0; a < 4; a++) {
      const t = y + x * .85 - 125 - a * 10;
      if (((x - 8) / 8) ** 2 + (t / 4.4) ** 2 < 1) color = cream;
    }
    const q = (j * w + i) * 4, thread = .91 + random() * .08 - ((i ^ j) & 1) * .08;
    for (let c = 0; c < 3; c++) data[q + c] = color[c] * thread;
    data[q + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, w, h);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function standards(W, bridge) {
  const map = weave(), cloth = new THREE.MeshStandardMaterial({
    map, side: THREE.DoubleSide, roughness: .87, emissiveMap: map, emissive: 0x684e3e
  });
  // 上緣縫死在吊桿，陣風先掀動中央，再傳到燕尾。保留布摺的法線。
  cloth.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, W.wu);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `
      #include <common>
      uniform float uT, uG;`).replace('#include <begin_vertex>', `
      #include <begin_vertex>
      float w = uv.y * uv.y;
      float phase = position.x * .83 + uT * 3.1 - uv.y * 5.6;
      float bend = sin(phase) * .12 + uG * (.38 + sin(phase * 1.6) * .17);
      transformed.x += bend * .43 * w;
      transformed.z += bend * w;
      transformed.y += bend * bend * w * .52;`);
  };
  const random = rng(5215);
  function row(x0, y0, z, offset, width, tower) {
    const k = new Kit(), flags = new Kit();
    for (const side of [-1, 1]) {
      const x = x0 + side * offset, dir = tower ? side : -side;
      const top = y0 + (tower ? 4.25 : 5.5), length = width * 1.75;
      const brass = '#d9aa5a', iron = '#464350';
      if (!tower) {
        k.cyl('stone', .41, .31, .65, mat4(x, y0 + .32, z), '#9a8e7f', 8);
        k.cyl('iron', .095, .066, 5.4, mat4(x, y0 + 3, z), iron);
        for (const height of [.63, .78, 4.78, 5.48, 5.74])
          k.cyl('brass', .14, .14, .116, mat4(x, y0 + height, z), brass);
        k.add('brass', new THREE.OctahedronGeometry(.18).scale(1, 2, 1), mat4(x, top + .64, z), brass);
        W.col.circle(x, z, .4, 5.8, y0);
      }
      const start = x + dir * (tower ? 1.05 : .26), end = start + dir * width;
      k.beam('iron', [x, top, z], [end + dir * .18, top, z], .065, .065, iron, 7);
      k.beam('brass', [x, top - .64, z], [start + dir * .36, top, z], .042, .042, brass, 6);
      k.add('brass', new THREE.OctahedronGeometry(.136), mat4(end + dir * .19, top, z), brass);
      for (let i = 0; i < 5; i++) {
        const sx = start + dir * width * (.06 + .22 * i);
        k.add('brass', new THREE.TorusGeometry(.105, .025, 4, 8), mat4(sx, top - .04, z, 0, Math.PI / 2), brass);
      }
      const fabric = new THREE.PlaneGeometry(width, length, 16, 12);
      const { position, uv } = fabric.attributes;
      for (let i = 0; i < position.count; i++) {
        const u = uv.getX(i), v = 1 - uv.getY(i), fold = Math.sin(u * 18.85 + .5 * v);
        uv.setY(i, v);
        position.setXYZ(i, position.getX(i),
          -length * v * (1 - .22 * (1 - Math.abs(2 * u - 1)) * v ** 3), fold * width * (.04 + .025 * v));
      }
      fabric.computeVertexNormals();
      flags.add('banner', fabric, mat4((start + end) / 2, top - .105, z), '#fff', true);
      // 麥穗碎屑沿著兩邊的路肩散落。
      if (!tower) for (let i = 0; i < 55; i++) {
        const px = x + dir * random() * 3.1, pz = z + random() * 4 - 2;
        k.box('grain', .018, .009, .08 + random() * .20, mat4(px, y0 + .021, pz, 0, random() * Math.PI), i % 3 ? '#b58b49' : '#dfba72');
      }
    }
    const group = flags.build({ banner: cloth }, { cast: false, still: true });
    for (const m of group.children) {
      m.geometry.computeBoundingSphere();
      m.geometry.boundingSphere.radius += .9;
      for (const p of m.geometry.userData.parts) p.sphere.radius += .9;
    }
    W.g.add(k.build(W.mats, { still: true }), group);
  }
  row(0, 6, 133.1, 10.65, 2, false);
  row(0, 6, 112.4, 7.65, 1.76, false);
  row(bridge.x, bridge.y, bridge.z0 + 1.6, 3.5, 1.43, true);
  row(bridge.x, bridge.y, bridge.z1 - 1.6, 3.5, 1.43, true);
}
