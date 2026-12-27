import { T } from './kit.js';

// 內建透射材質會把整個場景多畫一遍，只為取得玻璃後方的畫面。
// 這裡拆成三步：先寫深度，再把後方染上玻璃色，最後疊加反光與自發光。
// 公式與內建透射相同，只省略折射造成的微小位移。
export function tintedGlass(source) {
  const { transmission, attenuationColor, attenuationDistance, thickness, opacity } = source;
  const dye = new T.Color(1, 1, 1);
  if (Number.isFinite(attenuationDistance) && attenuationDistance > 0)
    for (const k of ['r', 'g', 'b']) dye[k] = Math.pow(attenuationColor[k], thickness / attenuationDistance);

  const base = () => {
    const m = source.clone();
    m.transmission = 0;
    m.thickness = 0;
    m.opacity = 1;
    m.transparent = true;
    m.forceSinglePass = true;
    return m;
  };
  const depth = base();
  depth.colorWrite = false;

  const pass = (name, blendSrc, blendDst, patch) => {
    const m = base();
    Object.assign(m, { depthWrite: false, blending: T.CustomBlending, blendSrc, blendDst });
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, {
        glassDye: { value: dye },
        glassShare: { value: transmission },
        glassCover: { value: opacity },
      });
      shader.fragmentShader = patch(
        'uniform vec3 glassDye;uniform float glassShare,glassCover;\n' + shader.fragmentShader,
      );
    };
    m.customProgramCacheKey = () => 'floor43-glass-' + name;
    return m;
  };
  const stain = pass('stain', T.ZeroFactor, T.SrcColorFactor, (code) =>
    code.replace(
      '#include <fog_fragment>',
      `vec3 through=glassShare*glassDye*diffuseColor.rgb*(1.-EnvironmentBRDF(normal,normalize(vViewPosition),material.specularColor,material.specularF90,material.roughness));
      #ifdef USE_CLEARCOAT
        through*=1.-material.clearcoat*Fcc;
      #endif
      through=mix(vec3(1.),through,glassCover);
      // 霧是線性混合。兩次相減，只留下後方畫面應乘的比例。
      gl_FragColor=vec4(through,1.);
      {
        #include <fog_fragment>
      }
      vec3 veiled=gl_FragColor.rgb;
      gl_FragColor=vec4(0.,0.,0.,1.);
      {
        #include <fog_fragment>
      }
      gl_FragColor=vec4(veiled-gl_FragColor.rgb,1.);`,
    ),
  );
  const shine = pass('shine', T.OneFactor, T.OneFactor, (code) =>
    code
      .replace('#include <transmission_fragment>', 'totalDiffuse*=1.-glassShare;')
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor=vec4(gl_FragColor.rgb*glassCover,1.);'),
  );
  return [depth, stain, shine];
}
