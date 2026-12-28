// MIT | ai_assisted: true | human_reviewed: true
// 《候鯨夜》樓層內的黃昏投影。只讀舞會播放時間，不改塔鐘、外緣與存檔。
// 星帆鯨依本層同名試讀設計，造型與動作皆在此生成，未移植其他樓層的模型。
import * as THREE from 'three';

const WATER = -4.6, DISTANCE = 118, WIDTH = 360, HEIGHT = 90;
const SUN_X = 16.5;
const { sin, cos, PI } = Math;
const { lerp, smoothstep } = THREE.MathUtils;

function canvas(width, height) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  return c.getContext('2d');
}

function colors(ctx) {
  const map = new THREE.CanvasTexture(ctx.canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

function gradient(g, ...stops) {
  for (const [position, color] of stops) g.addColorStop(position, color);
  return g;
}

function glow(c, x, y, r, color) {
  c.fillStyle = gradient(c.createRadialGradient(x, y, 0, x, y, r),
    [0, color], [1, color.slice(0, 7) + '00']);
  c.fillRect(x - r, y - r, r * 2, r * 2);
}

// 雲層只烘焙一次。由疏到密疊加數層長短不一的雜訊，再分別著色雲腹和受光面。
function cloudBanks(c, sunX, sunY, random) {
  const w = 1536, h = 384;
  const noise = canvas(w, h);
  for (let octave = 0; octave < 6; octave++) {
    const source = canvas(11 << octave, 7 << octave);
    const image = source.createImageData(source.canvas.width, source.canvas.height);
    const pixels = image.data;
    for (let i = 0; i < pixels.length; i += 4) {
      pixels[i] = random() * 255;
      pixels[i + 3] = 255;
    }
    source.putImageData(image, 0, 0);
    noise.globalAlpha = octave === 0 ? 1 : 0.4 * Math.pow(0.68, octave - 1);
    noise.drawImage(source.canvas, 0, 0, w, h);
  }
  const frame = noise.getImageData(0, 0, w, h);
  const field = frame.data;
  const layer = noise.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (x + w * y) * 4;
      const radius = Math.hypot(x - sunX / 2, y - sunY / 2);
      const high = smoothstep(y, 120, 339);
      const strength = field[i] + sin(y * .13 + sin(x * .024)) * 10;
      const rim = 1 - smoothstep(strength, 121, 145);
      const lit = smoothstep(field[i] - field[Math.min(i + w * 8, field.length - 4)], 0, 17);
      const facing = lerp(.05, .85, high) + .85 * rim + .3 * lit;
      const near = 1 - smoothstep(radius, 0, 260);
      const a = smoothstep(strength, 118, 144) * (.74 - near * .45) * (1 - smoothstep(y, 334, 374));
      layer.data[i] = 54 + 155 * facing + near * 90;
      layer.data[i + 1] = 55 + 63 * facing + near * 70;
      layer.data[i + 2] = 97 + 33 * facing;
      layer.data[i + 3] = a * 255;
    }
  }
  noise.putImageData(layer, 0, 0);
  c.drawImage(noise.canvas, 0, 0, c.canvas.width, c.canvas.height);
}

