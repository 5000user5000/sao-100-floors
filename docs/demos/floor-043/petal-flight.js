// 空中花瓣的飛行。每片都有自己的速度，受風推、受空氣阻力、往下墜，並且邊落邊翻。
// 只算數字，不碰畫面，在 Node.js 裡也能驗收。
const { sin, cos, min, max, sqrt, hypot, PI } = Math;
export const reach = 18;
const clamp = (v) => min(1, max(0, v));
const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
// 每片存的數值。
const [X, Y, Z, VX, VY, VZ, AGE, REST, TURN, RATE, SINK, SWING, FACE, YAW, SIZE, TINT] = Array(16).keys();
const WIDE = 16;

// ground(x, z) 是地面高度，crest(x, z) 是風浪在這裡多強，零到一，和花的起伏同一道浪。
export function createFlight({ capacity = 1100, random = Math.random, ground, crest }) {
  const all = new Float32Array(capacity * WIDE),
    // 交給畫面的：位置和大小；前後傾、側傾、朝向和色調。
    spot = new Float32Array(capacity * 4),
    pose = new Float32Array(capacity * 4);
  let n = 0,
    owed = 0,
    time = 0;
  const span = (a, b) => a + (b - a) * random();
  function release(eye, wind) {
    const a = random() * 2 * PI,
      r = reach * sqrt(random()),
      // 多從視線前方、上風處的花上離枝，飄過來時正好經過眼前。
      x = eye.x + r * cos(a) - wind.x * 4 + (wind.lookX ?? 0) * 6,
      z = eye.z + r * sin(a) - wind.z * 4 + (wind.lookZ ?? 0) * 6,
      g = crest(x, z);
    // 風浪掃到的花才掉花瓣，所以一陣一陣，不是到處均勻地下。
    if (random() > 0.25 + 0.75 * g) return;
    const k = n++ * WIDE;
    all[k + X] = x;
    all[k + Y] = ground(x, z) + wind.canopy * span(0.75, 1.1);
    all[k + Z] = z;
    all[k + VX] = wind.x * wind.speed * 0.3;
    all[k + VY] = span(0.3, 0.9) + 0.6 * g * wind.speed;
    all[k + VZ] = wind.z * wind.speed * 0.3;
    all[k + AGE] = all[k + REST] = 0;
    all[k + TURN] = random() * 2 * PI;
    all[k + RATE] = span(4.2, 8.6);
    all[k + SINK] = span(0.55, 1);
    // 零是整片翻滾，其他是左右擺盪的幅度。
    all[k + SWING] = random() < 0.42 ? 0 : span(0.6, 1.15);
    all[k + FACE] = random() * 2 * PI;
    all[k + YAW] = span(-1.3, 1.3);
    all[k + SIZE] = span(0.032, 0.056);
    all[k + TINT] = random();
  }
  function advance(dt, wind) {
    const { speed } = wind,
      t = time;
    for (let j = n; j--; ) {
      const k = j * WIDE,
        x = all[k + X],
        y = all[k + Y],
        z = all[k + Z];
      all[k + AGE] += dt;
      const over = y - ground(x, z) - wind.canopy;
      if (all[k + REST] > 0) {
        // 落進花叢，順著葉片滑下去。
        all[k + REST] += dt;
        all[k + Y] -= 0.22 * dt;
        if (all[k + REST] > 1.1) all.copyWithin(k, --n * WIDE, (n + 1) * WIDE);
        continue;
      }
      const g = crest(x, z),
        // 貼著花的風慢，越高越快。
        blow = speed * (0.5 + 1.05 * g) * min(1.3, 0.6 + 0.35 * max(0, over)),
        // 鄰近的花瓣碰到同一個渦流，會一起轉彎，不會各走各的。
        ex = sin(0.83 * z + 0.31 * y + 1.7 * t) + 0.55 * sin(1.9 * z - 1.3 * x + 2.9 * t),
        ez = sin(0.77 * x - 0.4 * y + 1.3 * t) + 0.55 * sin(2.1 * x + 1.1 * z - 2.3 * t),
        ey = sin(0.9 * x + 0.7 * z - 1.9 * t) + 0.55 * sin(2.2 * x - 1.7 * z + 3.1 * t),
        turn = all[k + TURN],
        swing = all[k + SWING],
        // 擺盪的薄片在兩端之間滑翔，平放時落得慢，側立時落得快。
        glide = swing ? 0.62 * swing * cos(turn) : 0.12 * cos(turn),
        tilt = swing ? swing * sin(turn) : turn,
        fall = all[k + SINK] * (0.7 + 0.75 * sin(tilt) ** 2);
      const drag = 1 - Math.exp(-dt / 0.2);
      all[k + VX] += (wind.x * blow + 0.3 * blow * ex + glide * cos(all[k + FACE]) - all[k + VX]) * drag;
      all[k + VZ] += (wind.z * blow + 0.3 * blow * ez + glide * sin(all[k + FACE]) - all[k + VZ]) * drag;
      all[k + VY] += (blow * (0.52 * ey + 0.8 * g * max(0, 1 - over / 4.5)) - fall - all[k + VY]) * drag;
      all[k + X] += all[k + VX] * dt;
      all[k + Y] += all[k + VY] * dt;
      all[k + Z] += all[k + VZ] * dt;
      all[k + TURN] += all[k + RATE] * (0.75 + 0.25 * min(3, blow)) * dt;
      all[k + FACE] += all[k + YAW] * dt;
      if (over < -0.12 && all[k + VY] < 0 && all[k + AGE] > 0.35) all[k + REST] = 1e-4;
    }
  }
  function write(eye) {
    for (let j = n; j--; ) {
      const k = j * WIDE;
      if (hypot(all[k + X] - eye.x, all[k + Z] - eye.z) > reach + 6) all.copyWithin(k, --n * WIDE, (n + 1) * WIDE);
    }
    for (let j = 0; j < n; j++) {
      const k = j * WIDE,
        o = j * 4,
        dx = all[k + X] - eye.x,
        dz = all[k + Z] - eye.z,
        flat = hypot(dx, dz),
        // 剛離枝、落定和走遠時才縮小。貼到鏡頭上的不畫。
        shown =
          smooth(0, 0.22, all[k + AGE]) *
          (1 - smooth(0.45, 1.1, all[k + REST])) *
          (1 - smooth(reach - 4, reach, flat)) *
          smooth(0.9, 1.9, hypot(flat, all[k + Y] - eye.y)),
        swing = all[k + SWING],
        turn = all[k + TURN];
      spot[o] = all[k + X];
      spot[o + 1] = all[k + Y];
      spot[o + 2] = all[k + Z];
      spot[o + 3] = all[k + SIZE] * shown;
      pose[o] = swing ? swing * sin(turn) : turn;
      pose[o + 1] = 0.45 * sin(turn * 0.61 + all[k + TINT] * 9);
      pose[o + 2] = all[k + FACE];
      pose[o + 3] = all[k + TINT];
    }
  }
  return {
    spot,
    pose,
    get count() {
      return n;
    },
    clear() {
      n = owed = 0;
    },
    // wind：方向 x、z，強度 speed，花有多高 canopy。plenty 是畫質決定的份量。
    step(dt, eye, wind, plenty = 1) {
      for (let left = min(dt, 6); left > 1e-6; ) {
        const h = min(left, 1 / 30);
        left -= h;
        time += h;
        owed += h * plenty * (wind.speed > 0 ? 70 + 200 * max(0, wind.speed - 0.8) ** 1.3 : 0);
        for (; owed >= 1; owed--) if (n < capacity * plenty) release(eye, wind);
        advance(h, wind);
      }
      write(eye);
    },
    // 驗收用：第 j 片的速度。
    velocity: (j) => [all[j * WIDE + VX], all[j * WIDE + VY], all[j * WIDE + VZ]],
    resting: (j) => all[j * WIDE + REST] > 0,
  };
}
