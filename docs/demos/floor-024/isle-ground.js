// GLSL for the top of the duel island: open ochre sand, and a meadow that turns into a carpet of blossoms under the tree.
// ground.js runs it inside its own shader, after p (metres), px (metres per pixel), lod and n are known.
const at = ([x,y]) => `vec2(${x.toFixed(2)},${(-y).toFixed(2)})`;

export const isleHelpers = `
// One small stone in some of the cells: x covered share, y height, z its own random tone.
vec3 gStones(vec2 p,float share,float pixel) {
  vec2 cell=floor(p);
  if(gHash(cell+197.)>share) return vec3(0.);
  float a=gHash(cell), b=gHash(cell+71.), c=gHash(cell+131.);
  float r=mix(.10,.38,c*c);
  vec2 d=fract(p)-.5-(vec2(a,b)-.5)*(1.-2.*r);
  float s=sin(6.28*b), k=cos(6.28*b);
  d=abs(mat2(k,s,-s,k)*d);
  d.y*=1.3+.7*a;
  float inside=1.-max(length(d),dot(d,vec2(.82,.66)))/r;
  return vec3(clamp(inside*r/pixel+.5,0.,1.),clamp(inside*1.6,0.,1.),a);
}
`;

export const isleSurface = ({ring,spots}) => {
  return `
    vec2 q=p-${at(ring.center)};
    float middle=length(q), radius=middle-${ring.radius.toFixed(2)};
    mat2 turn=mat2(.8,.6,-.6,.8);
    float wide=gNoise(p*.55+3.), patchy=n, small=gNoise(p*turn*6.3);

    // Grass creeps into the sand in ragged tongues, with loose tufts on both sides of the border.
    // Only a few pixels are both sand and meadow, so the other half is skipped.
    float creep=radius-1.05+1.5*(wide-.5)+1.1*(patchy-.5)+.7*(small-.5)+.35*grit;
    float grass=smoothstep(-.12,.22,creep);
    if(grass<1. && radius>-2.4) grass=max(grass,.92*smoothstep(.70,.77,.62*gNoise(p*1.7+70.)+.38*small+.12*grit)*smoothstep(-2.4,-.4,radius));
    vec3 sand=vec3(0.), meadow=vec3(0.);

    if(grass<1.) {
      // Trodden sand, #D8C49F in light: soft, slightly darker scales of dirt and a thin shadow along one side of each.
      float trodden=1.-smoothstep(1.,6.2,middle+2.*wide);
      float dirt=smoothstep(.44,.66,.42*wide+.36*patchy+.22*small-.10*trodden);
      sand=mix(vec3(.686,.552,.347),vec3(.55,.43,.26),.6*dirt)*(.94+.1*trodden);
    #if !PHONE_DETAIL
      vec2 bend=p+.55*vec2(patchy,small);
      float scale=gNoise(turn*bend*vec2(2.1,4.4)+11.);
      float flake=smoothstep(.5-1.5*px,.53+1.5*px,scale), crack=flake*(1.-smoothstep(.53,.64+3.*px,scale));
      sand*=1.+(.11*flake-.06-.34*crack*smoothstep(.3,.7,wide))*lod;
      sand*=1.+(.22*(gNoise(p*23.)-.5)+.5*grit)*(1.-smoothstep(.012,.07,px));
    #endif
      vec3 gravel=gStones(turn*p*10.5,.23-.13*trodden,10.5*px);
      float fine=1.-smoothstep(.012,.045,px);
      sand=mix(sand,mix(vec3(.36,.30,.22),vec3(.74,.67,.53),gravel.z)*(.72+.4*gravel.y),gravel.x*fine*.8);
      lift+=.010*gravel.y*fine;
      vec3 pebble=gStones(p*turn*2.7+5.,.085-.05*trodden,2.7*px);
      float seen=1.-smoothstep(.05,.16,px);
      sand=mix(sand,mix(vec3(.40,.35,.28),vec3(.76,.70,.58),pebble.z)*(.66+.45*pebble.y),pebble.x*seen*.9);
      lift+=.020*pebble.y*seen;
    }
    if(grass>0.) {
      // Meadow: cool hollows, dry yellow rises, blades that fade with distance.
      float tall=gNoise(p*.27+9.), clump=patchy, blade=gNoise(turn*p*vec2(17.,44.));
      meadow=mix(vec3(.085,.185,.045),vec3(.215,.30,.07),smoothstep(.22,.78,.6*tall+.4*clump));
      meadow=mix(meadow,vec3(.30,.31,.10),.45*smoothstep(.62,.86,clump)*smoothstep(.4,.7,tall));
      meadow*=.80+.22*n+.16*small+(.42*(blade-.5)+.25*grit)*lod;
      // A carpet of blossoms under the tree, thinner towards the shore and away from the sand.
      // Two layers of small heads, most of them white, a few yellow and pink.
      float near=exp(-max(length(p-${at(spots.tree.center)})-8.,0.)/5.5);
      if(near>.02 && radius>1.2) {
        float bloom=near*smoothstep(1.2,3.,radius)*smoothstep(.16,.46,gNoise(p*.62+50.));
        meadow=mix(meadow,meadow*1.25+vec3(.05,.055,.02),.6*bloom);
        for(int layer=0;layer<2;layer++) {
          float size=layer==0 ? 9.5 : 15.;
          vec2 spot=(layer==0 ? turn*p : p+7.3)*size, cell=floor(spot);
          float kind=gHash(cell+17.), dot_=length(fract(spot)-.3-.4*vec2(gHash(cell),gHash(cell+41.)));
          float petal=clamp((.11+.05*kind-dot_)/(size*px)+.5,0.,1.)*min(1.,.2/(size*px))*step(gHash(cell+83.),.9*bloom);
          vec3 tone=kind<.14 ? vec3(.82,.68,.16) : kind<.86 ? vec3(.86,.85,.78) : vec3(.78,.54,.64);
          meadow=mix(meadow,tone*(.82+.3*(1.-dot_*4.)),petal*.92);
        }
      }
    }

    lift*=1.-grass;
    base=mix(sand,meadow,grass);
    // Lakeside bank below the turf.
    base=mix(base,vec3(.17,.135,.085)*(.7+.6*n),.75*smoothstep(.78,.35,gWorld.y));
    joint=0.;
  `;
};
