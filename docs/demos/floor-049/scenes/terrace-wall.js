// Wall UVs in metres. The coping face uses -0.5 and the horizontal bench -1.
// Keep all courses, weathering and trailing ivy in the same opaque draw.
export function wallMaterial(T){
  const wall = new T.MeshLambertMaterial({vertexColors:true, side:T.DoubleSide});
  wall.customProgramCacheKey = () => '049-terrace-stone';
  wall.onBeforeCompile = sh => {
    sh.vertexShader = 'varying vec3 vBank;\n' + sh.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vBank = vec3(uv, position.y + uv.y);
    `);
    sh.fragmentShader = `
      varying vec3 vBank;
      float bankHash(vec2 p){
        vec3 q = fract(p.xyx * vec3(.1031,.1030,.0973));
        q += dot(q,q.yzx + 33.33);
        return fract((q.x + q.y)*q.z);
      }
    ` + sh.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      {
      float x = vBank.x, depth = vBank.y;
      float seed = floor(vBank.z + .5);
      float cap = 1. - step(-.25,depth);
      vec2 scale = vec2(.77,1.62);
      vec2 footprint = max(fwidth(vBank.xy)*scale,vec2(.001));
      float detail = 1. - smoothstep(.26,1.,max(footprint.x,footprint.y));
      float course = depth*scale.y;
      float row = floor(course);
      float across = x*scale.x + mod(row,2.)*.5 + .28*bankHash(vec2(row,seed));
      vec2 cell = vec2(floor(across),row);
      float tint = bankHash(cell + seed);
      vec2 st = fract(vec2(across,course));
      vec2 edge = min(st,1.-st);
      vec2 aa = footprint*.5;
      vec2 face = smoothstep(vec2(.027,.051)-aa,vec2(.027,.051)+aa,edge);
      float bevel = 1. - smoothstep(.04,.15 + aa.y,st.y);
      float stone = (.76+.43*tint+.32*bevel)*(.48+.52*face.x*mix(face.y,1.,cap));
      diffuseColor.rgb *= mix(.93,stone,detail) * (1.+.42*cap);

      // Damp seams sit in the shadow of the lip. Group short leaf trails
      // under irregular patches of moss, with different lengths per tier.
      float bend = x + .09*sin(depth*4.+x*1.5);
      float garden = sin(.29*x+.87*seed) + .56*sin(.81*x-seed);
      float shelter = smoothstep(.38,1.52,garden);
      float strand = bankHash(vec2(floor(bend*2.6),seed));
      float leaves = bankHash(floor(vec2(x*7.,depth*6.)));
      float reach = shelter*(1.1+3.3*mix(.5,strand,detail));
      float ivy = smoothstep(-.44,.44,reach-depth+(leaves-.5)*detail*.67)
                * smoothstep(.03,.25,shelter)*step(-.25,depth);
      vec3 green = mix(vec3(.047,.081,.022),vec3(.24,.34,.052),
                       mix(.38,leaves,detail));
      diffuseColor.rgb = mix(diffuseColor.rgb,green,ivy*.92);
      // A grass shoulder rolls over an earthen bank. Expose stone only
      // on the steeper, eroded lower parts of the slope.
      float sod=1.-smoothstep(.25,2.9,depth+.62*sin(x*.75)+.32*sin(x*1.65));
      vec3 turf=mix(vec3(.036,.072,.014),vec3(.21,.31,.047),.34+.40*leaves+.20*sin(x*.43+seed));
      diffuseColor.rgb=mix(diffuseColor.rgb*.62,turf,mix(.4,1.,sod));
      diffuseColor.rgb *= 1.-.29*step(0.,depth)*(1.-smoothstep(.0,.64,depth));
      }
    `);
  };
  return wall;
}
