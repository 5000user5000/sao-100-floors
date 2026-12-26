// 畫面像玻璃一樣慢慢裂開，最後整片破掉（層主 2026-12-25：櫻滅的最後一段先一黑，拔刀時畫面碎裂）。
//
//   const pane = createPane({ root, flash });
//   pane.dark(1);。畫面變黑幾成（彈反的亮圈畫在黑幕上面，照樣看得到）；pane.lift(0.5) 是立刻變成幾成
//   pane.standby();。出招時先叫一次：裂紋那層先擺好，拔刀時才不會卡；沒用到就 pane.standby(false)
//   pane.shoot({ at, onCrack, onBurst });。把下一格的畫面定住，從 at（世界座標）那一點往外裂，最後由中心往外一圈一圈破掉
//   pane.painted(renderer, camera);。每格畫完之後呼叫：要定住的那一格在這裡拍下來
//
// 碎片是直邊的多邊形，相鄰兩塊共用同一條邊（crack-map.mjs）。
// 裂紋不畫在 3D 裡，畫在 ui/glass-lines.mjs 那一層，才會利。一條裂縫是緊貼的兩條細線：迎光的那塊邊緣發亮，隔壁那塊壓暗。
// 每一塊在哪裡由這裡算一次，碎片與裂紋用同一份，所以線永遠貼著邊。定住的畫面用複製的，不必多畫一次場景。全部走真實時間。
import * as THREE from 'three';
import { far, loadCracks, middle } from './crack-map.mjs';
import { createGlassLines } from '../../ui/glass-lines.mjs';
import { clamp, cos, ease, exp, hypot, max, min, mix, sin, smooth } from '../../core/math.mjs';

const u = value => ({ value }),
  // 裂到哪裡：[第幾秒, 裂到離中心多遠]。從中心一段一段往外跳，每一段都停住讓人看清楚，越來越急。
  // 層主 2026-12-25 調過兩次：0.64 秒就破掉太快，1.3 秒又慢了一點，現在 0.9 秒
  STEPS = [
    [0.04, 0.17],
    [0.24, 0.36],
    [0.43, 0.62],
    [0.6, 0.98],
    [0.75, 1.6],
  ],
  // 破也是由中心往外：離中心多遠以內的，在破開之後第幾秒掉下來。音效 shatter 裡的三波照這個時間做，要一起改
  RINGS = [
    [0.3, 0],
    [0.6, 0.14],
    [9, 0.29],
  ],
  // 一塊碎片飛多久。只影響快慢，飛的路線一樣
  FLY = 0.56,
  // 光從左上方來（螢幕座標，y 往下）：朝這個方向的邊會亮
  LIGHT = [0.5, 0.866],
  // 裂縫最粗與最細，單位是螢幕上的點
  THICK = 1.25,
  THIN = 0.5;

// 第幾秒開始破
export const BURST = 0.9;

