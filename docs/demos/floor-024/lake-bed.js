// Water over a modelled lake bed: the bed shows through it, and walls beside it are mirrored. One place at a time.
// water.js puts the four pieces of shader code into its own shader. No Three.js here.
const most = 16;

export const bed = {
  uniforms:{bedMap:{value:null},bedArea:{value:[0,0,0,0]},bedWalls:{value:new Float32Array(most*8)},bedRoofs:{value:new Float32Array(most)},bedCount:{value:0},
    bedLamps:{value:new Float32Array(9)},bedNight:{value:0}},
  declare:`
uniform sampler2D bedMap;
uniform vec4 bedArea, bedWalls[${most*2}];
uniform float bedRoofs[${most}];
uniform int bedCount;
uniform vec3 bedLamps[3];
uniform float bedNight;
// Nearest upright box or ridged roof on the way of a mirrored ray: its distance, and how surely the ray meets it.
vec2 bedMirror(vec3 o, vec3 d) {
  float best=1e4, sure=0.;
  for(int i=0;i<${most};i++) {
    if(i>=bedCount) break;
    vec4 a=bedWalls[i*2], b=bedWalls[i*2+1];
    vec2 turn=vec2(cos(a.w),sin(a.w)), q=o.xz-a.xy;
    vec3 p=vec3(q.x*turn.x-q.y*turn.y,o.y,q.x*turn.y+q.y*turn.x), r=vec3(d.x*turn.x-d.z*turn.y,d.y,d.x*turn.y+d.z*turn.x);
    r+=vec3(lessThan(abs(r),vec3(1e-4)))*1e-4;
    vec3 low=vec3(-b.x,a.z,-b.y), high=vec3(b.x,b.z,b.y), s=(low-p)/r, e=(high-p)/r, n=min(s,e), f=max(s,e);
    float t0=max(max(n.x,n.y),max(n.z,0.)), t1=min(f.x,min(f.y,f.z));
    if(bedRoofs[i]>0.) for(int k=0;k<2;k++) {
      vec2 m=vec2(b.z-a.z,k==0 ? b.y : -b.y);
      float gap=b.z*abs(m.y)-p.y*abs(m.y)-p.z*m.x*sign(m.y), run=r.y*abs(m.y)+r.z*m.x*sign(m.y);
      if(run>0.) t1=min(t1,gap/run); else t0=max(t0,gap/run);
    }
    if(t1>t0) {
      best=min(best,t0);
      // Towards its outline a wall fades, the more the further away, or the ripples would tear the edge.
      vec3 at=p+r*t0;
      float blur=.15+.05*t0, side=max(max(b.x-abs(at.x),b.y-abs(at.z)),.5*(t1-t0));
      float upper=bedRoofs[i]>0. ? .5*(t1-t0) : b.z-at.y;
      sure=max(sure,smoothstep(0.,blur,side)*smoothstep(0.,blur,upper));
    }
  }
  return vec2(best,sure);
}
`,
  // `p` is the place on the lake. Gives `through`, the share of the bed's light that reaches the eye, and `nearBed`.
  depth:`
      float through=0., nearBed=0.;
      vec2 bedCell=(p-bedArea.xy)/max(bedArea.zw,.001);
      if(bedArea.z>0. && all(greaterThan(bedCell,vec2(0.))) && all(lessThan(bedCell,vec2(1.)))) {
        vec2 ground=texture2D(bedMap,bedCell).rg, rim=min(bedCell,1.-bedCell)*bedArea.zw;
        nearBed=smoothstep(0.,6.,min(rim.x,rim.y));
        edge=min(edge,1.2+ground.g*2.);
        through=exp(-pow(ground.r*.50,1.6))*(1.-smoothstep(2.6,3.2,ground.r));
      }`,
  mirror:`
      if(nearBed>0.) {
        // Calmer than the open lake, or the cells of its ripple noise would show in the mirror.
        vec3 calm=normalize(vec3(n.x*.4,n.y,n.z*.4));
        fres=mix(fres,.02+.9*pow(1.-max(dot(calm,eye),0.),5.),nearBed);
        vec2 wall=vec2(14.,1.);
        #if !PHONE_DETAIL
        vec3 back=reflect(-eye,calm);
        back.y=max(back.y,.02);
        wall=bedMirror(lakePoint,back);
        if(wall.y>0.) {
          vec3 hit=lakePoint+back*wall.x;
          float worn=noiseLake(vec2(hit.x+hit.z,hit.y)*1.4).x;
          reflection=mix(reflection,skyTint*vec3(.25,.22,.18)*(.7+.6*worn)*smoothstep(-.6,1.6,hit.y),nearBed*wall.y);
          glint*=1.-nearBed*wall.y;
        }
        // Broad and soft, where the open lake sparkles.
        glint=mix(glint,.12*pow(max(dot(calm,normalize(lightDir+eye)),0.),90.)*(1.-wall.y),nearBed);
        #else
        fres*=1.-.5*nearBed; // without walls in the mirror there would be sky everywhere
        glint*=mix(1.,.4,nearBed);
        #endif
        vec3 down=reflect(-eye,normalize(vec3(n.x*.8,n.y,n.z*.8)));
        for(int i=0;i<3;i++) {
          vec3 l=bedLamps[i]-lakePoint;
          float along=max(dot(l,down),0.), off=length(l-down*along);
          reflection+=bedNight*nearBed*vec3(1.,.56,.22)*(3.*exp(-off*off*7.)+.5*exp(-off*off*.9))*step(.5,along)*(1.-wall.y*step(wall.x,along));
        }
      }`,
  blend:`
      if(through>0.) {
        outgoingLight=mix(outgoingLight,reflection*fres+glint+froth,through);
        diffuseColor.a=max(diffuseColor.a*(1.-through*(1.-fres)),.001);
        outgoingLight/=diffuseColor.a;
      }`
};

// `texture`: depth in red, metres to the nearest wall in green, over `area` = [x, z, width, depth] in scene metres.
// `walls`: {at, half, turn, foot, top, ridge} and up to three `lamps` [x, y, height] in map metres. Call it without arguments to close the water again.
export function setBed(texture = null, area = [0,0,0,0], walls = [], lamps = []) {
  const u = bed.uniforms;
  u.bedMap.value = texture;
  u.bedArea.value = area;
  u.bedCount.value = Math.min(most,walls.length);
  u.bedLamps.value.fill(0);
  lamps.forEach(([x,y,h],i) => u.bedLamps.value.set([x,h,-y],i*3));
  walls.slice(0,most).forEach(({at:[x,y],half:[w,d],turn,foot,top,ridge},i) => {
    u.bedWalls.value.set([x,-y,foot,turn,w,d,top,0],i*8);
    u.bedRoofs.value[i] = Number(Boolean(ridge));
  });
}

// How brightly the lamps show in the water, 0 to 1.
export function lightBed(night) { bed.uniforms.bedNight.value = night; }
