// 散在路上的工作痕跡。用實際里程，角度從面向來路算；斜放才能從前面看見整幅，又不侵入小徑。
import { LEG_ID } from '../legs/current.js';
import { groundHeight, pointOnRoad } from '../terrain/land.js';
import { windBatch } from './windwork.js';

const flax = '#c7b594', bark = '#74462a', blue = '#637474';
const works = {
  // 芹澤早上採來的藥。只有麻繩和藥束。
  'rim-road': [['herbs', 4343, 6, 0.48, 3.3]],
  // 海因修輪的舊麻布篷，在斷輪坡的壞輪旁，讓開車道和輪架。
  'north-road': [['cover', 669, -10.3, -.35, 3.94, '#c4bda6']],
  // 河港只曬網，下游留空。
  'river-road': [
    ['net', 1811, -7, -0.87, 4.7, blue],
    ['net', 2096, 7, 0.68, 3.9, '#626e60'],
    ['net', 2559, -7, -0.6, 5.1, blue],
    ['net', 2803, 6, 0.89, 3.6, '#727c71'],
    ['net', 3010, -6, -0.76, 4.6, '#576868'],
  ],
};

export function vergeWork(uniforms, quality) {
  return (works[LEG_ID] ?? []).map(([kind, along, right, tilt, h, tint]) => {
    const { x, y, tx, ty } = pointOnRoad(along, right);
    const angle = Math.atan2(ty, tx) - Math.PI / 2 - tilt;
    const solids = [];
    const batch = windBatch(uniforms, quality, ({ frame, pole, sample, quad, cross }) => {
      const at = frame([x, groundHeight(x, y), -y], angle);
      function post(u, v, w = 0) {
        const [px, top, pz] = at(u, v, w);
        const base = groundHeight(px, -pz) - 0.36;
        solids.push({ x: px, y: -pz, radius: 0.13 });
        pole(frame([px, base, pz], angle), top - base, 0.115);
        pole(frame([px, top - 0.49, pz], angle), 0.21, 0.146, flax);
        pole(frame([px, top - 0.43, pz], angle), 0.039, 0.15, bark);
      }
      const span = h * 0.53;
      if (kind === 'cover') {
        // 三根橫桿架著篷布，縫邊沿著下垂的布面走。靠近路的一角垂一片補丁。
        const roof = (u, v) => at(u * span, h - 0.4 - 1.55 * Math.abs(v) - 0.31 * Math.sin(Math.PI * Math.abs(v)), v * 1.8);
        for (const v of [-1, 0, 1]) {
          const up = h - 0.4 - 1.55 * Math.abs(v);
          for (const side of [-1, 1]) post(span * side, up + 0.21, v * 1.8);
          cross(frame(at(0, up - 0.11, v * 1.8), angle), -span - 0.23, span + 0.23, 0, 0.11);
        }
        for (let i = -5; i < 5; i++) {
          const a = i / 5, b = a + 0.2;
          const seams = [-1, -0.89, -0.81, 0.81, 0.89, 1];
          for (let j = 0; j < seams.length - 1; j++) {
            const l = seams[j], r = seams[j + 1];
            quad([roof(l,a), roof(r,a), roof(r,b), roof(l,b)], j % 2 ? '#9b927d' : (j === 2 && i === -3 ? '#b4ac92' : tint));
          }
        }
        sample(roof(-Math.sign(right) * 0.68, 1), angle, 0.54, 0.68, flax, h);
        return;
      }
      post(-span, h);
      post(span, h - 0.31);
      const sag = u => h - 0.36 - 0.31 * u - 0.65 * Math.sin(Math.PI * u);
      const line = (u, down, z = 0) => {
        const anchor = at((2 * u - 1) * span, sag(u) - down, z);
        if (down < 0.25) return anchor;
        // 上緣繫緊；網眼、底繩和藥束共用一個波形，交點不會裂開。
        const weight = down * 0.13;
        return (time, wind) => {
          const drift = wind * weight * Math.sin(time * 1.8 + along + 3 * u);
          return [anchor[0] + drift * Math.sin(angle), anchor[1], anchor[2] + drift * Math.cos(angle)];
        };
      };
      const n = quality.name === 'desktop' ? 16 : 8;
      for (let i = 0; i < n; i++) {
        const u = i / n, v = (i + 1) / n;
        quad([line(u,0), line(v,0), line(v,.065), line(u,.065)], bark);
        if (kind === 'net') {
          // 網眼留空。兩組斜線在半途交會，浮子隔一顆才染深。
          const depth = 0.48 * h;
          for (const [a, b] of [[u,v],[v,u]]) {
            for (const d of [0, 0.5]) {
              const t = d * depth;
              quad([line(a,t), line(a+.006,t), line(b+.006,t+depth/2), line(b,t+depth/2)], tint);
            }
          }
          quad([line(u,depth), line(v,depth), line(v,depth+.05), line(u,depth+.05)], tint);
          if (i % 2 === 0) quad([line(u,.05), line(u+.027,-.12), line(u+.054,.05), line(u+.027,.21)], i % 4 ? flax : bark);
        }
      }
      if (kind === 'herbs') {
        // 一束三撮；麻繩結朝上，枝葉下垂，留下拔空的間隙。
        for (let i = 1; i <= 7; i++) {
          if ((along + i) % 5 === 0) continue;
          const u = i / 8, length = 0.52 + 0.33 * Math.cos(i + along) ** 2;
          for (let j = -1; j <= 1; j++) {
            const v = u + 0.024 * j;
            quad([line(u-.01,0), line(u+.01,0), line(v+.025,length,j*.12), line(v-.026,length+.09,j*.12)],
              ['#878039', '#b89e44', '#586232'][(along + i + j) % 3]);
          }
          quad([line(u-.022,.14,.05), line(u+.022,.14,.05), line(u+.022,.21,.05), line(u-.022,.21,.05)], flax);
        }
      }
    });
    batch.solids = solids;
    batch.meshes[0].mesh.name = 'verge-' + kind;
    batch.meshes[0].castsShadow = true;
    return batch;
  });
}
