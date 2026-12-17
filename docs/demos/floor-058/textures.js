// Procedural high-res PBR textures (Normal, Roughness, ClockFace, StainedGlass, Seamless Noise)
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

  // 2. 512x512 Marble Tile Normal & Roughness maps (brick seams + wind erosion + salt micro-crystals)
  const heightData = new Float32Array(512 * 512);
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      const row = Math.floor(y / 64);
      const ox = (x + (row % 2) * 64) % 128;
      const oy = y % 64;
      const seam = ox < 3 || ox > 125 || oy < 3 || oy > 61 ? -0.55 : 0.0;
      const micro = (Math.sin(x * 0.17) * Math.cos(y * 0.19) + (rnd() - 0.5) * 0.35) * 0.12;
      heightData[y * 512 + x] = 0.7 + seam + micro;
    }
  }

  const normalCanvas = makeCanvas(512, (ctx, n) => {
    const img = ctx.createImageData(n, n);
    const strength = 2.6;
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
  stoneNormal.repeat.set(1, 1);

  const roughCanvas = makeCanvas(512, (ctx, n) => {
    const img = ctx.createImageData(n, n);
    for (let i = 0; i < n * n; i++) {
      const v = Math.max(90, Math.min(240, Math.floor((1.15 - heightData[i]) * 200)));
      img.data[i * 4] = v;
      img.data[i * 4 + 1] = v;
      img.data[i * 4 + 2] = v;
      img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  });
  const stoneRoughness = new T.CanvasTexture(roughCanvas);
  stoneRoughness.colorSpace = T.NoColorSpace;
  stoneRoughness.wrapS = stoneRoughness.wrapT = T.RepeatWrapping;

  // 3. 512x512 Luminous Roman Numeral Clock Face
  const clockCanvas = makeCanvas(512, (ctx, n) => {
    const c = n / 2;
    ctx.fillStyle = '#182230';
    ctx.fillRect(0, 0, n, n);
    const grad = ctx.createRadialGradient(c, c, 20, c, c, 240);
    grad.addColorStop(0, '#2a3c54');
    grad.addColorStop(0.78, '#1a2738');
    grad.addColorStop(1, '#c9a96e');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(c, c, 244, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#c9a96e';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(c, c, 215, 0, Math.PI * 2);
    ctx.stroke();

    const romans = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    ctx.fillStyle = '#ebe7df';
    ctx.font = 'bold 34px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
      ctx.fillText(romans[i], c + Math.cos(a) * 172, c + Math.sin(a) * 172);
    }
    // Frozen 11:58 hands
    ctx.strokeStyle = '#c9a96e';
    ctx.lineCap = 'round';
    ctx.lineWidth = 9;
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

  // 4. 512x512 Sea-Salt Ultramarine Stained Glass Texture
  const glassCanvas = makeCanvas(512, (ctx, n) => {
    ctx.fillStyle = '#1a4b84';
    ctx.fillRect(0, 0, n, n);
    const cols = ['#1a4b84', '#286aa8', '#4ca3dd', '#215896', '#72bfe8'];
    for (let y = 0; y < n; y += 32) {
      for (let x = 0; x < n; x += 32) {
        ctx.fillStyle = cols[Math.floor(rnd() * cols.length)];
        ctx.fillRect(x + 2, y + 2, 28, 28);
      }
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

  return { noiseField, stoneNormal, stoneRoughness, clockFaceTex, stainedGlassTex };
}