// 把遠山、雲隙與對岸的城燈保存在同一張天幕，水面依視線反射取樣。
function paintValley(random) {
  const w = 3072, h = 768, scale = w / WIDTH;
  const c = canvas(w, h);
  const x0 = w / 2 + SUN_X * scale, y0 = h - 11.7 * scale;
  c.fillStyle = gradient(c.createLinearGradient(0, 0, 0, h), [0, '#151f49'], [.27, '#363065'],
    [.47, '#755484'], [.63, '#b36182'], [.78, '#ee806e'], [.92, '#ffbd71'], [1, '#ffc680']);
  c.fillRect(0, 0, w, h);
  glow(c, x0, y0, 690, '#ffb06fce');
  for (let i = 0; i < 1300; i++) {
    const x = random() * w, y = 30 + random() * 505, size = .25 + random() ** 4 * 1.6;
    c.globalAlpha = (1 - y / 660) * (.52 + random() * .44);
    if (size > 1.6) glow(c, x, y, 8, '#ffeecabf');
    c.fillStyle = '#fff3da';
    c.fillRect(x - size / 2, y - size / 2, size, size);
    if (size > 1.74) {
      c.fillRect(x - .4, y - 5, .8, 10);
      c.fillRect(x - 3.1, y - .4, 6.2, .8);
    }
  }
  c.globalAlpha = 1;
  cloudBanks(c, x0, y0, random);
  glow(c, x0, y0, 310, '#ffba6be0');
  glow(c, x0, y0, 140, '#ffeaa2ed');
  c.beginPath();
  c.arc(x0, y0, 61, 0, PI * 2);
  c.fillStyle = gradient(c.createLinearGradient(0, y0 - 60, 0, y0 + 60), [0, '#fffbe2'], [1, '#ffec9c']);
  c.fill();
  for (let i = 0; i < 155; i++) {
    const x = x0 + (random() - .5) * 2000, y = y0 + (random() - .62) * 270;
    const l = 13 + random() ** 2 * 130;
    c.fillStyle = gradient(c.createLinearGradient(x - l, 0, x + l, 0),
      [0, '#ffce9100'], [.5, i % 3 ? '#ffe5b178' : '#e77d715f'], [1, '#ffce9100']);
    c.beginPath();
    c.ellipse(x, y, l, 1 + random() ** 4 * 4, .01, 0, PI * 2);
    c.fill();
  }

  // 分形稜線。越近的山脊越偏靛藍，谷底覆蓋一層薄霧。
  const ridges = [
    ['#b05d71', '#fdac77', 265, 50], ['#844b71', '#ed9a83', 202, 39],
    ['#633f66', '#b47681', 166, 23], ['#303058', '#825470', 102, 9]
  ];
  for (const [index, [peak, mist, amplitude, low]] of ridges.entries()) {
    const heights = new Float32Array(w + 1);
    function divide(a, b, displacement) {
      if (b - a <= 1) return;
      const mid = (a + b) >> 1;
      heights[mid] = (heights[a] + heights[b]) / 2 + (random() - .5) * displacement;
      divide(a, mid, displacement * .53);
      divide(mid, b, displacement * .53);
    }
    for (let x = 0; x <= w; x += 192) heights[x] = .24 + random() * .69;
    for (let x = 0; x < w; x += 192) divide(x, x + 192, .79);
    const levels = [];
    const shade = gradient(c.createLinearGradient(0, h - amplitude * .78, 0, h), [0, peak], [1, mist]);
    for (let x = 0; x < w; x++) {
      const falloff = smoothstep(Math.abs(x - x0), 0, 560);
      const level = Math.round(low + amplitude * (.04 + falloff) * Math.max(0, heights[x]));
      c.fillStyle = shade;
      c.fillRect(x, h - level, 1, level);
      levels.push(level);
      if (index === 3 && random() < .09) {
        const tower = 2 + random() ** 5 * 27;
        c.fillStyle = '#624769';
        c.fillRect(x, h - level - tower, 4, tower + 1);
        c.beginPath();
        c.moveTo(x - 1, h - level - tower);
        c.lineTo(x + 2, h - level - tower * 1.6);
        c.lineTo(x + 5, h - level - tower);
        c.fill();
      }
    }
    // 向陽的岩壁沿稜線畫三角切面。
    for (let x = 8; x < w - 8; x += 5) {
      const side = Math.sign(x0 - x);
      const a = levels[x], b = levels[x + side * 7];
      if (a < b + 2) continue;
      c.fillStyle = random() < .5 ? '#ffd4ac18' : '#ffc9a426';
      c.beginPath();
      c.moveTo(x, h - a);
      c.lineTo(x + side * 7, h - b);
      c.lineTo(x - side * 21, h - a * (.55 + .26 * random()));
      c.fill();
    }
    if (index < 3) glow(c, x0, y0 + 65, 198, '#ffdc942e');
  }
  for (let i = 0; i < 1000; i++) {
    const x = random() * w, y = h - random() * 10;
    if (random() > .8) glow(c, x, y, 6, '#ff9156cb');
    c.fillStyle = random() > .6 ? '#ffeab2' : '#f8a572';
    c.fillRect(x, y, 1 + random() * 2, 1 + random() * 2);
  }
  c.fillStyle = gradient(c.createLinearGradient(0, 0, 0, 90), [0, '#151f49'], [1, '#151f4900']);
  c.fillRect(0, 0, w, 90);
  return colors(c);
}

function lake(root, panorama, random) {
  // 弧形天幕繞至兩旁，直式廣角抬頭或斜看也能覆蓋整扇窗。
  const dome = grid(96, 4, (u, v) => {
    const angle = (u - .5) * WIDTH / DISTANCE;
    const h = v * 4;
    return [DISTANCE * sin(angle), WATER + h * HEIGHT, -DISTANCE * cos(angle), u, Math.min(h, 1)];
  });
  const backdrop = new THREE.Mesh(dome, new THREE.MeshBasicMaterial({ map: panorama }));
  root.add(backdrop);

  const field = new Uint8Array(256 * 256);
  for (let i = 0; i < field.length; i++) field[i] = random() * 256;
  const wave = new THREE.DataTexture(field, 256, 256, THREE.RedFormat);
  wave.colorSpace = THREE.NoColorSpace;
  wave.wrapS = wave.wrapT = THREE.RepeatWrapping;
  wave.minFilter = wave.magFilter = THREE.LinearFilter;
  wave.needsUpdate = true;
  const time = { value: 0 };
  const water = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { time, wave: { value: wave }, hills: { value: panorama } },
    vertexShader: `
      varying vec3 p;
      void main() {
        p = (modelMatrix * vec4(position,1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(p,1.);
      }`,
    fragmentShader: `
      uniform float time;
      uniform sampler2D wave, hills;
      varying vec3 p;
      void main() {
        vec3 ray = normalize(p - cameraPosition);
        ray.y = abs(ray.y);
        vec2 uv = p.xz * vec2(.004, .034);
        float a = texture2D(wave, uv + time * vec2(.003, -.006)).r;
        float b = texture2D(wave, uv * 1.91 + vec2(-time * .004, a * .004)).r;
        float ripple = a * .56 + b * .44 - .5;
        // 反射視線和天幕圓柱相交，即使走向兩側也對得上日落位置。
        float radius = ${DISTANCE.toFixed(1)};
        float rr = max(.0001, dot(ray.xz, ray.xz)), pr = dot(p.xz, ray.xz);
        vec3 hit = p + ray * (sqrt(max(0., pr * pr + rr * (radius * radius - dot(p.xz, p.xz)))) - pr) / rr;
        vec2 at = vec2(radius * atan(hit.x, -hit.z), hit.y - ${WATER});
        vec2 ref = at / vec2(${WIDTH.toFixed(1)}, ${HEIGHT.toFixed(1)}) + vec2(.5, 0.);
        ref += vec2(ripple * .028, ripple * (.19 + ray.y * 1.5));
        float sun = abs(at.x - ${SUN_X}) / (6. + ray.y * 22.);
        float glint = max(0., 1. - sun * .5 + ripple * 1.7);
        vec3 base = mix(vec3(.084,.068,.157), vec3(.012,.042,.115), smoothstep(.12,.46, ray.y));
        vec3 reflected = texture2D(hills, vec2(ref.x, abs(ref.y))).rgb;
        vec3 c = mix(base, reflected, .76 * exp(-4. * ray.y));
        c += vec3(1.,.45,.13) * (exp(-sun) * .46 + smoothstep(.96,1.5,glint)*1.15) * exp(-3.*ray.y);
        c += vec3(.4,.44,.7) * smoothstep(.25,.46,ripple) * .24;
        gl_FragColor = vec4(c, mix(.69, 1., smoothstep(.35, .44, ref.x) * (1. - smoothstep(.56, .65, ref.x))));
        #include <colorspace_fragment>
      }`
  });
  const lakeMesh = new THREE.Mesh(new THREE.PlaneGeometry(WIDTH, DISTANCE - 8).rotateX(-PI / 2), water);
  lakeMesh.position.set(0, WATER, -(DISTANCE + 8) / 2);
  lakeMesh.renderOrder = -20;
  root.add(lakeMesh);
  return time;
}

