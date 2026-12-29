// confloor.js — 第 61 层 針葉島的林地（2026-12-27 整座重做）：接在地面那支着色器里（map.js 的 addGroundDetail），不另外多一支材质
//   textures/cn_floor.webp（isle_src/bake/con_floor.py 先算好，一格 0.34 米）：R＝松针有多厚、G＝青苔和草、B＝踩实的土路、A＝看得到几成天空（山壁、树冠、树干脚、木屋底下都算进去）
//   贴图只说「这里大概是什么」，边在哪里由着色器照草皮的高低去切，所以走近看是一根根松针压着青苔，不是糊糊的一片
import * as THREE from 'three';

const X0 = 732, Z0 = -414, W = 348, f = (v) => Number(v).toFixed(1);
const blank = () => { const t = new THREE.DataTexture(new Uint8Array([120, 90, 0, 200]), 1, 1); t.needsUpdate = true; return t; };
export const CON_FLOOR = {
  U: { u_cnF: { value: blank() } },
  DECL: `uniform sampler2D u_cnF; float cnS = 1.0, cnK = 0.0; bool cnI = false, cnA = false; vec4 cnT = vec4(0.0);`,
  // 紧接在 sdK（几成是沙）后面：林子里咖啡色的地不是沙
  PRE: `cnA = vTW.y > -1.0 && abs(vTW.x - ${f(X0 + W / 2)}) < ${f(W / 2 - 1)} && abs(vTW.z - ${f(Z0 + W / 2)}) < ${f(W / 2 - 1)}; cnI = cnA && vRock < 1.5 && vTW.y > 0.2;
if (cnI) { cnT = textureGrad(u_cnF, (vTW.xz - vec2(${f(X0)}, ${f(Z0)})) / ${f(W)}, dFdx(vTW.xz) / ${f(W)}, dFdy(vTW.xz) / ${f(W)}); sdK *= 1.0 - smoothstep(1.9, 2.8, vTW.y + 1.1 * (tNoise(vTW.xz * 0.45 + 3.0) - 0.5) + 0.7 * (tNoise(vTW.xz * 2.1) - 0.5)); }`,
  COLOR: `if (cnI) {
  float pc = fwidth(vTW.x) + fwidth(vTW.z), c1 = 1.0 - smoothstep(0.25, 1.1, pc), c3 = 1.0 - smoothstep(0.012, 0.06, pc); vec2 q = vTW.xz;
  cnK = (1.0 - rkE) * (1.0 - tPk) * (1.0 - sdK * (1.0 - step(2.8, vTW.y))) * smoothstep(1.6, 2.9, vTW.y + 1.1 * (tNoise(q * 0.45 + 3.0) - 0.5) + 0.7 * (tNoise(q * 2.1) - 0.5));
  if (cnK > 0.01) {
    mat2 r2 = mat2(0.62, -0.785, 0.785, 0.62); vec4 ta = textureGrad(uTurf, q / 1.55, sdx / 1.55, sdy / 1.55), tb = textureGrad(uTurf, r2 * q / 0.94 + 0.31, r2 * sdx / 0.94, r2 * sdy / 0.94); float mx = smoothstep(0.35, 0.65, tNoise(q * 1.3 + 9.0)), hN = mix(ta.x, tb.x, mx), n1 = tNoise(q * 0.62 + 3.0), n2 = tNoise(q * 2.7 + 21.0), n3 = tNoise(q * 9.0 + 5.0);
    // 松针：旧的灰褐、新掉的橘褐，一片一片深浅；中间夹一点碎枝和松果
    vec3 nd = mix(vec3(0.074, 0.046, 0.028), vec3(0.205, 0.116, 0.056), clamp(0.55 * n1 + 0.45 * n2 + 0.35 * (n3 - 0.5), 0.0, 1.0)) * mix(1.0, 0.3 + 1.75 * hN, c3 * 0.85 + 0.15);
    { vec2 cq = r2 * q * 1.7, ci = floor(cq), cf = fract(cq) - 0.5; float h = tHash(ci), h2 = tHash(ci + 41.0); cf -= (vec2(h, h2) - 0.5) * 0.6; float an = h * 6.283; cf = mat2(cos(an), -sin(an), sin(an), cos(an)) * cf; float tw = step(0.62, h2) * (1.0 - smoothstep(0.008, 0.02, abs(cf.y + 0.05 * sin(cf.x * 9.0)))) * step(abs(cf.x), 0.16 + 0.2 * h) * c3; nd = mix(nd, vec3(0.13, 0.105, 0.085) * (0.6 + 0.8 * n3), tw * 0.85); float pn = step(h2, 0.10) * (1.0 - smoothstep(0.028, 0.045, length(cf * vec2(0.8, 1.2)))) * c3; nd = mix(nd, vec3(0.12, 0.068, 0.036) * (0.45 + 1.1 * fract(cf.x * 95.0 + cf.y * 30.0)), pn); }
    // 青苔：树荫里是绒绒的一垫一垫；透光的地方是草（留着原来的草皮）
    float kg = cnT.g + (0.42 * (0.5 - hN) + 0.34 * (n2 - 0.5) + 0.2 * (n3 - 0.5)) * mix(0.35, 1.0, c1), gk = smoothstep(0.42, 0.56, kg), sun1 = smoothstep(0.5, 0.72, cnT.a);
    vec3 ms = mix(vec3(0.030, 0.048, 0.010), vec3(0.122, 0.158, 0.034), clamp(0.5 * n2 + 0.35 * n3 + 0.3 * hN, 0.0, 1.0)) * (0.72 + 0.5 * tNoise(q * 31.0) * c3); vec3 gr1 = mix(ms, diffuseColor.rgb * 0.92, sun1 * smoothstep(0.0, 0.02, grK));
    vec3 c = mix(nd, gr1, gk);
    // 路：踩得发亮的土，嵌着小石子；边上松针压过来
    float kd = smoothstep(0.42, 0.6, cnT.b + (0.3 * (n2 - 0.5) + 0.25 * (n3 - 0.5)) * c1); vec3 dt = mix(vec3(0.115, 0.084, 0.056), vec3(0.205, 0.158, 0.108), n1 * 0.6 + 0.4 * n3) * (0.86 + 0.28 * tNoise(q * 27.0)); { float pb = smoothstep(0.66, 0.8, tNoise(q * 19.0 + 3.0)) * c3; dt = mix(dt, vec3(0.26, 0.235, 0.2) * (0.7 + 0.5 * n3), pb * 0.7); } c = mix(c, dt, kd);
    grDay = c; grDry = max(grDry, cnK); diffuseColor.rgb = mix(diffuseColor.rgb, grNight(c), cnK);
    pvTn.xy += ((mix(ta.yz, tb.yz, mx) * 2.0 - 1.0) * mix(0.9, 0.35, kd) + vec2(tNoise(q * 2.7 + vec2(20.88, 21.0)) - n2, tNoise(q * 2.7 + vec2(21.0, 20.88)) - n2) * 1.6 * c1) * cnK;
  }
  cnS = mix(1.0, 0.16 + 1.12 * cnT.a, smoothstep(1.2, 3.5, vTW.y));
}`,
  LIGHT: `if (cnA) { reflectedLight.indirectDiffuse *= cnS; reflectedLight.indirectSpecular *= cnS; }`,
  // 岩石：插在 mtmat.js 的 COLOR 最后面（hookcon.py ⑧）
  ROCK: `  if (cnA) {   // 針葉島的岩石（2026-12-27）：站近了细裂纹收一半（不然大石头像揉皱的纸）、橘黄的地衣淡一点；背阴的、朝天的地方一层绒绒的青苔
    float sK = 0.6 * (1.0 - smoothstep(0.02, 0.14, pxM)), ck0 = 1.0 - mtDo; rk *= mix(1.0, 1.0 / mix(0.4, 1.0, smoothstep(0.05, 0.75, mtDo)), 0.8 * sK); dn *= 1.0 - 0.8 * sK; mtDo = mix(mtDo, 1.0, 0.75 * sK);
    float og = clamp(2.2 * (rk.r - 1.35 * rk.b) / max(rk.r, 0.001), 0.0, 1.0); rk = mix(rk, vec3(0.97, 1.0, 0.88) * dot(rk, vec3(0.36, 0.5, 0.14)), 0.65 * og * (1.0 - gr));
    if (vRock > 4.5) { float cA = (vColor.r - 0.270588) * 3.69565, wF = clamp(vRock - 5.0, 0.0, 1.0); rk *= 1.0 + 0.55 * cA; mtDo *= 1.0 + cA; if (wF > 0.01) { wF *= 1.0 - 0.7 * gr; rk *= mix(vec3(1.0), vec3(0.40, 0.43, 0.44), wF); mtWet = 0.8 * wF; } }   // conrock.js：顶点颜色＝凹处多暗（69/255＝不变）、6＝瀑布旁边湿的
    vec4 cm = textureGrad(u_cnF, (vTW.xz - vec2(${f(X0)}, ${f(Z0)})) / ${f(W)}, mtDx.xz / ${f(W)}, mtDy.xz / ${f(W)}); float m1 = tNoise(vTW.xz * 0.42 + vTW.y * vec2(0.31, 0.23) + 7.0), m2 = tNoise(vTW.xz * 3.3 + vTW.y * vec2(2.1, 2.9)), m3 = tNoise(vTW.xz * 17.0 + vTW.y * vec2(13.0, 11.0)), nk = 1.0 - smoothstep(0.004, 0.03, pxM), m4 = mix(0.5, tNoise(vTW.xz * 63.0 + vTW.y * vec2(47.0, 53.0)), nk);
    float mo = smoothstep(0.52, 0.70, 0.10 + 0.34 * vn.y + 0.38 * (1.0 - cm.a) + 0.80 * (m1 - 0.5) + 0.46 * (m2 - 0.5) + 0.30 * (m3 - 0.5) + 0.16 * (m4 - 0.5) + 0.34 * ck0) * smoothstep(1.6, 4.2, vTW.y + 2.0 * (m2 - 0.5)) * (1.0 - gr);
    rk = mix(rk, mix(mix(vec3(0.018, 0.029, 0.007), vec3(0.092, 0.116, 0.030), clamp(0.3 * m2 + 0.42 * m3 + 0.62 * (m4 - 0.5) + 0.16 * vn.y + 0.12, 0.0, 1.0)), vec3(0.088, 0.074, 0.030) * (0.5 + m3), 0.55 * smoothstep(0.55, 0.8, m2 * 0.6 + m1 * 0.4)) * (0.75 + 0.5 * m1), 0.92 * mo); dn = mix(dn, vec3(m3 - 0.5 + 1.2 * (m4 - 0.5), 0.6 * (m2 - 0.5), m2 - 0.5 - 1.2 * (m4 - 0.5)) * 0.8, 0.6 * mo); mtDo = mix(mtDo, 0.72 + 0.5 * (m3 - 0.5) + 0.5 * (m4 - 0.5), 0.7 * mo); mtWet *= 1.0 - 0.8 * mo;
    if (!cnI) cnS = mix(1.0, 0.36 + 0.76 * cm.a, smoothstep(2.0, 6.0, vTW.y));   // 树冠底下的石头：天光也少
  }
`,
  load(renderer) { if (CON_FLOOR.on) return; CON_FLOOR.on = true; const t = new THREE.TextureLoader().load(new URL('./textures/cn_floor.webp', import.meta.url).href, () => { t.needsUpdate = true; renderer.initTexture(t); const o = CON_FLOOR.U.u_cnF.value; CON_FLOOR.U.u_cnF.value = t; o.dispose(); }, undefined, () => console.warn('針葉島：林地贴图没载到')); t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; },
};
