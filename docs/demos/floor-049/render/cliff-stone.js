// Floor 049 · fractured stone and moss. ai_assisted: true · human_reviewed: false
// All three cliff meshes use the same metre scale and existing noise atlas.
// The slate palette is blue-grey. Exclude foliage, timber and river vertices.
export const slateMask='smoothstep(.006,.038,vColor.b-vColor.r)*smoothstep(.003,.022,vColor.b-vColor.g)';
export function cliffStone(shader, mask, noise) {
  if (!noise) return;
  shader.uniforms.cliffNoise = {value: noise};
  shader.vertexShader = 'varying vec3 cliffPos;\n' + shader.vertexShader.replace(
    '#include <begin_vertex>', '#include <begin_vertex>\ncliffPos=(modelMatrix*vec4(position,1.)).xyz;');
  shader.fragmentShader = `
    varying vec3 cliffPos;
    uniform sampler2D cliffNoise;
  ` + shader.fragmentShader.replace('#include <normal_fragment_maps>', `
    #include <normal_fragment_maps>
    {
      vec3 faceN=normalize(cross(dFdx(cliffPos),dFdy(cliffPos)));
      float coverage=(${mask});
      if(coverage>.001){
        vec3 w=abs(faceN); w*=w; w/=dot(w,vec3(1.));
        vec3 q=cliffPos*.067;
        vec3 mineral=texture2D(cliffNoise,q.zy).rgb*w.x+
          texture2D(cliffNoise,q.xz).rgb*w.y+texture2D(cliffNoise,q.xy).rgb*w.z-.5;
        vec2 uv=vec2(cliffPos.x+.73*cliffPos.z,cliffPos.y+.16*cliffPos.x-.31*cliffPos.z);
        vec3 warp=texture2D(cliffNoise,uv*.0032).rgb-.5;
        vec3 grit=texture2D(cliffNoise,uv*.48).rgb-.5;
        float dist=length(cameraPosition-cliffPos);
        float detail=1.-smoothstep(60.,420.,dist);
        float canyon=1.-smoothstep(52.,184.,length((cliffPos.xz-vec2(-680.,65.))*vec2(1.,.78)));
        // Tilted bedding planes meet broken upright joints. Large shapes
        // survive at ridge distance while hairline fractures fade away.
        vec3 flank=texture2D(cliffNoise,uv*.0012).rgb-.5;
        float bedding=cliffPos.y+.057*cliffPos.x+.028*cliffPos.z+flank.r*18.+warp.g*4.;
        float layer=bedding*.095+.65*sin(bedding*.067)+.24*mineral.r;
        float joint=uv.x*.068+.003*cliffPos.y+flank.b*2.3+warp.r*.63+.22*mineral.g;
        float band=abs(fract(layer)-.5);
        float split=abs(fract(joint)-.5);
        float seam=min(band+.22*smoothstep(-.08,.08,warp.r),
                       split+.28*smoothstep(-.07,.095,warp.b+.074-canyon*.11));
        float fissure=(1.-smoothstep(.005,.048,seam))*detail;
        float bevel=mix(.85,smoothstep(.015,.128,seam),.22+.78*detail);
        float fleck=smoothstep(.05,.17,grit.r+.45*mineral.b);
        float moss=smoothstep(.05,.215,warp.b+mineral.g*.58+.18*(1.-bevel)
          +.13*abs(faceN.y)+flank.g*.8-.03-canyon*.08);
        float shade=clamp(.51+flank.r*2.1+warp.g*1.3+.14*sin(layer*3.14),0.,1.);
        vec3 stone=mix(vec3(.098,.103,.102),vec3(.335,.313,.273),shade);
        vec3 ochre=mix(vec3(.137,.058,.036),vec3(.49,.226,.115),shade);
        float damp=1.-smoothstep(9.,24.,abs(cliffPos.x+680.));
        stone=mix(stone,ochre,canyon*(.91-.48*damp));
        stone*=1.+1.6*mineral.r+1.1*grit.b+.81*warp.g+.12*sin(bedding*.82);
        stone+=detail*fleck*vec3(.14,.14,.128);
        vec3 lichen=vec3(.071,.092,.026)*(1.+1.65*grit.g+mineral.b);
        stone=mix(stone,lichen,moss*.91);
        stone*=mix(.50,1.,bevel)*(1.-.67*fissure);
        diffuseColor.rgb=mix(diffuseColor.rgb,stone,coverage);
        // Perturb the lit normal along chipped edges, fading at a distance.
        float relief=.18*bevel+.055*mineral.r+.014*grit.g;
        vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
        vec3 a=cross(dy,normal),b=cross(normal,dx);
        float det=dot(dx,a);
        vec3 grad=dFdx(relief)*a+dFdy(relief)*b;
        normal=normalize(normal-coverage*detail*sign(det)*grad/max(abs(det),.000001));
      }
    }
  `);
}
