// AI 協作，原版已由層主審閱。樹冠和岩石對下方苔草與表土的遮蔽，近景仍用即時陽光陰影。
import * as T from 'three'
export function shade(ctx, plan) {
  const mat = ctx.scene
    .getObjectByName('虹瀑群峰 · 地表')
    ?.children.find((m) => m.name.startsWith('山脈 '))?.material
  if (!mat) return () => {}
  const n = 3584,
    data = new Uint8Array(n * n)
  function stamp(x, z, r, strength) {
    const a = (x + n - 1) * 0.5,
      b = (z + n - 1) * 0.5,
      s = r * 0.5
    for (let j = Math.ceil(b - s); j <= b + s; j++)
      for (let i = Math.ceil(a - s); i <= a + s; i++) {
        const d = 1 - ((i - a) ** 2 + (j - b) ** 2) / (s * s)
        if (d <= 0) continue
        const k = i + j * n
        data[k] += (255 - data[k]) * d * d * strength
      }
  }
  for (const { x, z, h } of plan.trees) {
    stamp(x, z, h * 0.57 + 1, 0.64)
    stamp(x + h * 0.59, z + h * 0.26, h * 0.49, 0.52)
  }
  for (const { x, z, h } of plan.rocks) stamp(x, z, h * 1.21 + 1, 0.78)
  const t = new T.DataTexture(data, n, n, T.RedFormat)
  t.magFilter = T.LinearFilter
  t.minFilter = T.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.needsUpdate = true
  const compile = mat.onBeforeCompile
  mat.onBeforeCompile = function (s, r) {
    compile.call(this, s, r)
    s.uniforms.rootShade = { value: t }
    s.fragmentShader =
      'uniform sampler2D rootShade;\n' +
      s.fragmentShader.replace(
        '#include <normal_fragment_begin>',
        `
      float canopy=texture2D(rootShade,.5+p.xz/7168.).r;
      float mossPatch=smoothstep(.21,.73,canopy+.33*(grain.b-.5)+.37*(bed.r-.5));
      diffuseColor.rgb*=mix(vec3(1.),vec3(.35,.44,.33),canopy);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.94,.76,.70),mossPatch);
      #include <normal_fragment_begin>`,
      )
  }
  mat.needsUpdate = true
  return () => {
    t.dispose()
    mat.onBeforeCompile = compile
    mat.needsUpdate = true
  }
}