// 近岸尖塔、斜屋頂、燈窗與拱堤共用一份頂點色網格。每個塔樓的剖面由下往上。
function city(root, random) {
  const xyz = [], rgb = [], lamps = [];
  function face(a, b, c, d, paint, light = 1) {
    const tint = new THREE.Color(paint).multiplyScalar(light);
    // 向谷口的迎光邊較暖，牆基留一圈陰影。
    for (const p of [a, b, c, a, c, d]) {
      const high = p === c || p === d;
      const f = paint === lit ? 1 : high ? 1.18 : .56;
      xyz.push(...p);
      rgb.push(tint.r * f, tint.g * f, tint.b * f);
    }
  }
  const stone = '#4b3b58', tile = '#303555', brass = '#945952', lit = '#ffbd72';
  function tower(x, z, profile, sides, warmth = 1) {
    for (let k = 1; k < profile.length; k++) {
      const [y, r] = profile[k - 1], [top, cap, paint, windows] = profile[k];
      const ring = (angle, radius, h) => [x + radius * sin(angle), h, z + radius * cos(angle)];
      for (let i = 0; i < sides; i++) {
        const step = 2 * PI / sides, angle = step * i;
        const left = angle - step / 2, right = angle + step / 2;
        const sunlight = Math.max(0, -cos(angle) * .35 - Math.sign(x) * sin(angle));
        face(ring(left, r, y), ring(right, r, y), ring(right, cap, top), ring(left, cap, top),
          sunlight > .64 && paint === stone ? '#875061' : paint, (.75 + sunlight * .66) * warmth);
        if (!windows || cos(angle) < -.01) continue;
        const panel = (u, v) => ring(angle + step * u, r * cos(step / 2) * 1.027 / cos(step * u), lerp(y, top, v));
        for (let j = 0; j < windows; j++) {
          if (windows > 1 && random() < .41) continue;
          const bottom = (j + .22) / windows, sill = (j + .77) / windows;
          const radius = .10, arched = sill - .07 / windows, power = .68 + random() * .89;
          face(panel(-radius, bottom), panel(radius, bottom), panel(radius, arched), panel(-radius, arched), lit, power);
          const peak = panel(0, sill);
          face(panel(-radius, arched), panel(radius, arched), peak, peak, lit, power);
          if (power > .9) lamps.push(...panel(0, (bottom + sill) / 2));
        }
      }
    }
  }
  function spire(x, z, foot, r, height) {
    const cap = foot + height * .55;
    tower(x, z, [
      [foot, r], [cap, r, stone, 4], [cap + .18 * r, r * 1.24, brass],
      [cap + .38 * r, r * 1.24, tile], [cap + .55 * r, r * .88, brass],
      [cap + 1.68 * r, r * .88, stone, 1], [cap + 1.82 * r, r * 1.12, brass],
      [cap + 2.06 * r, r * 1.09, tile], [cap + 2.97 * r, r * .65, tile],
      [foot + height, .025, tile], [foot + height + .86, .008, lit]
    ], 8);
    for (const dx of [-.85, .85]) {
      tower(x + dx * r, z + .56 * r, [
        [cap - 2.6 * r, r * .24], [cap + .21 * r, r * .24, tile],
        [cap + .39 * r, r * .32, brass], [cap + 1.38 * r, r * .32, stone, 1],
        [cap + 2.75 * r, .012, tile]
      ], 5);
    }
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const x = side * [26, 34, 45][i] - i, z = [-70, -45, -86][i] + 2.9 * side * i;
      const foot = [-2.5, -1.4, 0][i], r = [9.7, 8.8, 13][i];
      tower(x, z, [[WATER, r + 1], [foot - .38, r, tile], [foot, r + .28, brass], [foot + .22, r, tile]], 14);
      for (let j = 0; j < 14; j++) {
        const angle = (j + .5) * PI / 14 - PI / 2;
        const base = [x + (r + .25) * sin(angle), z + (r + .25) * cos(angle)];
        tower(...base, [[WATER, .56], [foot + .3, .35, stone], [foot + .47, .48, brass],
          [foot + .63, .42, tile]], 4);
        lamps.push(base[0], foot + .72, base[1]);
      }
      for (let j = 0; j < 19; j++) {
        const angle = j * 2.4, off = Math.sqrt((j + .1) / 19);
        const dx = (r - .7) * off * cos(angle), dz = (r - .7) * off * sin(angle);
        const size = .98 + random() * .8, top = foot + (.8 + random() * 2 + (1 - off) * 4.3);
        const color = random() > .6 ? '#6b394f' : tile;
        tower(x + dx, z + dz, [[foot, size], [top, size, stone, 2],
          [top + .11, size * 1.19, brass], [top + .32, size * 1.19, tile],
          [top + 1.16 * size, .26, color], [top + 1.67 * size, .035, color]], 4, .91 + i * .2);
      }
      spire(x - 1, z - .85, foot, 1.41, [12.3, 16.2, 15.8][i] + side * .83);
      spire(x + 3.2 * side, z + .3, foot, 1.04, 10.75 - side * .87);
      spire(x - 4.2 * side, z + 2, foot, .86, 9.34 + side);
    }
    // 跨過外港的高架鋼拱。
    for (let i = 0; i < 6; i++) {
      const x = side * (17 + 4.65 * i), z = -57;
      const edge = (u, y) => [x + side * 4.65 * u, y, z];
      const arch = u => WATER + 3.55 * Math.sqrt(Math.max(0, 1 - (u * 2.16 - 1.08) ** 2));
      for (let j = 0; j < 10; j++) {
        const a = j / 10, b = (j + 1) / 10;
        face(edge(a, arch(a)), edge(b, arch(b)), edge(b, arch(b) + .12), edge(a, arch(a) + .12), brass);
        face(edge(a, arch(a) + .12), edge(b, arch(b) + .12), edge(b, -.26), edge(a, -.26), tile);
      }
      face(edge(0, -.26), edge(1, -.26), edge(1, -.17), edge(0, -.17), brass);
      lamps.push(x, 1.19, z + .27);
      tower(x, z, [[WATER, .45], [.03, .45, stone], [.28, .52, brass],
        [.94, .25, tile], [1.34, .25, lit], [1.82, .02, tile]], 5);
    }
  }
  promenade(tower, face, lamps);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, vertexColors: true,
    vertexShader: `
      varying vec3 paint, p;
      void main() {
        p = position;
        paint = color;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 paint, p;
      void main() {
        float row = p.y * 3.2;
        vec2 brick = fract(vec2(.9 * (p.x + p.z) + floor(row) * .5, row));
        float grout = smoothstep(.0,.12, min(brick.x,brick.y));
        vec3 wall = paint * (.83 + .17 * grout);
        float haze = smoothstep(38.,98.,-p.z) * .47;
        vec3 c = mix(wall, vec3(.29,.135,.183), haze);
        c += vec3(.054,.028,.031) * (1. - smoothstep(-4.,1.,p.y));
        gl_FragColor = vec4(c,1.);
        #include <colorspace_fragment>
      }`
  });
  root.add(new THREE.Mesh(geo, mat));
  const mirror = new THREE.Mesh(geo, mat);
  mirror.scale.y = -1;
  mirror.position.y = 2 * WATER;
  root.add(mirror);

  // 燈暈與塔頂小燈共用一次繪製，不逐扇窗加點光源。
  const flares = new THREE.BufferGeometry();
  flares.setAttribute('position', new THREE.Float32BufferAttribute(lamps, 3));
  root.add(new THREE.Points(flares, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      void main() {
        vec4 eye = modelViewMatrix * vec4(position, 1.);
        eye.z += .27;
        gl_Position = projectionMatrix * eye;
        gl_PointSize = clamp(1200. / -eye.z, 2., 38.);
      }`,
    fragmentShader: `
      void main() {
        float s = max(0., 1. - length(2. * gl_PointCoord - 1.));
        gl_FragColor = vec4(1.,.49,.14,.53 * s * s * s);
      }`
  })));
}


// 星降湖畔的觀潮廊。兩層拱跨沿岸彎向觀景亭，最靠近窗邊的屋簷
// 到遠岸間隔四十餘公尺。走到窗前時，遠塔會從亭柱間慢慢露出。
function promenade(tower, face, lamps) {
  const trim = '#c77747', lead = '#272c4c', blue = '#41415e';
  const flame = '#ffbd72';
  for (const side of [-1, 1]) {
    const front = -28 - 2.4 * side;
    const site = u => [side * (11.1 + .5 * side + 4.2 * u), front - 1.4 * u * u];
    for (let i = 0; i < 3; i++) {
      const at = (u, y, dz = 0) => {
        const [x, z] = site(i + u);
        return [x, y, z + dz];
      };
      const arch = u => WATER + .55 + 2.68 * Math.sqrt(Math.max(0, 1 - (u * 2.1 - 1.05) ** 2));
      for (let j = 0; j < 12; j++) {
        const a = j / 12, b = (j + 1) / 12;
        face(at(a, arch(a)), at(b, arch(b)), at(b, arch(b), -.8), at(a, arch(a), -.8), lead, .58);
        face(at(a, arch(a)), at(b, arch(b)), at(b, arch(b) + .1), at(a, arch(a) + .1), trim);
        face(at(a, arch(a) + .1), at(b, arch(b) + .1), at(b, -.51), at(a, -.51), blue);
        face(at(a, -.51), at(b, -.51), at(b, -.4), at(a, -.4), trim);
        face(at(a, -.4), at(b, -.4), at(b, -.4, -.8), at(a, -.4, -.8), lead);
        if (j % 2 === 0) {
          const [x, z] = site(i + a);
          tower(x, z, [[-.4,.045], [.08,.033,trim]], 4);
        }
      }
      face(at(0,.08), at(1,.08), at(1,.135), at(0,.135), trim);
    }
    for (let i = 0; i <= 3; i++) {
      const [x, z] = site(i);
      const scale = i === 0 ? 1 : i === 2 ? .62 : .35;
      const tiers = [
        [WATER, 1.36], [-2.6,1.18,lead], [-2.43,1.2,trim], [-.59,1.04,blue,1],
        [-.43,1.34,lead], [-.32,1.32,trim], [-.23,1.15,blue], [-.12,1.21,lead]
      ];
      tower(x, z, tiers.map(([y,r,...p])=>[y,r*scale,...p]), 10);
      if (i % 2) {
        tower(x, z, [[-.15,.24],[.45,.19,lead],[.53,.24,trim],[1,.17,flame],[1.33,.02,lead]], 6);
        lamps.push(x,.81,z+.18);
        continue;
      }
      // Across the water, the first red roof is Baicen's lantern pavilion.
      const pavilion=side===1 && i===0;
      const dome=pavilion?'#a83837':'#225071';
      const up = (side === 1 ? 2.48 : 1.94) * scale;
      for (let j = 0; j < 8; j++) {
        const a = (j + .5) * PI / 4;
        tower(x + .99 * scale * cos(a), z + .99 * scale * sin(a), [
          [-.15,.16*scale], [.23,.15*scale,trim], [up-.17,.087*scale,lead], [up,.19*scale,trim]
        ], 6);
      }
      tower(x, z, [
        [-.13,.51], [.34,.26,lead], [up * .54,.41,flame], [up * .77,.23,flame],
        [up,.038,trim],[up + .11,1.34,lead],[up + .21,1.39,trim],[up + .38,1.11,dome],
        [up + .68,1,dome],[up + 1,.86,dome],[up + 1.39,.53,dome],[up + 1.62,.21,dome],
        [up + 1.78,.28,trim],[up + 2.6,.023,lead],[up + 2.83,.012,flame]
      ].map(([y,r,...p])=>[y>up?up+(y-up)*scale:y,r*scale,...p]), 12);
      if(pavilion)for(let j=0;j<8;++j){
        const a=j*PI/4;
        const cx=x+1.23*sin(a),cz=z+1.23*cos(a);
        tower(cx,cz,[[up-.69,.042],[up-.48,.17,flame],[up-.24,.153,flame],
          [up-.19,.189,trim],[up+.09,.025,lead]],6,1.32);
        lamps.push(cx,up-.421,cz);
      }
      for (let j = 0; j < 4; j++) lamps.push(x, up * (.37 + .115 * j), z + .4 * scale);
      lamps.push(x, up + 2.78 * scale, z);
    }
  }
}

// 正反兩側共用一幅沿體軸展開的花紋。紋理由腹底、體側、背脊依序向上。
function skin(random) {
  const c = canvas(1536, 512);
  c.fillStyle = gradient(c.createLinearGradient(0, 0, 0, 512),
    [0, '#4396a8'], [.1, '#246087'], [.28, '#203765'], [.43, '#122548'],
    [.56, '#18436b'], [.69, '#4597ac'], [1, '#aedbd4']);
  c.fillRect(0, 0, 1536, 512);
  function stroke(path, paint, width) {
    c.strokeStyle = paint;
    c.lineWidth = width;
    c.stroke(new Path2D(path));
  }
  c.lineCap = 'round';
  c.fillStyle = gradient(c.createLinearGradient(0, 275, 0, 450),
    [0, '#93cbd4'], [.43, '#d7e6db'], [1, '#82a6bf']);
  c.fill(new Path2D('M0 300 Q150 330 445 312 C805 283 1150 425 1536 267 V512 H0Z'));
  for (let i = 0; i < 7; i++) {
    const d = i * 27;
    const path = 'M' + (395 + 55 * i) + ' ' + (331 + d) + ' C825 ' + (305 + d) +
      ' 1170 ' + (460 + d * 1.23) + ' 1536 ' + (275 + d * .84);
    stroke(path, '#edfbf47a', 9);
    stroke(path, '#2b567da8', 3.8);
  }
  c.fillStyle = gradient(c.createLinearGradient(0, 0, 1390, 0),
    [0, '#77ccce00'], [.43, '#81e4daea'], [.9, '#65b2cf26'], [1, '#fcf2b82f']);
  c.fill(new Path2D('M0 193 C440 206 767 42 1245 116 C786 66 444 245 0 193Z'));
  stroke('M0 224 C465 220 570 116 937 111', '#7ddcd580', 3.5);
  stroke('M325 200 Q774 77 1047 141', '#a3e6dd65', 2.4);
  for (let i = 0; i < 420; i++) {
    const u = random(), x = 140 + 991 * u;
    const y = 243 + 34 * sin(u * 7.3) + 98 * (random() + random() - 1);
    const r = 1 + (random() ** 4 * 8.1) * (.4 + sin(PI * u) * .7);
    if (r > 6) glow(c, x, y, 25, '#70eff466');
    c.beginPath();
    c.ellipse(x, y, r * 1.24, r, -.13, 0, 2 * PI);
    c.fillStyle = random() > .3 ? '#ecfff3ed' : '#89d5e0cb';
    c.fill();
  }
  for (let i = 0; i < 1700; i++) {
    c.fillStyle = '#a3d6ed24';
    c.beginPath();
    c.ellipse(random() * 1460, random() * 480, random() * 11, 1.2, -.08, 0, 2 * PI);
    c.fill();
  }
  stroke('M1257 286 Q1370 331 1536 264', '#101e3b', 8);
  stroke('M1284 299 Q1379 331 1536 269', '#ebe3bf87', 4);
  stroke('M1168 244 Q1198 223 1241 233', '#7abec399', 5);
  stroke('M1163 255 Q1207 283 1247 248', '#11192e', 9);
  glow(c, 1207, 254, 49, '#5ca8cd94');
  for (const [x, y, r, paint] of [
    [1207, 254, 21, '#101c36'], [1208, 254, 14, '#ffbf55'],
    [1211, 252, 9, '#181c30'], [1214, 246, 5, '#fffcdf']
  ]) {
    c.beginPath();
    c.arc(x, y, r, 0, 2 * PI);
    c.fillStyle = paint;
    c.fill();
  }
  return colors(c);
}

// 薄膜有漸薄的邊緣和自鰭根向末端展開的鰭條。兩面透光，保留身後的晚霞。
function sail(random) {
  const c = canvas(512, 512);
  c.fillStyle = gradient(c.createLinearGradient(0, 0, 0, 512),
    [0, '#fff1d6fa'], [.16, '#a9ece2d3'], [.52, '#5dc4d1a1'], [1, '#225e92f0']);
  c.fillRect(0, 0, 512, 512);
  for (let j = 0; j <= 8; j++) {
    const x = j * 64;
    c.fillStyle = gradient(c.createLinearGradient(x, 0, x + 64, 0),
      [0, '#ffffff31'], [.72, '#318dc126'], [1, '#1e568a5f']);
    c.fillRect(x, 0, 64, 512);
    c.fillStyle = '#d5fff1c2';
    c.fillRect(x - 2, 0, j === 0 || j === 8 ? 11 : 4, 512);
  }
  for (let i = 0; i < 135; i++) {
    c.fillStyle = '#efedc5a1';
    c.beginPath();
    c.arc(random() * 512, random() * 390, .7 + random() ** 4 * 4.2, 0, 2 * PI);
    c.fill();
  }
  return colors(c);
}

function grid(columns, rows, vertex) {
  const position = [], uv = [], color = [], indices = [];
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= columns; i++) {
      const u = i / columns, v = j / rows;
      const [x, y, z, s = u, t = v, tint] = vertex(u, v);
      position.push(x, y, z);
      uv.push(s, t);
      if (tint) color.push(tint.r, tint.g, tint.b);
      const k = j * (columns + 1) + i;
      if (i && j) indices.push(k - columns - 2, k - columns - 1, k, k, k - 1, k - columns - 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (color.length) g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  g.boundingSphere.radius += 1.6; // 預留鯨尾擺動與翼尖升降。
  return g;
}

// 體軸朝 +X。各剖面為體高半徑、體寬半徑、與脊椎的高度差。
function torso(distant) {
  const profile = new THREE.CatmullRomCurve3([
    [.05,.05,.06], [.21,.18,.07], [.29,.24,.08], [.43,.36,.07], [.64,.53,.02],
    [.86,.69,-.03], [1.04,.86,-.04], [1.15,.96,-.04], [1.22,1,-.03], [1.24,1.02,0],
    [1.2,1.01,.03], [1.1,.96,.03], [1.06,.94,.035], [.945,.82,.03], [.787,.66,.015],
    [.60,.46,.01], [.01,.01,0]
  ].map(p => new THREE.Vector3(...p)), false, 'catmullrom');
  return grid(distant ? 30 : 72, distant ? 16 : 44, (u, v) => {
    const section = profile.getPoint(u);
    const angle = 2 * PI * v - PI / 2;
    const x = -3.42 + 7.95 * (u + .68 * u ** 5 * (1 - u));
    const dorsal = Math.max(0, 1 - Math.abs(u - .307) * (u < .307 ? 40 : 10)) ** 2;
    const ridge = .52 * dorsal * Math.max(0, sin(angle)) ** 54;
    return [x - ridge * .34, section.z + section.x * sin(angle) + ridge,
      section.y * cos(angle), u, 1 - Math.abs(2 * v - 1)];
  });
}

function wing(side, distant) {
  return grid(distant ? 8 : 32, distant ? 9 : 24, (u, v) => {
    const leading = 1.98 - 1.56 * v - 3.51 * v * v;
    const trailing = -.19 - 3.9 * v + v * v;
    const bow = sin(v * PI);
    return [lerp(trailing, leading, u) + .09 * bow * sin(u * PI),
      -.13 - side * (v * (side < 0 ? 2.95 : 2.01) + .26 * bow * sin(u * PI)) - .42 * bow * u,
      side * (.63 + 2.89 * v + .19 * bow * u)];
  });
}

function fluke(side, calf, distant) {
  const dark = new THREE.Color('#10244b'), glint = new THREE.Color('#5fcfc8');
  const white = new THREE.Color('#f3f5e8');
  return grid(distant ? 4 : 12, distant ? 7 : 20, (u, v) => {
    const edge = .04 * sin(PI * v) * sin(PI * u);
    const leading = -2.75 - .28 * v - 1.63 * v * v;
    const trailing = -3.82 - 2.36 * v + 1.52 * v * v;
    const tint = dark.clone().lerp(glint, .04 + .85 * u ** 6 + .32 * sin(PI * v) ** 3);
    if (calf) tint.lerp(white, smoothstep(v + .21 * (1 - u), .57, .63));
    return [lerp(trailing, leading, u), .07 + edge - side * v * 1.15,
      side * (v * 1.49 + .08 * sin(PI * v)), u, v, tint];
  });
}


// 鯨尾的光塵以同一個脊椎波相作為起點。散開的顆粒逐漸下沉，
// 路徑取決於時間與鯨的姿態，不受幀率、暫停或鏡頭切換影響。
function stardust(group, wave, random) {
  const points = new THREE.BufferGeometry();
  const seeds = [];
  for (let i = 0; i < 128; i++) seeds.push(random(), random(), random());
  points.setAttribute('position', new THREE.Float32BufferAttribute(seeds, 3));
  points.boundingSphere = new THREE.Sphere(new THREE.Vector3(-6,0,0), 5.2);
  const dust = new THREE.ShaderMaterial({
    uniforms: { swim: wave }, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    vertexShader: `
      uniform float swim;
      varying float strength;
      varying float hue;
      void main() {
        float age = fract(position.x + swim * .33);
        float phi = swim - age * 3.03;
        float side = position.y < .5 ? -1. : 1.;
        float span = .5 + .5 * fract(position.y * 2.);
        float wind = sin(18. * position.z + 3. * age);
        vec3 p = vec3(-3.93 - .73*span, .07 - side * span*1.15, side*1.49*span);
        p.y += .92*sin(phi-3.1);
        p.z += .32*cos(phi-2.6);
        p.x -= age * (3.8 + 1.45 * position.z);
        p.y += age * (.58 * wind - .92 * age);
        p.z += age * (sin(phi + position.x * 9.) + .48 * side);
        vec4 eye = modelViewMatrix * vec4(p,1.);
        gl_Position = projectionMatrix * eye;
        float scale = length(modelMatrix[0].xyz);
        gl_PointSize = clamp((29. + 92. * pow(position.z, 5.))*scale / -eye.z, 1.2, 8.);
        strength = smoothstep(.0,.11,age) * (1.-smoothstep(.16,1.,age));
        hue = position.x;
      }`,
    fragmentShader: `
      varying float strength;
      varying float hue;
      void main() {
        float r = length(gl_PointCoord * 2. - 1.);
        vec3 tint = mix(vec3(.39,.91,1.),vec3(1.,.89,.59),smoothstep(.55,.86,hue));
        gl_FragColor = vec4(tint,strength * (.55 * (1.-smoothstep(.0,.36,r)) + .45 * (1.-smoothstep(.06,.94,r))));
      }`
  });
  group.add(new THREE.Points(points, dust));
}

// 每尾鯨獨立讀取波相。擺幅從腰部傳到尾尖，兩片帆鰭依翼展逐漸收攏。
function makeWhale(root, skinMap, sailMap, calf, distant, random) {
  const creatureGroup = new THREE.Group();
  creatureGroup.name = calf ? '白尾幼鯨' : distant ? '遠鯨' : '領航成鯨';
  root.add(creatureGroup);
  const wave = { value: 0 }, fold = { value: 0 };
  if (!distant) stardust(creatureGroup, wave, random);
  function animate(material, fin) {
    material.onBeforeCompile = shader => {
      shader.uniforms.swim = wave;
      shader.uniforms.tuck = fold;
      const deformation = fin ? `
        float side = sign(position.z);
        float span = smoothstep(0., 1., uv.y);
        float fold = tuck * span * (.68 + .32 * side);
        transformed.x -= fold * .73;
        transformed.y += side * fold * 1.65 + span * .73 * sin(swim - uv.y * 1.75 + .31 * side);
        transformed.z -= side * fold * 1.51;
        transformed.z += side * span * .29 * cos(swim - uv.y * 1.75);
        transformed.y += .17 * span * sin(swim * 1.53 + uv.x * 3.);
        finEye = (modelViewMatrix * vec4(transformed,1.)).xyz;
      ` : `
        float spine = clamp((.64 - position.x) * .19, 0., 1.);
        transformed.y += .92 * spine * spine * sin(swim - 3.1 * spine);
        transformed.z += .32 * spine * spine * cos(swim - 2.6 * spine);
      `;
      if (fin) {
        // 取變形後的鰭面朝向，傾斜或回捲時局部透光和反光隨之變化。
        shader.vertexShader = 'varying vec3 finEye;\n' + shader.vertexShader;
        shader.fragmentShader = 'varying vec3 finEye;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
          vec3 n = normalize(cross(dFdx(finEye), dFdy(finEye)));
          vec3 V = normalize(-finEye);
          float edge = pow(1.-abs(dot(n,V)), 2.);
          float gleam = pow(abs(dot(n,normalize(V+vec3(.12,.68,-.4)))),6.);
          outgoingLight *= vec3(.43,.57,.72) + vec3(.45,.47,.4) * abs(n.y);
          outgoingLight += vec3(.15,.47,.61)*edge + vec3(.54,.4,.18)*gleam;
          diffuseColor.a = min(1., diffuseColor.a + edge*.18);
          #include <opaque_fragment>
        `);
      }
      if (!fin && !distant) {
        const rim = material.vertexColors
          ? 'totalEmissiveRadiance += vec3(.97,.93,.87) * smoothstep(.53, .7, vColor.r);'
          : `float rim = 1. - abs(dot(normal,normalize(vViewPosition)));
             float lightSide = smoothstep(-.46,.71,normal.y);
             vec3 iridescence = mix(vec3(.06,.26,.48),vec3(1.,.62,.24),lightSide);
             totalEmissiveRadiance += iridescence*pow(rim, 4.)*.67;
             float spec = pow(max(0.,dot(normal,normalize(vec3(.04,.78,.58)))),35.);
             totalEmissiveRadiance += vec3(.53,.38,.22)*spec;`;
        shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>',
          '#include <emissivemap_fragment>\n' + rim);
      }
      shader.vertexShader = 'uniform float swim, tuck;\n' +
        shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + deformation);
    };
    material.customProgramCacheKey = () => fin ? 'starfin-sail' : 'starfin-body-' + distant;
    return material;
  }
  const coat = animate(new THREE.MeshStandardMaterial({
    map: skinMap, emissiveMap: skinMap, emissive: '#536a8c', roughness: .32, metalness: .12
  }), false);
  const lobes = animate(new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: .5, side: THREE.DoubleSide,
    emissive: distant ? '#34304c' : '#151d36'
  }), false);
  const membrane = animate(new THREE.MeshBasicMaterial({
    map: sailMap, transparent: true, side: THREE.DoubleSide, depthWrite: false, forceSinglePass: true
  }), true);
  const body = new THREE.Mesh(torso(distant), coat);
  body.name = '鯨身';
  creatureGroup.add(body);
  for (const side of [-1, 1]) {
    const tail = new THREE.Mesh(fluke(side, calf, distant), lobes);
    tail.name = '尾鰭';
    const fin = new THREE.Mesh(wing(side, distant), membrane);
    fin.name = '帆鰭';
    creatureGroup.add(tail, fin);
  }
  if (distant) {
    coat.emissiveMap = null;
    coat.emissive.set('#58476b');
    coat.color.set('#a497b9');
    membrane.color.set('#b598bc');
  }

  return function glide(angle, x, y, z, scale, bank, turn, tuck) {
    wave.value = angle;
    fold.value = tuck;
    creatureGroup.scale.setScalar(scale);
    creatureGroup.position.set(x + .44 * sin(angle * .43), y + .27 * sin(angle), z + .45 * cos(angle * .43));
    // 頭部緩轉，胸鰭帶著身體滾轉。軸向順序保留俯仰和縱向的前後差。
    const roll = .08 + .23 * cos(.67 * angle) + .11 * sin(angle);
    creatureGroup.rotation.set(roll, turn + .066 * sin(angle * .52), bank + .079 * cos(angle), 'YZX');
  };
}

