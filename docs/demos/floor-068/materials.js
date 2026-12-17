// Original procedural masonry and leaded glass · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';

export function randomSource(seed) {
  return () => (seed = seed * 16807 % 2147483647) / 2147483647;
}

export function canvasMap(size, paint, color = true) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  paint(canvas.getContext('2d'), size);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = color ? T.SRGBColorSpace : T.NoColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function stoneSurface() {
  const random = randomSource(68);
  const bumpMap = canvasMap(512, (ctx, size) => {
    ctx.fillStyle = '#888';
    ctx.fillRect(0, 0, size, size);
    for (let cell = 64; cell >= 1; cell /= 2) {
      const layer = document.createElement('canvas');
      layer.width = layer.height = size / cell;
      const brush = layer.getContext('2d');
      for (let x = 0; x < layer.width; x++) {
        for (let y = 0; y < layer.height; y++) {
          brush.fillStyle = 'hsl(0,0%,' + random() * 100 + '%)';
          brush.fillRect(x, y, 1, 1);
        }
      }
      ctx.globalAlpha = cell === 1 ? 0.26 : 0.32;
      ctx.drawImage(layer, 0, 0, size, size);
    }
    ctx.strokeStyle = '#272727';
    ctx.globalAlpha = 0.55;
    for (let i = 0; i < 14; i++) {
      let x = random() * size;
      let y = random() * size;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let j = 0; j < 10; j++) {
        x += random() * 13;
        y += random() * 17 - 6;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    for (let i = 0; i < 350; i++) {
      ctx.fillStyle = i % 3 ? '#303030' : '#bdbdbd';
      ctx.fillRect(random() * size, random() * size, 1 + random() * 4, random() * 5);
    }
    ctx.globalAlpha = 0.7;
    ctx.strokeStyle = '#202020';
    ctx.lineWidth = 6;
    ctx.strokeRect(0, 0, size, size);
  }, false);
  const map = bumpMap.clone();
  map.colorSpace = T.SRGBColorSpace;
  map.needsUpdate = true;
  const stone = new T.MeshStandardMaterial({ map, bumpMap, bumpScale: 0.034, roughness: 0.86 });
  // World-space drifts cross the joints between individually instanced stones.
  stone.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vStonePosition;
        varying float vUp;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 stoneVertex = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          stoneVertex = instanceMatrix * stoneVertex;
        #endif
        vStonePosition = (modelMatrix * stoneVertex).xyz;
        vUp = inverseTransformDirection(transformedNormal, viewMatrix).y;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vStonePosition;
        varying float vUp;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 stoneUV = vStonePosition.xz + vStonePosition.y * vec2(0.32, 0.58);
        float weather = texture2D(bumpMap, fract(stoneUV * vec2(0.083, 0.12))).r;
        float salt = texture2D(bumpMap, fract(stoneUV * 0.34)).r;
        float exposure = smoothstep(-7.0, -0.4, vStonePosition.y);
        float drift = smoothstep(0.52, 0.67, 0.69 * weather + 0.31 * salt);
        float snow = drift * smoothstep(0.46, 0.93, vUp) * exposure;
        diffuseColor.rgb *= 0.58 + weather * 0.86;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.48, 0.51, 0.54) * salt, snow * 0.85);`);
  };
  return stone;
}

export function roseWindow() {
  const random = randomSource(19);
  return canvasMap(1024, (g, size) => {
    g.translate(size / 2, size / 2);
    g.fillStyle = '#132237';
    g.fillRect(-512, -512, size, size);
    const blue = ['#193853', '#416b77', '#24486a', '#202d47', '#537889', '#89adb2'];
    const gold = ['#b28c51', '#704834', '#c2a976'];
    function lead(fill, width = 6) {
      g.fillStyle = fill;
      g.fill();
      g.strokeStyle = '#172239';
      g.lineWidth = width;
      g.stroke();
    }
    for (const [radius, count, palette] of [[503, 96, gold], [476, 48, blue], [417, 48, gold], [394, 24, blue]]) {
      const step = 2 * Math.PI / count;
      for (let i = 0; i < count; i++) {
        g.beginPath();
        g.moveTo(0, 0);
        g.arc(0, 0, radius, 0, step);
        g.closePath();
        lead(palette[Math.floor(random() * palette.length)]);
        g.rotate(step);
      }
    }
    for (let i = 0; i < 12; i++) {
      for (const [r, width, tint] of [[398, 103, '#b5996c'], [375, 87, blue[i % 3]], [303, 52, '#6696a7'], [252, 29, '#203551']]) {
        g.beginPath();
        g.moveTo(0, 0);
        g.bezierCurveTo(220, -width, r - 48, -width, r, 0);
        g.bezierCurveTo(r - 48, width, 220, width, 0, 0);
        lead(tint);
      }
      g.beginPath();
      g.arc(444, 0, 21, 0, 2 * Math.PI);
      lead('#e8cb89');
      g.rotate(Math.PI / 6);
    }
    for (const [r, color] of [[119, '#e4bc77'], [99, '#237388'], [66, '#1d3552'], [41, '#ffe39c']]) {
      g.beginPath();
      g.arc(0, 0, r, 0, 2 * Math.PI);
      lead(color);
    }
    for (let i = 0; i < 18000; i++) {
      g.fillStyle = random() > 0.5 ? '#fce1a82b' : '#16263626';
      g.fillRect(random() * size - 512, random() * size - 512, random() * 6, 2);
    }
    // The same fracture is visible from the pews and from the roof.
    for (let i = 0; i < 9; i++) {
      g.rotate(random() * 1.3);
      g.beginPath();
      g.moveTo(500, 0);
      const length = 2 + random() * 8;
      for (let k = 0; k < length; k++) g.lineTo(486 - k * 43, random() * 84 - 42);
      g.strokeStyle = '#121822';
      g.lineWidth = 7;
      g.stroke();
      g.strokeStyle = '#e6cca46b';
      g.lineWidth = 1.4;
      g.stroke();
    }
  });
}

export function skyMap() {
  return canvasMap(1024, (g, size) => {
    const gradient = g.createLinearGradient(0, 0, 0, size);
    for (const [stop, color] of [[0,'#10141f'],[0.39,'#232a36'],[0.45,'#4f393d'],[0.48,'#ac4b39'],[0.5,'#d77c55'],[0.54,'#523639'],[0.65,'#232733'],[1,'#171922']]) {
      gradient.addColorStop(stop, color);
    }
    g.fillStyle = gradient;
    g.fillRect(0, 0, size, size);
    const random = randomSource(51);
    for (let i = 0; i < 680; i++) {
      g.fillStyle = i % 5 ? '#1e1c2966' : '#ffc38e1a';
      g.beginPath();
      g.ellipse(random() * size, 340 + random() * 174, random() * 78, random() * 5, -0.05, 0, 2 * Math.PI);
      g.fill();
    }
  });
}
