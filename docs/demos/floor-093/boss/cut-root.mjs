// 斬斷主根時看得到的東西（boss.md §6）：被她左手扯緊的主根、割斷後彈開縮回地裡的半截、留在背甲上枯掉的殘根，和從裂縫滑出來的舊旗。
// 動作在 poses/release.mjs，秒數在 config.mjs 的 FINALE.release。主根平常由正式 Demo 的 buildRoots 畫；這一段接手寫同一份網格，所以材質與粗細都一樣。
import * as THREE from 'three';
import { FINALE } from './rules/config.mjs';
import { PI, cos, exp, max, min, mix, sin, smooth } from '../core/math.mjs';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  UP = V(0, 1, 0),
  T = FINALE.release,
  N = 22, // 主根分幾節、一圈幾個點：和正式 Demo 的 buildRoots 相同
  K = 8,
  RAD = 0.055,
  HOLD = 4, // 左手抓在第幾節
  CUT = 2, // 劍割在第幾節後面
  FLAG = { w: 0.66, h: 0.44, nx: 11, ny: 8, out: 0.34, free: 0.62 }; // 舊旗的大小、格數、割斷後幾秒開始滑出來、幾秒整面離開裂縫

export function createCutRoot({ root, cap, game, strikes, flash }) {
  const grow = cap.roots.update,
    pos = cap.roots.mesh.geometry.attributes.position,
    nor = cap.roots.mesh.geometry.attributes.normal,
    now = Array.from({ length: N + 1 }, () => V()),
    was = now.map(() => V()),
    rest = new Float32Array(N),
    S = { on: false, cut: false, t: 0, ground: 0 },
    p = V(),
    q = V(),
    tan = V(),
    nx = V(),
    nz = V(),
    hand = V(),
    back = V();

  // 接手的那一刻：從正在畫的網格讀出中心線
  function begin(rootY) {
    for (let j = 0; j <= N; j++) {
      now[j].set(0, 0, 0);
      for (let h = 0; h < K - 1; h++) now[j].add(p.fromBufferAttribute(pos, j * K + h));
      now[j].divideScalar(K - 1);
      was[j].copy(now[j]);
    }
    for (let j = 0; j < N; j++) rest[j] = now[j].distanceTo(now[j + 1]);
    Object.assign(S, { on: true, cut: false, t: 0, ground: rootY });
  }
  // 一節一節的繩子：甩動、地板、長度
  function rope(dt, slot, grip, left) {
    const drag = exp(-dt * (S.cut ? 1.6 : 6)),
      fall = (S.cut ? 9 : 1.5) * dt * dt,
      first = S.cut ? CUT + 1 : 1;
    for (let j = 1; j < N; j++) {
      q.copy(now[j]);
      now[j].addScaledVector(p.subVectors(now[j], was[j]), drag);
      now[j].y -= fall;
      was[j].copy(q);
    }
    for (let n = 0; n < 10; n++) {
      now[0].copy(slot);
      if (grip > 0) now[HOLD].lerp(hand, grip);
      for (let j = 0; j < N; j++) {
        if (S.cut && j === CUT) continue;
        const a = now[j],
          b = now[j + 1],
          want = rest[j] * (j > CUT ? left : 1);
        p.subVectors(b, a);
        const d = p.length() || 1e-6,
          e = (d - want) / d,
          fa = j === 0 ? 0 : j + 1 === N ? 1 : 0.5;
        a.addScaledVector(p, e * fa);
        if (j + 1 < N) b.addScaledVector(p, -e * (1 - fa));
      }
      // 還沒割斷時根是硬的：相鄰三節盡量成一直線，不會像繩子一樣垂下去
      if (!S.cut)
        for (let j = 1; j < N; j++)
          now[j].addScaledVector(
            p
              .addVectors(now[j - 1], now[j + 1])
              .multiplyScalar(0.5)
              .sub(now[j]),
            0.35,
          );
      for (let j = first; j < N; j++) now[j].y = max(now[j].y, S.ground + RAD * 0.7);
    }
  }
  const at = (v, a, b, out) => {
    const x = mix(a, b, v),
      i = min(N - 1, Math.floor(x));
    return out.lerpVectors(now[i], now[i + 1], x - i);
  };
  // 把第 a～b 節畫成第 r 條根。tip：兩端收尖幾成
  function tube(r, a, b, size, head, tail) {
    for (let j = 0; j <= N; j++) {
      const v = j / N;
      at(v, a, b, p);
      at(min(1, v + 0.03), a, b, tan)
        .sub(at(max(0, v - 0.03), a, b, q))
        .normalize();
      if (tan.lengthSq() < 0.5) tan.set(0, -1, 0);
      nx.crossVectors(Math.abs(tan.y) > 0.98 ? nz.set(1, 0, 0) : UP, tan).normalize();
      nz.crossVectors(tan, nx);
      const w = mix(a, b, v) / N,
        R =
          RAD *
          size *
          (1 + 0.12 * sin(w * 19) + 0.5 * smooth((w - 0.75) * 4)) *
          mix(1, smooth(v / 0.12), head) *
          mix(1, smooth((1 - v) / 0.3), tail);
      for (let h = 0; h < K; h++) {
        const an = (h / (K - 1)) * PI * 2,
          rr = R * (1 + 0.16 * sin(an * 3 + w * 9)),
          i = (r * (N + 1) + j) * K + h,
          x = nx.x * cos(an) + nz.x * sin(an),
          y = nx.y * cos(an) + nz.y * sin(an),
          z = nx.z * cos(an) + nz.z * sin(an);
        pos.setXYZ(i, p.x + x * rr, p.y + y * rr, p.z + z * rr);
        nor.setXYZ(i, x, y, z);
      }
    }
  }
  cap.roots.update = (slots, body, count, dt, t) => {
    const b = game()?.boss;
    if (b?.state !== 'oath' || b.t >= FINALE.reform.gone) {
      S.on = false;
      return grow(slots, body, count, dt, t);
    }
    if (!S.on) {
      grow(slots, body, 1, 0, t);
      begin(body.position.y);
    }
    const step = min(dt, 1 / 30),
      grip = smooth((b.t - T.grab + 0.18) / 0.18) * (1 - smooth((b.t - T.cut - 0.05) / 0.08));
    cap.bones.LeftHand.localToWorld(hand.set(0, -0.085, 0.012));
    if (!S.cut && b.t >= T.cut) {
      S.cut = true;
      const f = body.rotation.y;
      back.set(-sin(f), 0, -cos(f));
      // 繃緊的根彈回去：靠近斷口的幾節最快
      for (let j = CUT + 1; j < N; j++)
        was[j]
          .copy(now[j])
          .addScaledVector(back, -step * 4.6 * exp(-(j - CUT) * 0.24))
          .addScaledVector(UP, -step * 2.6 * exp(-(j - CUT) * 0.4));
      for (let j = 1; j <= CUT; j++) was[j].copy(now[j]).addScaledVector(back, step * 1.2);
      at((CUT + 0.5) / N, 0, N, p);
      strikes.chips({ x: p.x, z: p.z, y: p.y, f: f + PI, kind: 'stone', size: 1, up: 0.5, spread: 1.2, color: '#6b564b' });
    }
    // 斷掉的半截沿著原路縮回石板底下；留在背上的殘根慢慢枯掉
    const since = b.t - T.cut,
      left = S.cut ? 1 - smooth((since - 0.35) / 0.75) : 1;
    if (step > 0) rope(step, slots[0], grip, max(0.02, left));
    cap.roots.mesh.visible = true;
    cap.roots.mesh.geometry.setDrawRange(0, (S.cut ? 2 : 1) * N * (K - 1) * 6);
    if (S.cut) {
      tube(0, CUT + 1, N, left, 1, 0);
      tube(1, 0, CUT + 0.9, 1 - smooth((since - 0.5) / 0.6), 0, 1);
    } else tube(0, 0, N, 1, 0, 0);
    pos.needsUpdate = nor.needsUpdate = true;
    // 繃緊時裂縫裡的光越來越急，割斷那一下最亮，之後熄滅
    const strain = smooth((b.t - T.grab) / (T.cut - T.grab));
    cap.roots.pulse.value = S.cut
      ? (flash.calm ? 1 : 3.4) * exp(-since * 5)
      : 0.4 + strain * (0.7 + (flash.calm ? 0 : 0.35 * sin(b.t * (9 + 9 * strain))));
  };

  /* ---------- 舊旗：墊在最下面那道裂縫裡。背面朝上，中間燻黑的洞是主根穿過去的地方 ---------- */
  const { nx: X, ny: Y, w: W, h: H } = FLAG,
    cloth = Array.from({ length: X * Y }, () => V()),
    old = cloth.map(() => V()),
    links = [];
  for (let y = 0; y < Y; y++)
    for (let x = 0; x < X; x++) {
      const i = y * X + x,
        dx = W / (X - 1),
        dy = H / (Y - 1);
      if (x + 1 < X) links.push([i, i + 1, dx]);
      if (y + 1 < Y) links.push([i, i + X, dy]);
      if (x + 1 < X && y + 1 < Y) links.push([i, i + X + 1, Math.hypot(dx, dy)], [i + 1, i + X, Math.hypot(dx, dy)]);
      if (x + 2 < X) links.push([i, i + 2, dx * 2 * 0.94]);
    }
  const sheet = new THREE.PlaneGeometry(W, H, X - 1, Y - 1),
    flag = new THREE.Mesh(
      sheet,
      new THREE.MeshStandardMaterial({ map: weave(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.96, metalness: 0 }),
    ),
    F = { on: false, t: 0, done: false };
  flag.name = 'old-flag';
  flag.visible = false;
  flag.frustumCulled = false;
  root.add(flag);
  function drop(slot, body) {
    const f = body.rotation.y;
    // 摺成手風琴，塞在裂縫裡
    cloth.forEach((c, i) => {
      const x = i % X,
        y = Math.floor(i / X);
      c.copy(slot).add(p.set(((x % 2 ? 1 : -1) * 0.02 + (x / (X - 1) - 0.5) * 0.05) * cos(f), y * -0.004, 0));
      c.addScaledVector(q.set(-sin(f), 0, -cos(f)), 0.015 + y * 0.004);
      old[i].copy(c);
    });
    Object.assign(F, { on: true, t: 0, done: false });
    flag.visible = true;
  }
  function wave(dt, slot) {
    F.t += dt;
    const h = min(dt, 1 / 40),
      held = F.t < FLAG.free - FLAG.out;
    cloth.forEach((c, i) => {
      const grounded = c.y < S.ground + 0.03;
      q.copy(c);
      p.subVectors(c, old[i]).multiplyScalar(grounded ? 0.55 : 0.972);
      // 往下掉的時候左右飄
      p.x += sin(F.t * 5 + i * 0.5) * 0.35 * h * h;
      p.y -= 5.2 * h * h;
      p.z += cos(F.t * 4 + i * 0.7) * 0.35 * h * h;
      c.add(p);
      old[i].copy(q);
    });
    for (let n = 0; n < 6; n++) {
      for (let k = 0; k < links.length; k++) {
        const a = links[k][0],
          b = links[k][1],
          d = links[k][2];
        p.subVectors(cloth[b], cloth[a]);
        const l = p.length() || 1e-6,
          e = ((l - d) / l) * 0.5;
        cloth[a].addScaledVector(p, e);
        cloth[b].addScaledVector(p, -e);
      }
      // 上緣還卡在裂縫裡
      if (held)
        for (let x = 0; x < X; x++) cloth[x].lerp(p.copy(slot).addScaledVector(q.set(1, 0, 0), (x / (X - 1) - 0.5) * 0.07), 0.8);
      for (let i = 0; i < cloth.length; i++) cloth[i].y = max(cloth[i].y, S.ground + 0.012 + 0.006 * ((i * 7) % 5) * 0.4);
    }
    const a = sheet.attributes.position;
    cloth.forEach((c, i) => a.setXYZ(i, c.x, c.y, c.z));
    a.needsUpdate = true;
    sheet.computeVertexNormals();
    if (F.t > 3.2) F.done = true;
  }

  return {
    update(dt, g) {
      const b = g.boss;
      if (b.state === 'oath' && !F.on && b.t >= T.cut + FLAG.out)
        drop(cap.bones.Chest.localToWorld(hand.set(0, -0.11, -0.115)), cap.root);
      if (F.on && !F.done && dt > 0) wave(dt, cap.bones.Chest.localToWorld(hand.set(0, -0.11, -0.115)));
    },
    clear() {
      S.on = F.on = false;
      flag.visible = false;
    },
    flag,
  };
}

// 旗面：洗到發灰的靛布，繡線斷了大半，看得出是一行字，但讀不出來
function weave() {
  const c = document.createElement('canvas');
  c.width = 384;
  c.height = 256;
  const g = c.getContext('2d');
  let seed = 7;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  g.fillStyle = '#3b3f5c';
  g.fillRect(0, 0, 384, 256);
  for (let i = 0; i < 5200; i++) {
    g.fillStyle = r() < 0.5 ? `rgba(20,22,40,${r() * 0.3})` : `rgba(150,156,184,${r() * 0.16})`;
    r() < 0.5 ? g.fillRect(r() * 384, r() * 256, 1, 5 + r() * 12) : g.fillRect(r() * 384, r() * 256, 5 + r() * 12, 1);
  }
  // 褪色的邊與磨損
  g.strokeStyle = 'rgba(178,132,150,.75)';
  g.lineWidth = 5;
  g.strokeRect(13, 13, 358, 230);
  g.lineWidth = 1.5;
  g.strokeRect(22, 22, 340, 212);
  // 半句誓詞：四行短短的繡線，背面看是散的
  g.lineCap = 'round';
  for (let y = 0; y < 4; y++)
    for (let x = 44; x < 340; x += 12 + r() * 9) {
      if (r() < 0.24) continue;
      g.strokeStyle = `rgba(212,178,190,${0.35 + r() * 0.5})`;
      g.lineWidth = 1.6 + r() * 1.4;
      const Y = 58 + y * 46;
      for (let k = 0; k < 3; k++) {
        g.beginPath();
        g.moveTo(x + r() * 9, Y - 9 + r() * 18);
        g.lineTo(x + r() * 9, Y - 9 + r() * 18);
        g.stroke();
      }
    }
  // 中間的洞：邊緣燻黑
  const burn = g.createRadialGradient(196, 130, 24, 196, 130, 78);
  burn.addColorStop(0, 'rgba(6,5,8,1)');
  burn.addColorStop(0.45, 'rgba(14,11,14,.9)');
  burn.addColorStop(1, 'rgba(20,16,20,0)');
  g.fillStyle = burn;
  g.fillRect(96, 30, 200, 200);
  g.globalCompositeOperation = 'destination-out';
  const hole = (x, y, R, n) => {
    g.beginPath();
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * PI * 2,
        d = R * (0.76 + 0.34 * r());
      g[i ? 'lineTo' : 'moveTo'](x + cos(a) * d, y + sin(a) * d * 0.9);
    }
    g.fill();
  };
  hole(196, 130, 36, 22);
  // 下緣磨破
  for (let x = 0; x < 384; x += 9) g.fillRect(x, 250 - r() * r() * 26, 9, 40);
  for (let i = 0; i < 7; i++) hole(r() * 384, 200 + r() * 50, 4 + r() * 5, 9);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