export function createPane({ root, flash }) {
  const lines = createGlassLines(),
    quad = new THREE.PlaneGeometry(1, 1),
    shape = new THREE.BufferGeometry();
  const add = (g, m, name, order) => {
    const o = new THREE.Mesh(g, m);
    Object.assign(o, { name, visible: false, frustumCulled: false, renderOrder: order });
    root.add(o);
    return o;
  };
  const veil = add(
      quad,
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, depthTest: false, toneMapped: false, uniforms: { uK: u(0) },
        vertexShader: 'void main(){ gl_Position = vec4(position.xy * 2., 0., 1.); }',
        fragmentShader: 'uniform float uK; void main(){ gl_FragColor = vec4(.004, .003, .008, uK); }',
      }),
      'art-veil',
      3.6,
    ),
    glass = add(
      shape,
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, toneMapped: false,
        uniforms: {
          // uAt：從螢幕的哪裡裂開；uSide：整片玻璃多大。單位都是螢幕的高度
          uShot: u(null), uAt: u(new THREE.Vector2()), uSide: u(1), uAspect: u(1), uCrack: u(0), uT: u(-1), uHot: u(0),
        },
        // position：螢幕上的位置，z 是離鏡頭多遠。aQ：在整片玻璃的哪裡；aLook：離中心多遠、這塊多亮、朝不朝光；aGo：剩幾成、反光
        vertexShader: `attribute vec2 aQ, aGo; attribute vec3 aLook; uniform vec2 uAt; uniform float uSide, uAspect, uCrack; varying vec2 vShot, vGo; varying vec3 vLook;
          void main(){ vShot = (uAt + (aQ - .5) * vec2(uSide, -uSide)) / vec2(uAspect, 1.) + .5; vGo = aGo; vLook = vec3(smoothstep(aLook.x, aLook.x + .06, uCrack), aLook.yz); gl_Position = vec4(position.xy * position.z, 0., position.z); }`,
        // 每一塊玻璃看到的畫面偏一點、明暗差一點，靠光的那一側亮一點
        fragmentShader: `uniform sampler2D uShot; uniform float uHot; varying vec2 vShot, vGo; varying vec3 vLook;
          void main(){ float lit = vLook.y, k = vLook.x; vec3 c = texture2D(uShot, vShot + (vec2(lit, fract(lit * 7.3)) - .5) * .036 * k).rgb * mix(1., .62 + .7 * lit, k); c += vec3(.075, .066, .09) * k * lit * lit * (.55 + .45 * vLook.z) * (1. + uHot) + vec3(1., .94, .97) * vGo.y; gl_FragColor = vec4(c, vGo.x); }`,
      }),
      'art-pane',
      60,
    ),
    q = glass.material.uniforms;

  // 每一塊：第幾個點開始、中心、離裂開那一點多遠、四個亂數、每一個角與每一條邊
  let bits = [],
    spot = null,
    go = null;
  loadCracks().then(({ glass: shards }) => {
    if (!shards.length) return;
    const at = [],
      look = [],
      index = [];
    bits = shards.map(loop => {
      const from = at.length / 2,
        [cx, cy] = middle(loop),
        size = max(...loop.map(p => hypot(p[0] - cx, p[1] - cy))),
        r = [0, 0, 0, 0].map(() => Math.random());
      for (const [x, y] of loop) {
        at.push(x, y);
        look.push(far(cx, cy), r[0], -((x - cx) * LIGHT[0] + (y - cy) * LIGHT[1]) / size);
      }
      const flat = loop.map(p => new THREE.Vector2(p[0], p[1]));
      for (const tri of THREE.ShapeUtils.triangulateShape(flat, [])) index.push(...tri.map(i => i + from));
      return {
        from,
        cx,
        cy,
        r,
        far: far(cx, cy),
        ring: RINGS.findIndex(r => far(cx, cy) < r[0]),
        // 鬆動幾成：裂縫長過它之後就微微歪掉
        loose: 0,
        pts: loop.map(p => [p[0], p[1]]),
        fars: loop.map(p => far(p[0], p[1])),
        px: new Float32Array(loop.length * 2),
        // 每一條邊：往外射的主裂縫（1）先裂，繞圈的（0）最後才接上，接上就破；外框（2）不畫。亮度各差一點
        edges: loop.map((p, i) => [i, (i + 1) % loop.length, p[2], 0.6 + 0.4 * Math.random()]),
      };
    });
    spot = new THREE.BufferAttribute(new Float32Array((at.length / 2) * 3), 3).setUsage(THREE.DynamicDrawUsage);
    go = new THREE.BufferAttribute(new Float32Array(at.length), 2).setUsage(THREE.DynamicDrawUsage);
    shape.setAttribute('position', spot);
    shape.setAttribute('aGo', go);
    shape.setAttribute('aQ', new THREE.Float32BufferAttribute(at, 2));
    shape.setAttribute('aLook', new THREE.Float32BufferAttribute(look, 3));
    shape.setIndex(index);
  });

  let shot = null,
    want = 0,
    t = -1,
    step = 0,
    dark = 0,
    now = 0,
    ring = 0,
    canvas = null,
    on = {};
  const size = new THREE.Vector2(),
    from = new THREE.Vector3();
  // 存定住的那一格用的貼圖，要和畫面一樣大。手機變慢會自動降解析度，大小就變了：當下就重開並先拍一次。
  // 等到拔刀那一刻才重開，手機會卡 128 毫秒（第 12 場）
  const paper = renderer => {
    renderer.getDrawingBufferSize(size);
    if (shot && shot.image.width === size.x && shot.image.height === size.y) return;
    shot?.dispose();
    shot = new THREE.FramebufferTexture(size.x, size.y);
    shot.minFilter = shot.magFilter = THREE.LinearFilter;
    shot.generateMipmaps = false;
    q.uShot.value = shot;
    renderer.initTexture(shot);
    renderer.copyFramebufferToTexture(shot);
  };

  // 每一塊現在在哪裡、歪多少、翻到哪一面
  const place = () => {
    const side = q.uSide.value,
      aspect = q.uAspect.value,
      T = q.uT.value,
      { x: ox, y: oy } = q.uAt.value,
      W = lines.width,
      H = lines.height;
    for (const b of bits) {
      const [r0, r1, r2, r3] = b.r,
        // 掉下來幾秒了；s 是飛到哪裡，0 到 1
        age = max(0, T - RINGS[b.ring][1] - r3 * 0.05),
        s = age / FLY,
        lean = (r1 - 0.5) * 0.05 * b.loose,
        ax = (r0 - 0.5) * 10 * s,
        ay = (r2 - 0.5) * 10 * s,
        cx = ox + (b.cx - 0.5) * side,
        cy = oy - (b.cy - 0.5) * side,
        wx = b.cx - 0.5 + (r1 - 0.5) * 0.1,
        wy = 0.5 - b.cy + (r2 - 0.5) * 0.1,
        way = ((0.27 + 0.74 * r1) * s * (1.2 - b.far * 0.3)) / (hypot(wx, wy) || 1),
        X = cx + (r0 - 0.5) * 0.014 * b.loose + wx * way,
        Y = cy + (r2 - 0.5) * 0.014 * b.loose + wy * way - 0.7 * s * s,
        Z = (0.27 + 1.17 * r3) * s * max(0.3, 1 - b.far * 0.4);
      b.left = 1 - smooth((s - 0.45) / 0.55);
      // 破開的那一格全部閃一下，之後各自轉到正對光的時候才閃。一起亮的話，整個畫面會泛灰
      const glint =
        s <= 0 ? 0 : 0.3 * exp(-age * 45) + 0.6 * max(0, cos(ax + (r1 - 0.5) * 2.4) * cos(ay + (r3 - 0.5) * 2.4)) ** 40;
      for (let i = 0; i < b.pts.length; i++) {
        const lx = (b.pts[i][0] - b.cx) * side,
          ly = (b.cy - b.pts[i][1]) * side,
          x = lx * cos(lean) - ly * sin(lean),
          y = lx * sin(lean) + ly * cos(lean),
          w = max(0.12, 1.3 - Z - x * sin(ay) - y * sin(ax)) / 1.3,
          sx = (X + x * cos(ay)) / w,
          sy = (Y + y * cos(ax)) / w;
        b.px[i * 2] = sx * H + W / 2;
        b.px[i * 2 + 1] = H / 2 - sy * H;
        spot.setXYZ(b.from + i, (sx / aspect) * 2, sy * 2, w);
        go.setXY(b.from + i, b.left, glint);
      }
    }
    spot.needsUpdate = go.needsUpdate = true;
  };

  // 裂紋：每一塊畫自己的邊，往裡面長一點點。迎光的亮、背光的暗，兩塊併起來就是一條細而利的線
  const draw = () => {
    const R = q.uCrack.value,
      late = clamp((R - 1) * 4, 0, 1),
      flying = q.uT.value >= 0,
      // 全部飛起來之後只留迎光的邊：暗的邊會疊在別塊上面，看起來像線框
      shade = flying ? max(0, 1 - max(0, q.uT.value - RINGS.at(-1)[1]) * 14) : 1,
      // 剛裂開那一下亮一點、粗一點，馬上收細
      hot = q.uHot.value,
      wide = (f, k) =>
        mix(THICK, THIN, min(1, f * 1.15)) * k * (1 + 0.7 * hot) * lines.dpr * clamp(lines.height / lines.dpr / 800, 0.9, 1.5);
    const one = (b, i, j, k, shine) => {
      let ax = b.px[i * 2],
        ay = b.px[i * 2 + 1],
        bx = b.px[j * 2],
        by = b.px[j * 2 + 1],
        fa = b.fars[i],
        fb = b.fars[j];
      if (min(fa, fb) >= R) return;
      let wa = wide(fa, k),
        wb = wide(fb, k);
      // 裂到一半：停在裂到的地方，收成尖的
      const cut = (R - fa) / (fb - fa);
      if (fb > R) [bx, by, wb] = [mix(ax, bx, cut), mix(ay, by, cut), 0];
      else if (fa > R) [ax, ay, wa] = [mix(ax, bx, cut), mix(ay, by, cut), 0];
      const dx = bx - ax,
        dy = by - ay,
        n = hypot(dx, dy);
      if (n < 0.5) return;
      const nx = -dy / n,
        ny = dx / n,
        face = nx * LIGHT[0] + ny * LIGHT[1];
      lines.line(ax, ay, bx, by, wa, wb, nx, ny, face > 0 ? (0.32 + 0.68 * face + 0.3 * hot) * shine * b.left : -shade);
    };
    for (const b of bits) {
      if (b.left < 0.04) continue;
      for (const [i, j, kind, shine] of b.edges) {
        if (kind === 2 && !flying) continue;
        one(b, i, j, kind === 1 ? 1 : 0.8 * late, shine);
      }
    }
    lines.flush();
  };
  const stop = () => {
    t = -1;
    glass.visible = false;
    lines.close();
  };

  return {
    get ready() {
      return bits.length > 0;
    },
    // 載入時先拍一次、把圖層都開好：等到拔刀那一刻才做，會卡四分之一秒
    warm(renderer) {
      canvas = renderer.domElement;
      paper(renderer);
      lines.open(canvas);
      place();
      draw();
      lines.close();
    },
    // 出招時先把裂紋那層擺上去（還是空的），招式結束沒用到就收掉
    standby(yes = true) {
      if (this.busy || !canvas) return;
      // 出招途中才開「減少閃爍」，也要收得掉
      if (yes && !flash.calm) lines.open(canvas);
      else lines.close();
    },
    dark(k) {
      dark = flash.calm ? k * 0.6 : k;
    },
    // 立刻變成幾成黑，不慢慢來
    lift(k) {
      dark = now = flash.calm ? k * 0.6 : k;
    },
    // 減少閃爍：不碎，只把黑幕收掉
    shoot(events = {}) {
      on = events;
      if (bits.length && !flash.calm) want = 1;
      else {
        dark = 0;
        on.onBurst?.();
      }
    },
    get busy() {
      return want > 0 || t >= 0;
    },
    painted(renderer, camera) {
      if (!want) {
        if (t < 0 && shot) paper(renderer);
        return;
      }
      if (--want) return;
      paper(renderer);
      renderer.copyFramebufferToTexture(shot);
      const aspect = size.x / size.y;
      // 從兩把劍相碰的那一點裂開。太靠邊的話往中間收，兩側才都看得到裂紋
      from.copy(on.at ?? from.set(0, 0, 0)).project(camera);
      const x = clamp(from.x * 0.5, -0.22, 0.22) * aspect,
        y = clamp(from.y * 0.5, -0.16, 0.16);
      q.uAt.value.set(x, y);
      q.uAspect.value = aspect;
      q.uSide.value = 2 * max(aspect / 2 + Math.abs(x), 0.5 + Math.abs(y)) + 0.06;
      q.uCrack.value = 0;
      q.uT.value = -1;
      q.uHot.value = 0;
      t = step = ring = 0;
      for (const b of bits) b.loose = 0;
      lines.open(canvas ?? renderer.domElement);
      place();
      glass.visible = true;
      // 底下的畫面已經蓋住，黑幕直接收掉，破掉的時候才看得到後面
      dark = now = 0;
    },
    update(dt) {
      now += (dark - now) * ease(dark > now ? 22 : 12, dt);
      veil.visible = now > 0.01;
      veil.material.uniforms.uK.value = now;
      if (t < 0) return;
      t += dt;
      while (step < STEPS.length && t >= STEPS[step][0]) {
        q.uHot.value = 1;
        on.onCrack?.(step, STEPS.length);
        step++;
      }
      const reach = step ? STEPS[step - 1][1] : 0;
      q.uCrack.value += (reach - q.uCrack.value) * ease(34, dt);
      q.uHot.value = max(0, q.uHot.value - dt * 7);
      // 裂縫長過的那幾塊先微微歪掉；最後一段整片鬆動，縫裡透出後面的光
      for (const b of bits) b.loose += ((step === STEPS.length ? 1 : reach > b.far ? 0.4 : 0) - b.loose) * ease(20, dt);
      if (t >= BURST) {
        if (q.uT.value < 0) {
          q.uT.value = 0;
          on.onBurst?.();
        } else q.uT.value += dt;
        for (; ring < RINGS.length && q.uT.value >= RINGS[ring][1]; ring++) on.onShed?.(ring, RINGS.length);
      }
      if (t > BURST + RINGS.at(-1)[1] + FLY + 0.12) return stop();
      place();
      draw();
    },
    clear() {
      want = 0;
      dark = now = 0;
      veil.visible = false;
      stop();
    },
    dispose() {
      for (const o of [veil, glass]) {
        o.removeFromParent();
        o.material.dispose();
      }
      quad.dispose();
      shape.dispose();
      shot?.dispose();
      lines.dispose();
    },
  };
}
