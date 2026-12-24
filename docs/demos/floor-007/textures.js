// Canvas 程序化貼圖：0 KB 外部圖片，不踩輕量化紅線。
// 因果順序（研究 #298）：穩定座標 → 結構場 → 身份權重 → PBR 通道共用同一場。
function canvasTexture(THREE, size, draw, repeat = 1) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
// 確定性偽隨機，避免每次載入貼圖長不一樣。
function rng(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

export function makeTextures(THREE) {
  const plaster = canvasTexture(THREE, 256, (g, s) => {
    g.fillStyle = '#f7f1df'; g.fillRect(0, 0, s, s);
    const r = rng(7001);
    for (let i = 0; i < 5200; i++) {
      const v = 225 + Math.floor(r() * 28);
      g.fillStyle = `rgba(${v},${v - 12},${v - 42},${0.25 + r() * 0.4})`;
      g.fillRect(r() * s, r() * s, 1 + r() * 2, 1 + r() * 2);
    }
    g.strokeStyle = 'rgba(180,160,125,.18)';
    for (let i = 0; i < 14; i++) { g.beginPath(); g.moveTo(r() * s, 0); g.lineTo(r() * s, s); g.stroke(); }
  }, 2);

  const sand = canvasTexture(THREE, 256, (g, s) => {
    g.fillStyle = '#efe7d3'; // 冷白海濱沙（去沙漠黃）
    g.fillRect(0, 0, s, s);
    const r = rng(7002);
    for (let i = 0; i < 7000; i++) {
      g.fillStyle = r() > .5 ? 'rgba(196,180,150,.30)' : 'rgba(252,248,238,.42)';
      g.fillRect(r() * s, r() * s, 1.4, 1.4);
    }
    g.strokeStyle = 'rgba(176,164,140,.24)'; g.lineWidth = 2;
    for (let y = 8; y < s; y += 18) {
      g.beginPath();
      for (let x = 0; x <= s; x += 8) g.lineTo(x, y + Math.sin(x * .09 + y) * 3);
      g.stroke();
    }
  }, 10);

  const stone = canvasTexture(THREE, 256, (g, s) => {
    g.fillStyle = '#e8e0cf'; g.fillRect(0, 0, s, s);
    const r = rng(7003), cell = s / 4;
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      const v = 222 + Math.floor(r() * 22);
      g.fillStyle = `rgb(${v},${v - 10},${v - 34})`;
      g.fillRect(x * cell + 2, y * cell + 2, cell - 4, cell - 4);
    }
    g.strokeStyle = 'rgba(140,125,100,.55)'; g.lineWidth = 3;
    for (let i = 0; i <= 4; i++) {
      g.beginPath(); g.moveTo(i * cell, 0); g.lineTo(i * cell, s); g.stroke();
      g.beginPath(); g.moveTo(0, i * cell); g.lineTo(s, i * cell); g.stroke();
    }
  }, 6);

  // 聖托里尼立面：一張貼圖同時給藍門、拱窗、白框，省 draw call。
  const facade = canvasTexture(THREE, 256, (g, s) => {
    g.fillStyle = '#f8f2e2'; g.fillRect(0, 0, s, s);
    const r = rng(7004);
    for (let i = 0; i < 1600; i++) { g.fillStyle = 'rgba(215,198,165,.3)'; g.fillRect(r() * s, r() * s, 2, 2); }
    const arch = (x, y, w, h, fill) => {
      g.fillStyle = fill; g.beginPath();
      g.moveTo(x, y + h); g.lineTo(x, y + w / 2);
      g.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0);
      g.lineTo(x + w, y + h); g.closePath(); g.fill();
    };
    arch(28, 52, 44, 76, '#2456a6'); arch(106, 52, 44, 76, '#2d6db3'); arch(184, 52, 44, 76, '#2456a6');
    arch(34, 58, 32, 64, '#173d75'); arch(112, 58, 32, 64, '#9fd3e2'); arch(190, 58, 32, 64, '#173d75');
    arch(102, 150, 52, 106, '#2456a6'); arch(110, 158, 36, 98, '#12325f');
    g.fillStyle = '#ffd166'; g.beginPath(); g.arc(140, 208, 4, 0, 7); g.fill();
    g.fillStyle = 'rgba(183,93,67,.85)'; g.fillRect(18, 140, 60, 8); g.fillRect(178, 140, 60, 8);
  });

  const sea = canvasTexture(THREE, 256, (g, s) => {
    const grad = g.createLinearGradient(0, 0, 0, s);
    grad.addColorStop(0, '#35a7bd'); grad.addColorStop(1, '#1f7f9c');
    g.fillStyle = grad; g.fillRect(0, 0, s, s);
    const r = rng(7005);
    g.strokeStyle = 'rgba(230,250,255,.5)'; g.lineWidth = 2;
    for (let i = 0; i < 46; i++) {
      const y = r() * s, x = r() * s, w = 18 + r() * 46;
      g.beginPath();
      for (let dx = 0; dx <= w; dx += 6) g.lineTo(x + dx, y + Math.sin(dx * .35 + i) * 2.4);
      g.stroke();
    }
  }, 8);

  // 生活痕跡 atlas：一張 Canvas 畫 8 塊招牌／菜單／價格卡，零新增圖片檔。
  const signs = canvasTexture(THREE, 512, (g, s) => {
    const cards = [
      ['沃爾普塔賭場', 'VOLUPTA', '#173d75', '#ffd166'], ['鬥技場門票', '30 / 80 VC', '#a63d40', '#fff3d6'],
      ['巨蟹 vs 鬣犬', '賠率即情報', '#146c7e', '#ffffff'], ['海濱小吃', '椰子飲 12 VC', '#f7f1df', '#8a4526'],
      ['香料市集', '耐熱香料', '#7a4a8c', '#ffffff'], ['情報屋', 'Elias Vane在門前', '#243447', '#9fd3e2'],
      ['常夏旅店', '海景房', '#2456a6', '#ffffff'], ['籌碼兌換', '100 VC = 1', '#8a6847', '#fff3d6']
    ];
    cards.forEach(([title, sub, bg, fg], i) => {
      const x = (i % 4) * 128, y = Math.floor(i / 4) * 256;
      g.fillStyle = bg; g.fillRect(x, y, 128, 256);
      g.strokeStyle = fg; g.lineWidth = 5; g.strokeRect(x + 8, y + 8, 112, 240);
      g.fillStyle = fg; g.textAlign = 'center';
      g.font = 'bold 25px system-ui, sans-serif';
      [...title].forEach((ch, j) => g.fillText(ch, x + 64, y + 52 + j * 31));
      g.font = 'bold 15px system-ui, sans-serif'; g.fillText(sub, x + 64, y + 232);
    });
  });
  signs.repeat.set(1, 1);

  return { plaster, sand, stone, facade, sea, signs };
}
