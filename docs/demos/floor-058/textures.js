// Procedural high-res PBR textures (Normal, Bump, Roughness, ClockFace, StainedGlass, Seamless Noise)
export function createProceduralTextures(T) {
  let seed = 5801;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  function makeCanvas(size, fn) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    fn(c.getContext('2d'), size);
    return c;
  }

  // 1. 512x512 Seamless multi-octave noise (NoColorSpace)
  const noiseCanvas = makeCanvas(512, (ctx, n) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, n, n);
    for (let k = 8; k <= 256; k *= 2) {
      const sub = makeCanvas(k, (sctx, sn) => {
        const img = sctx.createImageData(sn, sn);
        for (let i = 0; i < img.data.length; i += 4) {
          img.data[i] = rnd() * 255;
          img.data[i + 1] = rnd() * 255;
          img.data[i + 2] = rnd() * 255;
          img.data[i + 3] = 255;
        }
        sctx.putImageData(img, 0, 0);
      });
      ctx.globalAlpha = k === 8 ? 0.85 : 0.28;
      ctx.drawImage(sub, 0, 0, n, n);
    }
  });
  const noiseField = new T.CanvasTexture(noiseCanvas);
  noiseField.colorSpace = T.NoColorSpace;
  noiseField.wrapS = noiseField.wrapT = T.RepeatWrapping;

  // 2. 512x512 Dressed Ashlar Marble Heightfield (brick seams + beveled edges + weathering + salt micro-crystals)
  const heightData = new Float32Array(512 * 512);
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      const row = Math.floor(y / 64);
      const ox = (x + (row % 2) * 64) % 128;
      const oy = y % 64;
      const edgeDistX = Math.min(ox, 128 - ox);
      const edgeDistY = Math.min(oy, 64 - oy);
      const edgeDist = Math.min(edgeDistX, edgeDistY);
      const seam = edgeDist < 3 ? -0.68 : edgeDist < 7 ? -0.22 * (1 - (edgeDist - 3) / 4) : 0.0;
      // Subtle per-block tonal height offset
      const blockHash = Math.sin((row * 17 + Math.floor((x + (row % 2) * 64) / 128) * 31) * 12.9898) * 0.08;
      const grain = (Math.sin(x * 0.17) * Math.cos(y * 0.19) + Math.sin((x + y) * 0.09) * 0.45) * 0.08;
      const saltPit = rnd() > 0.988 ? 0.26 : (rnd() - 0.5) * 0.09;
      heightData[y * 512 + x] = Math.max(0, Math.min(1, 0.72 + seam + blockHash + grain + saltPit));
    }
  }

  const normalCanvas = makeCanvas(512, (ctx, n) => {
    const img = ctx.createImageData(n, n);
    const strength = 3.2;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const xm = (x - 1 + n) % n;
        const xp = (x + 1) % n;
        const ym = (y - 1 + n) % n;
        const yp = (y + 1) % n;
        const dx = (heightData[y * n + xp] - heightData[y * n + xm]) * strength;
        const dy = (heightData[yp * n + x] - heightData[ym * n + x]) * strength;
        const len = Math.hypot(dx, dy, 1);
        const idx = (y * n + x) * 4;
        img.data[idx] = ((-dx / len) * 0.5 + 0.5) * 255;
        img.data[idx + 1] = ((-dy / len) * 0.5 + 0.5) * 255;
        img.data[idx + 2] = ((1 / len) * 0.5 + 0.5) * 255;
        img.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  });
  const stoneNormal = new T.CanvasTexture(normalCanvas);
  stoneNormal.colorSpace = T.NoColorSpace;
  stoneNormal.wrapS = stoneNormal.wrapT = T.RepeatWrapping;

  const bumpCanvas = makeCanvas(512, (ctx, n) => {
    const img = ctx.createImageData(n, n);
    for (let i = 0; i < n * n; i++) {
      const v = Math.floor(heightData[i] * 255);
      img.data[i * 4] = v;
      img.data[i * 4 + 1] = v;
      img.data[i * 4 + 2] = v;
      img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  });
  const stoneBump = new T.CanvasTexture(bumpCanvas);
  stoneBump.colorSpace = T.NoColorSpace;
  stoneBump.wrapS = stoneBump.wrapT = T.RepeatWrapping;

  const roughCanvas = makeCanvas(512, (ctx, n) => {
    const img = ctx.createImageData(n, n);
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const i = y * n + x;
        const dampPatch = 0.5 + 0.5 * Math.sin(x * 0.025 + Math.cos(y * 0.03) * 1.6);
        const h = heightData[i];
        // Seams stay rougher; worn stone faces reflect subtle tidal sheen
        const rVal = h < 0.45 ? 232 : Math.max(76, Math.min(220, Math.floor(178 - dampPatch * 68 + (0.75 - h) * 85)));
        img.data[i * 4] = rVal;
        img.data[i * 4 + 1] = rVal;
        img.data[i * 4 + 2] = rVal;
        img.data[i * 4 + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  });
  const stoneRoughness = new T.CanvasTexture(roughCanvas);
  stoneRoughness.colorSpace = T.NoColorSpace;
  stoneRoughness.wrapS = stoneRoughness.wrapT = T.RepeatWrapping;

  // 3. 512x512 Luminous Roman Numeral Clock Face (frozen at 11:58)
  const clockCanvas = makeCanvas(512, (ctx, n) => {
    const c = n / 2;
    ctx.fillStyle = '#182230';
    ctx.fillRect(0, 0, n, n);
    const grad = ctx.createRadialGradient(c, c, 20, c, c, 244);
    grad.addColorStop(0, '#2e435e');
    grad.addColorStop(0.74, '#1a2738');
    grad.addColorStop(0.95, '#c9a96e');
    grad.addColorStop(1, '#8c6d3b');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(c, c, 244, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#c9a96e';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(c, c, 215, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = 2;
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
      const r0 = i % 5 === 0 ? 196 : 206;
      ctx.beginPath();
      ctx.moveTo(c + Math.cos(a) * r0, c + Math.sin(a) * r0);
      ctx.lineTo(c + Math.cos(a) * 214, c + Math.sin(a) * 214);
      ctx.stroke();
    }

    const romans = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    ctx.fillStyle = '#ebe7df';
    ctx.font = 'bold 34px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
      ctx.fillText(romans[i], c + Math.cos(a) * 168, c + Math.sin(a) * 168);
    }
    // Frozen 11:58 hands
    ctx.strokeStyle = '#e6c88a';
    ctx.lineCap = 'round';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(c, c);
    ctx.lineTo(c - 18, c - 108);
    ctx.stroke();
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(c, c);
    ctx.lineTo(c - 32, c - 155);
    ctx.stroke();
  });
  const clockFaceTex = new T.CanvasTexture(clockCanvas);
  clockFaceTex.colorSpace = T.SRGBColorSpace;

  // 4. 512x512 Sea-Salt Ultramarine Stained Glass Texture (leaded rose-lattice mullions)
  const glassCanvas = makeCanvas(512, (ctx, n) => {
    ctx.fillStyle = '#1a4b84';
    ctx.fillRect(0, 0, n, n);
    const cols = ['#1a4b84', '#286aa8', '#4ca3dd', '#215896', '#6ebce8', '#1f548c'];
    for (let y = 0; y < n; y += 32) {
      for (let x = 0; x < n; x += 32) {
        ctx.fillStyle = cols[Math.floor(rnd() * cols.length)];
        ctx.fillRect(x + 2, y + 2, 28, 28);
        // Subtle inner highlight glint
        ctx.fillStyle = 'rgba(235, 231, 223, 0.14)';
        ctx.fillRect(x + 5, y + 5, 10, 10);
      }
    }
    // Dark lead came + thin brass inlay grid
    ctx.strokeStyle = '#26303c';
    ctx.lineWidth = 4;
    for (let i = 0; i <= n; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, n);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(n, i);
      ctx.stroke();
    }
    ctx.strokeStyle = '#c9a96e';
    ctx.lineWidth = 3;
    for (let i = 0; i <= n; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, n);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(n, i);
      ctx.stroke();
    }
  });
  const stainedGlassTex = new T.CanvasTexture(glassCanvas);
  stainedGlassTex.colorSpace = T.SRGBColorSpace;
  stainedGlassTex.wrapS = stainedGlassTex.wrapT = T.RepeatWrapping;

  return { noiseField, stoneNormal, stoneBump, stoneRoughness, clockFaceTex, stainedGlassTex };
}
