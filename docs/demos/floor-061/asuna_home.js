// 第 61 层：亚丝娜的家（室内）——照原作设定集（Design Works）的室内设定画：客厅、厨房、卧室、梳妆角（2026-12-19 第 9 段）
// 盖在外面那栋「亚丝娜的家」二楼里面（map.js 摆位置）：窗户开的洞看出去就是真的赛尔姆堡；外墙是单面的，从里面看不到
// 座标：原点＝房子中心、地板高度；x 往右、z 往前（-z 是有落地窗和阳台的那面），单位米；房子 9.8 × 9.8 m，室内墙往里缩 0.3 m
// 原作要点（只自己看参考图，图不放进项目）：
//   客厅：米白灰泥墙、左边一道拱形的弧顶线脚、白色石头壁炉（上面蓝花瓶、红色香水瓶、小相框）、两张白色方扶手椅 + 小圆木桌、
//         绿色地毯白色锯齿边、方木餐桌 + 两把高背木椅、拱顶落地窗（上面白色卷草花饰、白纱窗帘、外面铁栏杆阳台）、窗两边锥形壁灯、
//         落地灯（锥形灯罩）、深色木矮柜（绿白桌巾）、盆栽（小棕榈、开粉花的白盆）、墙上木架放相框、角落深绿色柜子、木地板
//   厨房：黑铁烤炉（圆拱炉门）+ 上面的抽油烟罩、深绿色下柜 + 深色台面、白瓷砖墙中间一条绿菱形花砖、木架放罐子、挂着的锅和勺、
//         中间一张长木桌、转角是红砖柱
//   卧室：木地板、天花板一根根木梁、四柱木床、四扇雕花百叶门的大衣柜、窗 + 窗帘、床头小灯、墙上小画框
//   梳妆角：五斗柜（弯脚）、三面镜梳妆台 + 小凳子、墙上三个小画框、木门
export function buildAsunaHome(THREE) {
  const group = new THREE.Group();
  const H = 3.4;                 // 天花板高
  const X0 = -4.6, X1 = 4.6, Z0 = -4.6, Z1 = 4.6, T = 0.16;   // 室内范围、墙厚
  const XK = 1.4, ZB = 1.2;      // 客厅 | 厨房 的分界 x；客厅 / 厨房 | 卧室 / 梳妆角 的分界 z
  const colliders = [];          // 走路挡住的长方形（本地 x0, z0, x1, z1）
  const C = (hex) => new THREE.Color(hex);
  // ---- 贴图（画布画的）----
  const canvasTex = (w, h, draw, rep = [1, 1]) => {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.anisotropy = 4;
    return t;
  };
  let seed = 6108; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const planks = canvasTex(256, 256, (g, w, h) => {   // 木地板：一条条木板、颜色深浅不一
    for (let i = 0; i < 8; i++) {
      for (let y = -rnd() * 128; y < h; y += 96 + rnd() * 64) {
        const k = 0.85 + rnd() * 0.25; g.fillStyle = `rgb(${138 * k | 0},${90 * k | 0},${54 * k | 0})`; g.fillRect(i * 32, y, 32, 160);
        g.fillStyle = 'rgba(40,22,10,0.5)'; g.fillRect(i * 32, y, 32, 1.5);
      }
      g.fillStyle = 'rgba(40,22,10,0.55)'; g.fillRect(i * 32, 0, 1.5, h);
    }
  }, [3, 3]);
  const rugTex = canvasTex(512, 384, (g, w, h) => {   // 绿地毯：外面一条白边，里面一排小小的白三角（原作是细细一圈锯齿边）
    g.fillStyle = '#2F6B45'; g.fillRect(0, 0, w, h);
    const e = 10, b = 14, d = 9;   // 白边宽、三角底宽、三角高（像素）
    g.fillStyle = '#EDE8DA'; g.fillRect(0, 0, w, e); g.fillRect(0, h - e, w, e); g.fillRect(0, 0, e, h); g.fillRect(w - e, 0, e, h);
    g.beginPath();
    for (let p = e; p + b <= w - e; p += b) { g.moveTo(p, e); g.lineTo(p + b, e); g.lineTo(p + b / 2, e + d); g.moveTo(p, h - e); g.lineTo(p + b, h - e); g.lineTo(p + b / 2, h - e - d); }
    for (let p = e; p + b <= h - e; p += b) { g.moveTo(e, p); g.lineTo(e, p + b); g.lineTo(e + d, p + b / 2); g.moveTo(w - e, p); g.lineTo(w - e, p + b); g.lineTo(w - e - d, p + b / 2); }
    g.fill();
    g.strokeStyle = 'rgba(20,50,32,0.35)'; g.lineWidth = 2; g.strokeRect(e + d + 8, e + d + 8, w - 2 * (e + d + 8), h - 2 * (e + d + 8));   // 里面一圈暗线
  });
  const tileTex = canvasTex(256, 256, (g, w, h) => {   // 厨房墙：白方瓷砖，中间一排绿色菱形花砖
    g.fillStyle = '#B9B4AA'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      g.fillStyle = y === 3 ? '#E8EDE4' : '#F1EFE9'; g.fillRect(x * 32 + 1, y * 32 + 1, 30, 30);
      if (y === 3) { g.fillStyle = '#3F8A55'; g.beginPath(); g.moveTo(x * 32 + 16, y * 32 + 4); g.lineTo(x * 32 + 28, y * 32 + 16); g.lineTo(x * 32 + 16, y * 32 + 28); g.lineTo(x * 32 + 4, y * 32 + 16); g.fill(); }
    }
  }, [6, 1]);
  const brickTex = canvasTex(128, 256, (g, w, h) => {   // 转角红砖柱
    g.fillStyle = '#C9B9A0'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < 16; y++) { g.fillStyle = (y % 2 ? '#B0603E' : '#C27A4E'); g.fillRect(y % 2 ? 0 : 16, y * 16 + 1, 96, 14); }
  }, [1, 2]);
  const scrollTex = canvasTex(256, 128, (g, w, h) => {   // 落地窗上面半圆里的白色卷草花饰
    g.clearRect(0, 0, w, h); g.strokeStyle = '#F4EFE2'; g.lineWidth = 6; g.lineCap = 'round';
    for (const s of [-1, 1]) {
      g.beginPath(); g.moveTo(w / 2, 100); g.bezierCurveTo(w / 2 + s * 30, 40, w / 2 + s * 90, 40, w / 2 + s * 100, 80); g.stroke();
      g.beginPath(); g.arc(w / 2 + s * 100, 70, 12, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.moveTo(w / 2, 100); g.bezierCurveTo(w / 2 + s * 20, 70, w / 2 + s * 50, 110, w / 2 + s * 70, 100); g.stroke();
    }
    g.beginPath(); g.ellipse(w / 2, 96, 18, 10, 0, 0, Math.PI * 2); g.stroke();
  });
  // ---- 材质 ----
  const M = (o) => new THREE.MeshStandardMaterial({ roughness: 0.85, ...o });
  const mat = {
    plaster: M({ color: '#E9DFC9' }), ceil: M({ color: '#F2EBDC' }), trim: M({ color: '#D9CDB2' }),
    floor: M({ color: '#FFFFFF', map: planks, roughness: 0.6 }), darkWood: M({ color: '#56381F', roughness: 0.6 }), wood: M({ color: '#7E5232', roughness: 0.5 }),
    fabric: M({ color: '#F3F0E8', roughness: 0.95 }), rug: M({ color: '#FFFFFF', map: rugTex }), green: M({ color: '#2B5843', roughness: 0.55 }),
    stone: M({ color: '#ECE6DA', roughness: 0.7 }), iron: M({ color: '#2B2928', roughness: 0.5, metalness: 0.6 }), brass: M({ color: '#B89A5E', roughness: 0.4, metalness: 0.7 }),
    tile: M({ color: '#FFFFFF', map: tileTex, roughness: 0.35 }), brick: M({ color: '#FFFFFF', map: brickTex }), black: M({ color: '#151414', roughness: 0.9 }),
    leaf: M({ color: '#3F7A3B', roughness: 0.8 }), potW: M({ color: '#EEEAE0', roughness: 0.4 }), blue: M({ color: '#2549A8', roughness: 0.3 }), red: M({ color: '#C2384B', roughness: 0.3 }),
    pink: M({ color: '#E57B9A' }), steel: M({ color: '#B8BCC0', roughness: 0.3, metalness: 0.8 }), frame: M({ color: '#6E5434', roughness: 0.5 }), picture: M({ color: '#DCE5DE' }),
    sheet: M({ color: '#F4F1EA', roughness: 0.95 }), mirror: M({ color: '#C9D6E0', roughness: 0.05, metalness: 0.9 }),
    shade: M({ color: '#F6F0E2', emissive: '#FFE2B0', emissiveIntensity: 0.6, roughness: 0.9 }),
  };
  const curtainMat = new THREE.MeshStandardMaterial({ color: '#F6F3EC', transparent: true, opacity: 0.55, side: THREE.DoubleSide, roughness: 1, depthWrite: false });
  const scrollMat = new THREE.MeshStandardMaterial({ map: scrollTex, transparent: true, alphaTest: 0.3, roughness: 0.8 });
  // 室内灯光：不加真的灯（每加一盏，全城所有材质都要多算一盏），改成每个室内材质自己多发一点暖光（uRoom：白天 0.3、黄昏 0.45、夜里 0.55）
  const roomU = { uRoom: { value: 0.3 } };
  for (const mm of [...Object.values(mat), curtainMat]) {
    mm.onBeforeCompile = (sh) => {
      sh.uniforms.uRoom = roomU.uRoom;
      sh.fragmentShader = 'uniform float uRoom;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * uRoom * vec3(1.0, 0.86, 0.68);');
    };
    mm.customProgramCacheKey = () => 'asunaRoom';
  }
  // ---- 小工具：合并成每种材质一个网格（几百个小方块变十几次绘制）----
  const parts = new Map();   // material → [geometry]
  const add = (geo, m, x, y, z, ry = 0, rx = 0, rz = 0) => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (!parts.has(m)) parts.set(m, []); parts.get(m).push(g);
  };
  const box = (w, h, d, x, y, z, m, ry = 0) => add(new THREE.BoxGeometry(w, h, d), m, x, y + h / 2, z, ry);   // y＝底
  const cyl = (rt, rb, h, x, y, z, m, seg = 16) => add(new THREE.CylinderGeometry(rt, rb, h, seg), m, x, y + h / 2, z);
  const block = (x0, z0, x1, z1) => colliders.push([Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)]);
  // 墙：沿 x 或 z 的一道墙，gaps＝门窗洞 [起, 止, 洞底, 洞顶]（洞顶 ≥ H 就是通到天花板的门洞）
  function wall(axis, at, from, to, gaps = []) {
    const segs = []; let p = from;
    for (const [a, b, lo, hi] of [...gaps].sort((u, v) => u[0] - v[0])) {
      if (a > p) segs.push([p, a, 0, H]);
      if (lo > 0) segs.push([a, b, 0, lo]);       // 窗台下面那段
      if (hi < H) segs.push([a, b, hi, H]);       // 门窗上面那段
      p = b;
    }
    if (p < to) segs.push([p, to, 0, H]);
    for (const [a, b, lo, hi] of segs) {
      const len = b - a, mid = (a + b) / 2;
      if (axis === 'x') box(len, hi - lo, T, mid, lo, at, mat.plaster); else box(T, hi - lo, len, at, lo, mid, mat.plaster);
      if (lo === 0) { if (axis === 'x') block(a, at - T, b, at + T); else block(at - T, a, at + T, b); }
    }
    // 踢脚板（门洞那段不放）
    let q = from;
    for (const [a, b, lo] of [...gaps].sort((u, v) => u[0] - v[0])) { if (lo === 0 && a > q) { kick(axis, at, q, a); } if (lo === 0) q = b; }
    if (q < to) kick(axis, at, q, to);
  }
  function kick(axis, at, a, b) { if (axis === 'x') box(b - a, 0.12, T + 0.04, (a + b) / 2, 0, at, mat.darkWood); else box(T + 0.04, 0.12, b - a, at, 0, (a + b) / 2, mat.darkWood); }
  // ---- 地板、天花板、墙 ----
  box(X1 - X0, 0.04, Z1 - Z0, 0, -0.04, 0, mat.floor);
  add(new THREE.PlaneGeometry(X1 - X0, Z1 - Z0).rotateX(Math.PI / 2), mat.ceil, 0, H, 0);
  // 外墙：客厅前面（-z）中间一扇拱顶落地窗；厨房前面一扇小窗；卧室左边（-x）一扇窗；梳妆角右边（+x）是进出的门
  const WIN = { x0: -2.4, x1: -0.6, top: 2.55 };   // 落地窗（拱顶另外做）
  wall('x', Z0, X0, X1, [[WIN.x0, WIN.x1, 0, WIN.top], [2.4, 3.6, 1.0, 2.2]]);
  wall('x', Z1, X0, X1, []);
  wall('z', X0, Z0, Z1, [[2.2, 3.6, 0.9, 2.3]]);
  wall('z', X1, Z0, Z1, [[2.6, 3.6, 0, 2.2]]);
  // 隔间墙：客厅 | 厨房（拱门洞）、上下两排之间（卧室门、梳妆角门）、卧室 | 梳妆角
  wall('z', XK, Z0, ZB, [[-1.6, -0.2, 0, 2.5]]);
  wall('x', ZB, X0, X1, [[-0.9, 0.1, 0, 2.2], [2.6, 3.5, 0, 2.2]]);
  wall('z', XK, ZB, Z1, []);
  // 客厅左边那片弯下来的弧形天花板（原作：左上角一大片弧顶，边上三层线脚）：四分之一圆筒，沿着左墙从前到客厅后墙
  const VR = 1.3, VL = ZB - Z0;
  add(new THREE.CylinderGeometry(VR, VR, VL, 16, 1, true, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(-1, -1, -1), mat.ceil, X0 + VR, H - VR, (Z0 + ZB) / 2);   // 三个轴都翻：弧在左上、面朝屋里
  for (let k = 0; k < 3; k++) {   // 弧顶前缘（窗那边）三道线脚
    add(new THREE.TorusGeometry(VR - 0.04 - k * 0.1, 0.035, 6, 20, Math.PI / 2).rotateY(Math.PI), mat.trim, X0 + VR, H - VR, Z0 + 0.12 + k * 0.09);
    box(0.08, 0.05, VL, X0 + VR + 0.04 + k * 0.1, H - 0.05, (Z0 + ZB) / 2, mat.trim);   // 弧顶跟平天花板交界的线脚
  }
  // 吊着的盆栽（原作：窗右边天花板吊下来一个藤编盆）
  box(0.01, 0.7, 0.01, (WIN.x1 + 1.0), H - 0.7, Z0 + 0.6, mat.iron);
  add(new THREE.SphereGeometry(0.18, 12, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat.wood, (WIN.x1 + 1.0), H - 0.7, Z0 + 0.6);
  for (let k = 0; k < 10; k++) add(new THREE.SphereGeometry(0.07, 6, 5), mat.leaf, (WIN.x1 + 1.0) + (rnd() - 0.5) * 0.3, H - 0.68 - rnd() * 0.25, Z0 + 0.6 + (rnd() - 0.5) * 0.3);
  // 天花板四周线脚
  for (const [x, z, w, d] of [[0, Z0 + 0.06, X1 - X0, 0.12], [0, ZB - 0.06, X1 - X0, 0.12], [X0 + 0.06, 0, 0.12, Z1 - Z0]]) box(w, 0.1, d, x, H - 0.1, z, mat.trim);
  // ---- 客厅 ----
  // 落地窗：两扇玻璃门的木框 + 上面半圆拱 + 卷草花饰 + 白纱窗帘；外面阳台铁栏杆
  const wx = (WIN.x0 + WIN.x1) / 2, ww = WIN.x1 - WIN.x0;
  for (const x of [WIN.x0, wx, WIN.x1]) box(0.06, WIN.top, 0.08, x, 0, Z0, mat.wood);
  for (const y of [0.9, 1.7]) box(ww, 0.05, 0.06, wx, y, Z0, mat.wood);
  box(ww + 0.2, 0.1, 0.2, wx, WIN.top, Z0 + 0.02, mat.trim);
  add(new THREE.TorusGeometry(ww / 2 + 0.05, 0.05, 6, 24, Math.PI), mat.trim, wx, WIN.top + 0.08, Z0 + 0.1);
  add(new THREE.CircleGeometry(ww / 2, 24, 0, Math.PI), scrollMat, wx, WIN.top + 0.08, Z0 + 0.09);
  for (const s of [-1, 1]) add(new THREE.PlaneGeometry(0.5, WIN.top - 0.1, 6, 1), curtainMat, wx + s * (ww / 2 - 0.1), (WIN.top - 0.1) / 2 + 0.05, Z0 + 0.2);   // 拉到两边（原作），中间 1.1 m 看得到外面
  box(ww + 0.4, 0.04, 0.04, wx, WIN.top - 0.02, Z0 + 0.22, mat.brass);   // 窗帘杆
  // 阳台：外面一块石板 + 铁栏杆（直条 + 上下两道横杆 + 中间一排小圈）
  box(ww + 1.2, 0.12, 1.0, wx, -0.12, Z0 - 0.8, mat.stone);
  for (let k = 0; k <= 16; k++) box(0.025, 0.95, 0.025, wx - (ww + 1.1) / 2 + (k / 16) * (ww + 1.1), 0, Z0 - 1.25, mat.iron);
  for (const y of [0.06, 0.95]) box(ww + 1.15, 0.04, 0.05, wx, y, Z0 - 1.25, mat.iron);
  for (let k = 0; k < 8; k++) add(new THREE.TorusGeometry(0.08, 0.012, 4, 12), mat.iron, wx - (ww + 0.9) / 2 + (k + 0.5) * ((ww + 0.9) / 8), 0.6, Z0 - 1.25);
  for (const s of [-1, 1]) box(0.04, 0.95, 1.0, wx + s * (ww + 1.15) / 2, 0, Z0 - 0.75, mat.iron);
  // 窗两边锥形壁灯
  for (const s of [-1, 1]) { add(new THREE.ConeGeometry(0.16, 0.3, 12, 1, true).rotateX(Math.PI), mat.shade, wx + s * (ww / 2 + 0.45), 2.3, Z0 + 0.2); box(0.04, 0.04, 0.2, wx + s * (ww / 2 + 0.45), 2.13, Z0 + 0.1, mat.brass); }
  // 餐桌 + 两把高背椅（窗前）
  const tx = wx + 0.1, tz = Z0 + 1.9;
  box(1.15, 0.05, 0.85, tx, 0.72, tz, mat.wood); box(1.05, 0.08, 0.75, tx, 0.64, tz, mat.darkWood);
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(0.07, 0.64, 0.07, tx + a * 0.5, 0, tz + b * 0.35, mat.darkWood);
  block(tx - 0.6, tz - 0.45, tx + 0.6, tz + 0.45);
  for (const s of [-1, 1]) {
    const cx = tx + s * 0.85;
    box(0.48, 0.06, 0.48, cx, 0.45, tz, mat.wood);
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(0.05, 0.45, 0.05, cx + a * 0.2, 0, tz + b * 0.2, mat.darkWood);
    box(0.06, 0.75, 0.46, cx + s * 0.22, 0.5, tz, mat.wood);   // 高椅背
    block(cx - 0.26, tz - 0.26, cx + 0.26, tz + 0.26);
  }
  // 壁炉（左墙）：白石头框、拱形炉口（黑）、炉台上的蓝花瓶 / 红香水瓶 / 小相框
  const fz = -1.1, fx = X0 + 0.25;
  box(0.4, 1.05, 1.5, fx, 0, fz, mat.stone); box(0.5, 0.08, 1.7, fx + 0.03, 1.05, fz, mat.stone);
  box(0.06, 0.62, 0.7, fx + 0.2, 0.06, fz, mat.black); add(new THREE.CircleGeometry(0.35, 16, 0, Math.PI), mat.black, fx + 0.231, 0.68, fz, Math.PI / 2);
  block(X0, fz - 0.85, fx + 0.3, fz + 0.85);
  cyl(0.04, 0.06, 0.28, fx, 1.13, fz + 0.3, mat.blue); add(new THREE.SphereGeometry(0.07, 10, 8), mat.blue, fx, 1.2, fz + 0.3);
  for (let k = 0; k < 4; k++) box(0.01, 0.35, 0.01, fx + (k - 1.5) * 0.015, 1.4, fz + 0.3, mat.leaf);
  add(new THREE.SphereGeometry(0.05, 10, 8), mat.red, fx, 1.18, fz - 0.4); cyl(0.01, 0.015, 0.08, fx, 1.22, fz - 0.4, mat.red);
  add(new THREE.SphereGeometry(0.045, 10, 8), mat.potW, fx, 1.17, fz - 0.25);
  box(0.03, 0.2, 0.16, fx + 0.05, 1.13, fz + 0.6, mat.frame, 0.2);
  // 两张白扶手椅 + 小圆木桌 + 绿地毯
  const rx = X0 + 1.9, rz = fz + 0.1;
  box(2.6, 0.012, 2.0, rx, 0, rz, mat.rug);
  for (const s of [-1, 1]) {
    const az = rz + s * 0.95;
    box(0.8, 0.42, 0.75, rx, 0, az, mat.fabric);                      // 座
    box(0.8, 0.45, 0.16, rx, 0.42, az + s * 0.3, mat.fabric);         // 背（朝外）
    for (const a of [-1, 1]) box(0.14, 0.62, 0.75, rx + a * 0.36, 0, az, mat.fabric);   // 扶手
    block(rx - 0.42, az - 0.4, rx + 0.42, az + 0.4);
  }
  cyl(0.34, 0.34, 0.04, rx, 0.46, rz, mat.wood, 24); cyl(0.05, 0.07, 0.46, rx, 0, rz, mat.darkWood);
  for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2; box(0.05, 0.4, 0.05, rx + Math.cos(a) * 0.22, 0, rz + Math.sin(a) * 0.22, mat.darkWood); }
  // 落地灯（锥形灯罩），壁炉旁边
  cyl(0.15, 0.17, 0.03, X0 + 0.5, 0, fz + 1.2, mat.brass); cyl(0.015, 0.015, 1.5, X0 + 0.5, 0, fz + 1.2, mat.brass);
  add(new THREE.ConeGeometry(0.2, 0.4, 14, 1, true).rotateX(Math.PI), mat.shade, X0 + 0.5, 1.7, fz + 1.2);
  // 深色木矮柜 + 绿白桌巾 + 盆栽（左前角）
  box(0.5, 0.85, 1.5, X0 + 0.3, 0, ZB - 1.0, mat.darkWood); box(0.52, 0.02, 1.0, X0 + 0.3, 0.85, ZB - 1.0, mat.green);
  block(X0, ZB - 1.8, X0 + 0.6, ZB - 0.2);
  cyl(0.14, 0.11, 0.2, X0 + 0.3, 0.87, ZB - 1.5, mat.potW);   // 开粉花的白盆
  for (let k = 0; k < 9; k++) add(new THREE.SphereGeometry(0.04, 6, 5), k % 3 ? mat.leaf : mat.pink, X0 + 0.3 + (rnd() - 0.5) * 0.22, 1.12 + rnd() * 0.06, ZB - 1.5 + (rnd() - 0.5) * 0.22);
  cyl(0.1, 0.12, 0.45, X0 + 0.3, 0.85, ZB - 0.6, mat.black);  // 黑高盆 + 长叶
  for (let k = 0; k < 10; k++) { const a = rnd() * Math.PI * 2; add(new THREE.BoxGeometry(0.02, 0.45, 0.05), mat.leaf, X0 + 0.3 + Math.cos(a) * 0.05, 1.45, ZB - 0.6 + Math.sin(a) * 0.05, a, Math.cos(a) * 0.5, Math.sin(a) * 0.5); }
  // 小棕榈（地上大盆）
  cyl(0.2, 0.16, 0.35, X0 + 1.0, 0, ZB - 0.45, mat.potW);
  cyl(0.03, 0.03, 1.0, X0 + 1.0, 0.35, ZB - 0.45, mat.wood);
  for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; add(new THREE.BoxGeometry(0.6, 0.015, 0.09), mat.leaf, X0 + 1.0 + Math.cos(a) * 0.28, 1.2 + rnd() * 0.3, ZB - 0.45 + Math.sin(a) * 0.28, -a, 0, -0.5); }
  block(X0 + 0.78, ZB - 0.67, X0 + 1.22, ZB - 0.23);
  // 墙上木架 + 相框
  box(0.25, 0.04, 1.6, X0 + 0.13, 1.9, ZB - 1.0, mat.wood);
  for (let k = 0; k < 2; k++) { box(0.03, 0.32, 0.24, X0 + 0.12, 1.94, ZB - 1.5 + k * 0.45, mat.frame); box(0.031, 0.26, 0.18, X0 + 0.125, 1.97, ZB - 1.5 + k * 0.45, mat.picture); }
  // 角落深绿柜子（客厅右前、厨房门旁）
  box(0.9, 0.95, 0.5, XK - 0.55, 0, Z0 + 0.3, mat.green); box(0.95, 0.04, 0.55, XK - 0.55, 0.95, Z0 + 0.3, mat.darkWood);
  block(XK - 1.0, Z0, XK - 0.1, Z0 + 0.55);
  cyl(0.08, 0.07, 0.14, XK - 0.55, 0.99, Z0 + 0.3, mat.potW); add(new THREE.SphereGeometry(0.1, 8, 6), mat.leaf, XK - 0.55, 1.18, Z0 + 0.3);
  // 客厅 | 厨房 拱门：门洞上面半圆
  add(new THREE.TorusGeometry(0.7, 0.06, 6, 20, Math.PI), mat.trim, XK, 2.5, -0.9, Math.PI / 2);
  // ---- 厨房 ----
  const KX = X1 - 0.35;
  // 黑铁烤炉（右墙）：方炉身 + 圆拱炉门 + 烟囱管 + 抽油烟罩
  box(0.7, 0.95, 0.9, KX - 0.05, 0, Z0 + 1.0, mat.iron); add(new THREE.CircleGeometry(0.3, 16, 0, Math.PI), mat.black, KX - 0.41, 0.55, Z0 + 1.0, -Math.PI / 2);
  box(0.02, 0.4, 0.6, KX - 0.41, 0.15, Z0 + 1.0, mat.black);
  cyl(0.08, 0.08, 1.4, KX + 0.05, 0.95, Z0 + 1.0, mat.iron);
  box(0.9, 0.5, 1.2, KX - 0.1, 2.3, Z0 + 1.0, mat.darkWood); box(0.6, 0.3, 0.9, KX - 0.05, 2.8, Z0 + 1.0, mat.darkWood);
  block(KX - 0.45, Z0 + 0.5, X1, Z0 + 1.5);
  // 深绿下柜 + 深色台面（前墙、右墙），白瓷砖墙
  box(XK + 0.2 - X1 + 0.0 + (X1 - XK) - 0.2, 0, 0, 0, 0, 0, mat.green);   // （占位，不显示）
  const cab = (x0, x1, z0, z1) => {
    box(x1 - x0, 0.85, z1 - z0, (x0 + x1) / 2, 0, (z0 + z1) / 2, mat.green);
    box(x1 - x0 + 0.04, 0.05, z1 - z0 + 0.04, (x0 + x1) / 2, 0.85, (z0 + z1) / 2, mat.black);
    block(x0, z0, x1, z1);
  };
  cab(XK + 0.1, X1, Z0, Z0 + 0.6);                 // 前墙下柜（中间有小窗）
  cab(X1 - 0.6, X1, Z0 + 1.55, ZB - 0.2);         // 右墙下柜
  for (let k = 0; k < 4; k++) box(0.012, 0.6, 0.4, XK + 0.45 + k * 0.7, 0.12, Z0 + 0.6, mat.darkWood);   // 柜门缝
  box(X1 - XK - 0.1, 0.9, 0.02, (XK + X1) / 2 + 0.05, 0.9, Z0 + T / 2 + 0.01, mat.tile);    // 前墙瓷砖
  box(0.02, 0.9, ZB - Z0 - 1.6, X1 - T / 2 - 0.01, 0.9, (Z0 + 1.55 + ZB - 0.2) / 2, mat.tile);
  // 水槽 + 水龙头
  box(0.5, 0.06, 0.4, XK + 1.2, 0.86, Z0 + 0.3, mat.steel); add(new THREE.TorusGeometry(0.1, 0.015, 6, 12, Math.PI), mat.steel, XK + 1.2, 1.02, Z0 + 0.12, 0, 0, 0);
  // 木架 + 罐子，挂着的锅和勺
  box(1.4, 0.04, 0.25, XK + 1.1, 1.85, Z0 + 0.13, mat.wood);
  for (let k = 0; k < 6; k++) cyl(0.06, 0.06, 0.14 + (k % 3) * 0.04, XK + 0.55 + k * 0.22, 1.89, Z0 + 0.13, k % 2 ? mat.potW : mat.steel, 10);
  box(0.03, 0.03, 1.2, X1 - 0.2, 1.75, Z0 + 2.4, mat.iron);
  for (let k = 0; k < 4; k++) { const z = Z0 + 1.9 + k * 0.3; add(new THREE.CylinderGeometry(0.12 + k * 0.02, 0.12 + k * 0.02, 0.03, 16).rotateZ(Math.PI / 2), mat.iron, X1 - 0.18, 1.4 - k * 0.05, z); box(0.02, 0.3, 0.02, X1 - 0.18, 1.45, z, mat.iron); }
  // 中间长木桌
  const kx = (XK + X1) / 2 - 0.2, kz = Z0 + 2.6;
  box(0.9, 0.06, 1.6, kx, 0.8, kz, mat.wood);
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(0.07, 0.8, 0.07, kx + a * 0.38, 0, kz + b * 0.72, mat.darkWood);
  block(kx - 0.45, kz - 0.8, kx + 0.45, kz + 0.8);
  cyl(0.15, 0.12, 0.12, kx, 0.86, kz - 0.3, mat.potW); for (let k = 0; k < 5; k++) add(new THREE.SphereGeometry(0.05, 8, 6), k % 2 ? mat.red : mat.leaf, kx + (rnd() - 0.5) * 0.14, 0.98, kz - 0.3 + (rnd() - 0.5) * 0.14);
  // 转角红砖柱（厨房拱门两边）
  for (const z of [-1.75, -0.05]) box(0.32, H, 0.32, XK + 0.08, 0, z, mat.brick);
  // ---- 卧室（左后）----
  // 木梁天花板
  for (let k = 0; k < 9; k++) box(0.14, 0.16, Z1 - ZB, X0 + 0.35 + k * ((XK - X0 - 0.7) / 8), H - 0.16, (ZB + Z1) / 2, mat.darkWood);
  // 四柱木床（靠左墙、床头朝左）
  const bx = X0 + 1.2, bz = (ZB + Z1) / 2 + 0.2;
  box(2.05, 0.35, 1.5, bx + 0.25, 0.15, bz, mat.darkWood); box(1.95, 0.2, 1.42, bx + 0.25, 0.5, bz, mat.sheet);
  box(0.5, 0.12, 1.3, bx - 0.5, 0.7, bz, mat.sheet);   // 枕头
  for (const [a, b] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) cyl(0.04, 0.05, a < 0 ? 1.3 : 0.95, bx + 0.25 + a * 1.0, 0, bz + b * 0.72, mat.darkWood, 8);
  box(0.06, 0.5, 1.45, bx - 0.75, 0.55, bz, mat.darkWood);   // 床头板
  block(bx - 0.8, bz - 0.78, bx + 1.3, bz + 0.78);
  // 床头小柜 + 小灯
  box(0.4, 0.55, 0.4, X0 + 0.3, 0, bz - 1.05, mat.darkWood); cyl(0.05, 0.07, 0.3, X0 + 0.3, 0.55, bz - 1.05, mat.brass);
  add(new THREE.SphereGeometry(0.14, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat.shade, X0 + 0.3, 0.85, bz - 1.05);
  block(X0, bz - 1.27, X0 + 0.52, bz - 0.83);
  // 大衣柜：四扇雕花百叶门（靠卧室右墙）
  const wx2 = XK - 0.4, wz2 = (ZB + Z1) / 2;
  box(0.6, 2.4, 2.0, wx2, 0, wz2, mat.darkWood);
  for (let k = 0; k < 4; k++) {
    box(0.02, 2.1, 0.44, wx2 - 0.31, 0.12, wz2 - 0.75 + k * 0.5, mat.wood);
    for (let j = 0; j < 12; j++) box(0.03, 0.03, 0.36, wx2 - 0.33, 0.35 + j * 0.15, wz2 - 0.75 + k * 0.5, mat.darkWood);
  }
  block(wx2 - 0.32, wz2 - 1.02, wx2 + 0.32, wz2 + 1.02);
  // 左墙窗：窗框 + 窗帘
  for (const z of [2.2, 2.9, 3.6]) box(0.08, 1.4, 0.06, X0, 0.9, z, mat.wood);
  box(0.08, 0.06, 1.4, X0, 1.6, 2.9, mat.wood);
  for (const s of [-1, 1]) add(new THREE.PlaneGeometry(0.5, 1.6, 4, 1).rotateY(Math.PI / 2), curtainMat, X0 + 0.15, 1.6, 2.9 + s * 0.75);   // 拉到两边
  // 墙上小画框
  box(0.03, 0.3, 0.25, XK - T / 2 - 0.02, 1.7, wz2 + 1.3, mat.frame);
  // ---- 梳妆角（右后）----
  // 五斗柜（弯脚）+ 小东西
  const dz = Z1 - 0.3;
  box(1.1, 0.7, 0.5, XK + 1.0, 0.15, dz, mat.wood);
  for (let k = 0; k < 3; k++) box(1.0, 0.012, 0.02, XK + 1.0, 0.35 + k * 0.2, dz - 0.26, mat.darkWood);
  for (const a of [-1, 1]) for (const b of [-1, 1]) box(0.06, 0.15, 0.06, XK + 1.0 + a * 0.5, 0, dz + b * 0.2, mat.darkWood);
  block(XK + 0.45, dz - 0.27, XK + 1.55, Z1);
  box(0.03, 0.18, 0.13, XK + 1.3, 0.85, dz, mat.frame, -0.3); cyl(0.05, 0.05, 0.1, XK + 0.8, 0.85, dz, mat.potW);
  // 三面镜梳妆台 + 小凳子
  const vx = X1 - 0.3, vz = ZB + 1.1;
  box(0.45, 0.72, 0.9, vx, 0, vz, mat.wood);
  box(0.04, 0.8, 0.45, vx + 0.18, 0.82, vz, mat.wood); box(0.02, 0.7, 0.38, vx + 0.15, 0.86, vz, mat.mirror);
  for (const s of [-1, 1]) { box(0.04, 0.6, 0.3, vx + 0.1, 0.86, vz + s * 0.42, mat.wood, s * 0.5); box(0.02, 0.5, 0.24, vx + 0.08, 0.9, vz + s * 0.4, mat.mirror, s * 0.5); }
  block(vx - 0.25, vz - 0.5, X1, vz + 0.5);
  cyl(0.16, 0.13, 0.42, vx - 0.55, 0, vz, mat.wood, 12); block(vx - 0.72, vz - 0.17, vx - 0.38, vz + 0.17);
  // 墙上三个小画框
  for (let k = 0; k < 3; k++) { box(0.2, 0.26, 0.03, XK + 0.6 + k * 0.32, 1.6, Z1 - T / 2 - 0.02, mat.frame); box(0.15, 0.2, 0.031, XK + 0.6 + k * 0.32, 1.63, Z1 - T / 2 - 0.025, mat.picture); }
  // 进出的门（右墙）：木门板（开着，贴着墙），门框
  box(0.05, 2.2, 0.08, X1, 0, 2.55, mat.trim); box(0.05, 2.2, 0.08, X1, 0, 3.65, mat.trim); box(0.05, 0.08, 1.18, X1, 2.2, 3.1, mat.trim);
  box(0.9, 2.1, 0.05, X1 - 0.5, 0, 3.66, mat.wood);   // 门板（开着，贴着墙）
  block(X1 - 0.95, 3.6, X1, 3.72);
  // 合并
  const meshes = [];
  for (const [m, list] of parts) {
    const g = mergeAll(list);
    const mesh = new THREE.Mesh(g, m); mesh.castShadow = false; mesh.receiveShadow = true;   // 接外墙的影子：屋里不会被太阳直接照到 mesh.matrixAutoUpdate = false;
    meshes.push(mesh); group.add(mesh);
  }
  return {
    group, meshes, colliders, H, roomU,
    bounds: [X0, Z0, X1, Z1],
    spawn: { x: X1 - 1.6, z: 3.1, dir: [-1, 0] },                // 进门后站的地方（门内 1.6 m），面朝屋里（本地 -x）
    exit: { x: X1 - 0.3, z: 3.1, r: 0.55 },                       // 走到门口这一圈就出去
    door: { x: X1, z: 3.1 },                                       // 门在本地的位置（外面按这个找门口）
    setTime(name) { roomU.uRoom.value = name === 'night' ? 0.55 : name === 'dusk' ? 0.45 : 0.3; },
  };
  // 几何合并（都已转成非索引、位置 + 法线 + uv）
  function mergeAll(list) {
    let n = 0; for (const g of list) n += g.attributes.position.count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
    let o = 0;
    for (const g of list) {
      pos.set(g.attributes.position.array, o * 3);
      if (g.attributes.normal) nor.set(g.attributes.normal.array, o * 3);
      uv.set(g.attributes.uv.array, o * 2);
      o += g.attributes.position.count;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    out.computeBoundingSphere();
    return out;
  }
}