export function createSky(scene) {
  // 讓每次走進舞廳看見同一幅山谷，且不更動其他模組的亂數種子。
  let seed = 54;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const root = new THREE.Group();
  root.name = '星降湖';
  scene.add(root);
  const panorama = paintValley(random);
  const waterTime = lake(root, panorama, random);
  city(root, random);
  const marks = skin(random), sails = sail(random);
  const adult = makeWhale(root, marks, sails, false, false, random);
  const calf = makeWhale(root, marks, sails, true, false, random);
  const followers = [0, 1].map(() => makeWhale(root, marks, sails, false, true));

  function update(t, phase = 0) {
    waterTime.value = t;
    const p = smoothstep(phase, 0, 1);
    const pass = sin(PI * p);
    // 沿兩條互相錯開的弧線掠過。換位時成鯨上升、轉向遠岸，
    // 幼鯨沿近岸下潛再浮起，與成鯨相差的高度和深度共同留出航道。
    const orbit = .37 * t - .76;
    const depth = sin(orbit), look = cos(orbit);
    adult(.94 * t, 1.43 - 7.42 * p - .41 * depth,
      6.59 - 1.22 * p + 1.24 * pass - .37 * depth, -20.87 - 8.51 * p + 2.85 * depth,
      1, .072 - .134 * p + .04 * look, -.14 - .43 * look + .56 * pass + .26 * p,
      .12 + .42 * p + .26 * pass);
    calf(1.24 * t + 1.1, -4.83 + 6.91 * p + .22 * depth,
      3.32 + 2.26 * p - 1.33 * pass + .22 * depth, -24.1 + 5.38 * p - 1.42 * depth,
      .61, .07 + .047 * p - .055 * look, .26 * look - .2 * pass - .12, .22 * (1 - p));
    followers[0](t * .83 + 4.1, -22 + 1.83 * sin(.23*t), 12.6, -43 + 3.8 * cos(.23*t), .94, .08, -.25 + .29*depth, .23);
    followers[1](t * .79 + 2.6, -14.2 + 2.6 * cos(.2*t), 15.1, -51 - 4*depth, .74, .11, -.13 - .22*look, .16);
  }

  function dispose() {
    root.removeFromParent();
    const resources = new Set([panorama, marks, sails]);
    root.traverse(child => {
      if (!child.isMesh && !child.isPoints) return;
      resources.add(child.geometry);
      resources.add(child.material);
      const texture = child.material.uniforms?.wave?.value;
      if (texture) resources.add(texture);
    });
    for (const resource of resources) resource.dispose();
  }
  update(0);
  return { update, dispose };
}

// The same migrating family passes the north gate before the ball.
export {makeWhale, skin, sail};
