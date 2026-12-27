// Myujen's ridge street. All distances are metres; z is measured out from the
// street-facing wall. The display counter stays within the lot's 30 cm margin.
import {rng} from './hollow-layout.js';

const plaster = ['#d8b58e', '#b99879', '#d5bf99', '#c9b39c'];
const tiles = ['#994932', '#674349', '#af5c39', '#49576b'];
const canvas = ['#b44934', '#416d62', '#d0883d', '#54617f'];
const wood = '#4f3225', oak = '#845532', trim = '#b78048', shadow = '#30211f';

// Three permanent storefronts on the approach to the market, keyed to lot seeds
// so the decoration stream and the surrounding homes keep their original rolls.
const trades = new Map([
  [177721790, {kind:'forge', cloth:'#984027', light:'#ff7533'}],
  [564492336, {kind:'herbs', cloth:'#27756b', light:'#54efdc'}],
  [432782740, {kind:'baker', cloth:'#ad2937', light:'#ffcb52'}],
]);

export function buildRidgeShop(s, g, b, Y, warm, sink, lampAt){
  const r = rng(b.seed), pick = colors => colors[Math.floor(r() * colors.length)];
  const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, w = b.x1 - b.x0, d = b.z1 - b.z0;
  const sign = b.door === 's' ? 1 : -1, face = sign > 0 ? b.z1 : b.z0, h = b.h;
  const wall = pick(plaster), rise = 2.35 + r() * 1.15, roof = pick(tiles), cloth = pick(canvas);
  const trade=trades.get(b.seed), dye=trade?.cloth ?? cloth;
  const shop = r() < 0.68, upper = h > 5.8, display = (r() < 0.5 ? -1 : 1) * w * 0.254;
  const point = (x, y, z) => [cx + x, Y + y, face + sign * z];
  const box = (color, x, y, z, width, height, depth) => s.box(color, ...point(x,y,z), width,height,depth);
  const quad = (a, b, c, d, hex, k = 1) => sink.quad(a,b,c,d,{hex,k});
  const panel = (x, y, z, dx, dy, color) => quad(
    point(x-dx/2,y-dy/2,z), point(x+dx/2,y-dy/2,z),
    point(x+dx/2,y+dy/2,z), point(x-dx/2,y+dy/2,z), color);
  sink.at(cx,cz);

  // The rear wall stays on the lot line. Set the lower facade back to give
  // bottles and flowers real depth; the heavy timber frame stays at the street.
  const inset = shop ? 0.38 : 0.08, belt = upper ? 3.12 : h - 1.05;
  box(wall,0,h/2,-(d+inset)/2,w,h,d-inset);
  box('#89796d',0,0.25,-d/2,w+0.14,0.5,d+0.16);
  const blocks = Math.ceil(w/0.96);
  for (let i=0; i<blocks; i++)
    panel(w*((i+0.5)/blocks-0.5),0.25,0.086,w/blocks-0.026,0.45,i%3?'#a39580':'#b4a18c');
  for (const y of [belt,h-0.12]) box(wood,0,y,-d/2,w+0.22,0.22,d+0.28);
  for (const side of [-1,1]){
    for (const x of [1.01,w/2-0.1]) box(wood,side*x,h/2,-inset/2,0.2,h,inset+0.26);
    const heel=side*(w/2-.13);
    // Raking braces between the corner posts and the projecting wall plate.
    s.box(oak,...point(heel-side*.53,h-.68,.04),1.53,.19,.24,0,0,-side*.78);
    box(wood,heel,h-.17,.46,.24,.25,1.13);
    s.box(wood,...point(heel,h-.56,.43),.17,.17,1.12,-sign*.8);
    box(trim,heel,h-.17,1.035,.15,.16,.03);
  }
  box(shadow,0,1.21,-0.06,1.77,2.42,0.32);
  for (let i=0;i<6;i++) panel((i-2.5)*0.245,1.24,0.108,0.23,2.09,i%2?oak:'#754629');
  for (const y of [0.55,1.95]) panel(0,y,0.12,1.51,0.12,wood);
  box(trim,0.53,1.15,0.16,0.1,0.17,0.07);
  box('#b9a286',0,0.09,0.14,1.94,0.18,0.29);

  // Pitched roof with closed gables, overlapping tile courses and a ridge cap.
  const run = d/2+.96, angle = Math.atan2(rise,run), len = Math.hypot(run,rise);
  for (const side of [-1,1]){
    const half=w/2+.53, rows=trade?13:9;
    s.box(wood,cx,Y+h+rise/2,cz+side*run/2,2*half,.17,len,side*angle,0,0);
    s.box(oak,cx,Y+h-.08,cz+side*(run-.05),2*half,.22,.18);
    // Raised tile lips use one strip per course across the full span.
    const tile=(x,t,lip=0)=>[cx+x,Y+h+rise*t+.115+lip,cz+side*run*(1-t)];
    for(let i=0;i<rows;i++){
      const a=i/rows, b=(i+1)/rows;
      const left=tile(-half,a,.067), right=tile(half,a,.067);
      quad(left,right,tile(half,b),tile(-half,b),roof,i%3===0?1.1:.96);
      quad(tile(-half,a),tile(half,a),right,left,roof,.5);
    }
    const end = (y,z) => [cx+side*w/2,Y+h+y,cz+z];
    const spring = rise * .96 / run;
    quad(end(-0.03,-d/2),end(-0.03,d/2),end(spring,d/2),end(spring,-d/2),wall);
    quad(end(spring,-d/2),end(spring,d/2),end(rise,0),end(rise,0),wall);
    // The side wall is visible down the lanes. A king post, studs and opposing
    // braces subdivide it into three bays without adding another row of shops.
    const post=side*w/2;
    box(wood,post,h/2,-d+.1,.18,h,.2);
    box(wood,post,h+rise/2,-d/2,.18,rise,.24);
    for(const k of [-1,1]){
      box(wood,post,h/2,-d/2+k*d/6,.16,h,.18);
      s.box(oak,...point(post,h+rise/2,-d/2+k*run/2),.2,.19,len,sign*k*angle);
      const reach=d/3-.18, lift=belt-.55;
      s.box(wood,...point(post,.5+lift/2,-d/2+k*(d/3-.07)),.12,.18,
        Math.hypot(reach,lift),sign*k*Math.atan2(lift,reach));
      if(upper){
        const dy=h-belt-.18;
        s.box(oak,...point(post,(h+belt)/2,-d/2+k*(d/3-.07)),.14,.18,
          Math.hypot(reach,dy),-sign*k*Math.atan2(dy,reach));
      }
    }
  }
  s.box(roof,cx,Y+h+rise+.16,cz,w+1.26,.27,.38);
  if (r()<0.4){
    const x = -display;
    box('#866254',x,h+rise,-d/2-1,0.72,2.6,0.65);
    box('#55413b',x,h+rise+1.3,-d/2-1,0.86,0.22,0.8);
  }

  function windowBay(x,y,flowers){
    box(wood,x,y,-inset/2,1.56,1.54,inset+0.16);
    g.box(warm,...point(x,y,0.095),1.33,1.28,0.055);
    for (const side of [-1,1]){
      panel(x+side*0.22,y,0.135,0.062,1.32,wood);
      panel(x+side*0.94,y,0.064,0.35,1.43,dye);
      for (const dy of [-0.47,0.47]) panel(x+side*0.94,y+dy,0.074,0.36,0.083,wood);
    }
    panel(x,y+0.11,0.14,1.36,0.076,wood);
    box(oak,x,y-0.8,0.1,1.81,flowers?0.26:0.13,0.34);
    if (!flowers) return;
    // Dense leaves and small white blooms share the facade mesh.
    for (let i=0;i<9;i++){
      const px=x+(i-4)*0.18, tip=y-0.5+r()*0.19, sway=(r()-0.5)*0.28;
      quad(point(px-0.14,y-0.66,0.16),point(px+0.12,y-0.66,0.16),
        point(px+sway+0.08,tip,0.28),point(px+sway-0.08,tip-0.08,0.28),i%2?'#728036':'#475f2c');
      if(i%2) panel(px+sway,tip,0.29,0.1,0.105,i===3?'#f8b841':'#fff3dc');
    }
  }
  windowBay(-display,1.72,!upper);
  if (!shop) windowBay(display,1.72,false);
  if (upper){
    windowBay(-display,(h+belt)/2,true);
    windowBay(display,(h+belt)/2,false);
  }
  // A second stream keeps the existing window, dye and stock choices stable.
  const detail=rng(b.seed ^ 0x49b1), style=Math.floor(detail()*4);
  if(style<2){
    // Cross gable. Bury the rear of both roof planes in the main pitch.
    const center=style===0?0:-display, half=style===0?w*.31:1.66;
    const peak=h+rise*(style===0?1:.86), sill=h-.15;
    const apex=point(center,peak,1.1);
    const eave=u=>point(center+u*half,sill,1.1);
    quad(eave(-1),eave(1),apex,apex,wall);
    box(wood,center,sill,.66,half*2+.2,.24,1.04);
    box(wood,center,(sill+peak)/2,1.12,.17,peak-sill,.14);
    const back=run*(peak-h)/rise-.96;
    box(roof,center,peak+.09,(1.38-back)/2,.28,.21,1.38+back);
    for(const side of [-1,1]){
      const slope=Math.atan2(peak-sill,half), len=Math.hypot(peak-sill,half);
      const mid=center+side*half/2, height=(peak+sill)/2;
      s.box(roof,...point(mid,height,(1.35-back)/2),len+.25,.18,1.35+back,0,0,-side*slope);
      s.box(wood,...point(mid,height,1.31),len+.36,.23,.19,0,0,-side*slope);
      s.box(trim,...point(mid,height+.095,1.414),len+.38,.052,.034,0,0,-side*slope);
      s.rod(point(center+side*half*.72,sill,1.14),point(center+side*.36,sill+.65,1.14),.064,oak);
      const roofPt=(t,z)=>point(center+side*half*(1-t),sill+(peak-sill)*t+.13/Math.cos(slope),z);
      for(let i=1;i<7;i++){
        const t=i/7;
        quad(roofPt(t,1.34),roofPt(t,-back),roofPt(t+.02,-back),roofPt(t+.02,1.34),roof,.52);
      }
    }
    const mid=sill+(peak-sill)*.36;
    panel(center,mid,1.2,.78,.78,wood);
    g.box(warm,...point(center,mid,1.235),.6,.6,.04);
    panel(center,mid,1.27,.07,.66,wood);
    panel(center,mid,1.27,.66,.07,wood);
  }else if(upper){
    // Shallow Juliet balcony with alternating light and dark balusters.
    const u=-display, height=(h+belt)/2-.99;
    box(wood,u,height,.48,3.18,.17,1.3);
    box(oak,u,height+.9,1.04,3.16,.11,.14);
    for(let j=-5;j<=5;j++) panel(u+j*.3,height+.46,1.05,.085,.84,j%2?wood:trim);
    for(const side of [-1,1]){
      box(wood,u+side*1.5,height+.9,.52,.1,.1,1.04);
      s.rod(point(u+side*1.3,height-.66,0),point(u+side*1.3,height,1),.074,wood);
    }
  }

  // Climbing leaves break up long runs of flat plaster, within the lot margin.
  if(detail()<.65){
    const trunk=(display>0?-1:1)*(w/2-.16);
    for(let j=0;j<22;j++){
      const u=trunk+.12*Math.sin(j*.58), y=.6+j*(h-.75)/22;
      const tip=u+(j%2?-1:1)*(.18+detail()*.3);
      const span=Math.max(-w/2-.28,Math.min(w/2+.28,tip))-u;
      quad(point(u,y,.19),point(u+span*.6,y+.2,.23),point(u+span,y+.12,.26),
        point(u+span*.6,y-.07,.22),['#405324','#78873b','#a0a53d'][j%3]);
    }
  }
  if (!shop) return;

  const span=Math.min(3.75,w*0.46-1.12);
  box(shadow,display,1.61,-0.34,span,1.91,0.12);
  box(oak,display,0.52,-0.12,span,1.04,0.55);
  for(let i=0;i<11;i++)
    panel(display+span*((i+0.5)/11-0.5),0.54,0.16,span/11-0.015,0.87,i%3?'#a36a3f':'#925731');
  for(const y of [0.15,0.95]) panel(display,y,0.17,span,0.1,wood);
  // Small cloth pennant under the sill, with a brass diamond embroidered on it.
  const banner=(x,y,z=0.2)=>point(display+x,y,z);
  for(const side of [-1,1])
    quad(banner(0,1.03),banner(side*0.31,1.03),banner(side*0.31,0.42),banner(0,0.26),dye);
  quad(banner(0,0.87,0.21),banner(0.15,0.67,0.21),banner(0,0.47,0.21),banner(-0.15,0.67,0.21),'#e7b657');
  if(trade){
    buildTrade(s,g,box,point,quad,panel,trade,display,span);
    lampAt?.(...point(.58,2.88,1.28),Number.parseInt(trade.light.slice(1),16),.85);
  }
  else for(const y of [1.08,1.72]){
    box(trim,display,y,-0.04,span+0.13,0.1,0.6);
    for(let i=-2;i<=2;i++){
      const x=display+i*span/5.6, ht=0.19+r()*0.14;
      s.cyl(...point(x,y+0.05+ht/2,0.01),0.104,ht,pick(['#a86538','#547263','#84709b','#e1b56b']));
      panel(x,y+ht+0.095,0.046,0.11,0.1,trim);
    }
  }
  // Wall-mounted, clear of the street. The faded edge is cut into individual tabs.
  const width=span+0.58, left=display-width/2;
  const reach=1.32+detail()*.77;
  for(let i=0;i<8;i++){
    const x=left+width*i/8, next=x+width/8, fabric=((trade||style===2)?i===0||i===7:i%2)?'#e7c597':dye;
    const a=point(x,2.5,reach), b=point(next,2.5,reach);
    const c=point(x,2.67,reach*.58), d=point(next,2.67,reach*.58);
    quad(point(x,3.09,.17),point(next,3.09,.17),d,c,fabric);
    quad(c,d,b,a,fabric,.91);
    if(trade) quad(point(x,2.53,reach+.008),point(next,2.53,reach+.008),
      point(next,2.49,reach+.008),point(x,2.49,reach+.008),'#efbc59');
    quad(a,b,point(next-.015,2.34,reach+.03),point(x+.015,2.34,reach+.03),fabric,.84);
    quad(point(x+.015,2.34,reach+.03),point(next-.015,2.34,reach+.03),
      point(next-.09,2.25,reach+.04),point(x+.09,2.25,reach+.04),fabric,.84);
  }
  for(const x of [left,left+width]) s.rod(point(x,2.48,-inset),point(x,2.48,reach),0.045,wood);
  if(trade) return;
  // Projecting lantern above the doorway, high enough for an unobstructed path.
  box(wood,0,3.16,0.27,0.09,0.11,1.42);
  s.rod(point(0,3.16,0.85),point(0,2.94,0.85),0.025,shadow);
  g.box([warm,'#74dbcf','#ff9861','#ffca61'][style],...point(0,2.77,0.85),0.24,0.32,0.24);
  for (const y of [2.59,2.95]) box(shadow,0,y,0.85,0.34,0.065,0.34);
}

function buildTrade(s,g,box,p,quad,panel,{kind,cloth,light},x,w){
  const brass='#dda44e', iron='#342b31', cream='#ffdda1';
  // Forged projecting bracket with a double-sided pictogram readable along the street.
  const u=-1.02;
  box(iron,u,3.73,.17,.21,1.12,.14);
  box(iron,u,4.15,1.27,.12,.13,2.32);
  s.rod(p(u,3.38,.19),p(u,4.15,1.09),.057,iron);
  for(const z of [1.14,2.21]){
    box(brass,u,3.92,z,.062,.46,.062);
    box(brass,u,4.15,z,.164,.17,.082);
  }
  box(iron,u,3.16,1.68,.15,1.27,1.54);
  box(brass,u,3.16,1.68,.17,1.15,1.43);
  box(cloth,u,3.16,1.68,.19,1.07,1.34);
  const badge=(color,y,z,h,d,a=0)=>s.box(color,...p(u,3.16+y,1.68+z),color===cream?.22:.24,h,d,a,0,0);
  if(kind==='forge'){
    badge(cream,.19,0,.19,1);
    badge(cream,-.06,.02,.34,.36);
    badge(cream,-.28,.02,.13,.77);
  }else if(kind==='herbs'){
    badge(cream,.22,0,.38,.23);
    badge(cream,.36,0,.11,.43);
    badge(cream,-.1,0,.48,.48,Math.PI/4);
    badge('#8cf8da',-.21,0,.17,.52);
  }else{
    badge(cream,0,0,.76,.062);
    for(const side of [-1,1]) for(let j=0;j<3;j++)
      badge(cream,j*.21-.18,side*.16,.115,.34,-side*.58);
  }
  // Faceted hanging lamp. The two diamond halves share a luminous core.
  const v=.58;
  box(iron,v,3.52,.8,.1,.12,1.58);
  s.rod(p(v,3.15,.09),p(v,3.52,.86),.046,iron);
  box(brass,v,3.38,1.28,.075,.29,.075);
  g.box(light,...p(v,2.88,1.28),.44,.44,.44,Math.PI/4,0,Math.PI/4);
  for(const side of [-1,1]){
    s.cyl(...p(v,2.88+side*.34,1.28),.19,.08,iron);
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3;
      s.rod(p(v+.15*Math.cos(a),2.88+side*.32,1.28+.15*Math.sin(a)),
        p(v+.33*Math.cos(a),2.88,1.28+.33*Math.sin(a)),.024,brass);
    }
  }
  box(trim,x,1.08,-.04,w+.13,.1,.6);
  if(kind==='forge'){
    const f=x-w*.27;
    box('#766156',f,1.75,-.12,1.26,1.24,.31);
    box(iron,f,1.56,.06,.93,.85,.1);
    g.box(light,...p(f,1.39,.13),.78,.46,.06);
    for(let i=-2;i<=2;i++) box(iron,f+i*.17,1.36,.19,.05,.45,.05);
    for(let i=0;i<3;i++){
      const a=x+w*(.02+i*.15);
      box('#bdced8',a,1.61,0,.115,.95,.061);
      box(brass,a,2.1,0,.41,.071,.1);
      box(oak,a,2.24,0,.083,.28,.08);
      box(brass,a,2.4,0,.12,.09,.09);
    }
    box(iron,x+w*.17,1.26,.15,w*.42,.14,.14);
  }else if(kind==='herbs'){
    for(const y of [1.13,1.81]){
      if(y>1.5) box(oak,x,y-.05,-.04,w,.1,.6);
      for(let i=-3;i<=3;i++){
        const a=x+i*w/8, h=i%2?.25:.33;
        s.cyl(...p(a,y+h/2,0),.14,h,['#58bdbb','#9870cc','#edac40','#bf4766'][(i+3)%4]);
        s.cyl(...p(a,y+h+.065,0),.061,.13,'#91d9cb');
        s.cyl(...p(a,y+h+.148,0),.071,.046,trim);
        panel(a,y+h*.49,.145,.13,.1,cream);
      }
    }
  }else{
    for(const y of [1.13,1.71]){
      if(y>1.5) box(oak,x,y-.05,-.04,w,.1,.6);
      for(let i=-2;i<=2;i++){
        const a=x+i*w/5.5;
        box('#ae5d26',a,y+.07,0,.56,.14,.35);
        const arc=t=>[a+.28*Math.cos(t),y+.14+.17*Math.sin(t)];
        for(let j=0;j<6;j++){
          const l=arc(j*Math.PI/6), r=arc((j+1)*Math.PI/6);
          for(const z of [-.175,.175])
            quad(p(...l,z),p(...r,z),p(r[0],y+.14,z),p(l[0],y+.14,z),'#db9238');
          quad(p(...l,-.175),p(...r,-.175),p(...r,.175),p(...l,.175),'#efaa4c');
        }
        for(const j of [-1,0,1]){
          const t=a+j*.13;
          quad(p(t-.055,y+.18,.18),p(t-.01,y+.18,.18),
            p(t+.05,y+.26,.18),p(t+.01,y+.26,.18),cream);
        }
      }
    }
  }
}

// Stall posts and shelves stay inside furniture().stalls. Only the canvas
// extends over the path, with clearance for the player beneath the fringe.
export function buildMarketStall(s,g,st,Y,sink){
  const {x,z,seed,covered}=st, r=rng(seed);
  const goods=Math.floor(r()*4), cloth=canvas[goods], top=2.97+r()*.28;
  const p=(u,v,d)=>[x+u,Y+v,z+d];
  const box=(color,u,v,d,w,h,l)=>s.box(color,...p(u,v,d),w,h,l);
  const quad=(a,b,c,d,hex,k=1)=>sink.quad(a,b,c,d,{hex,k});
  sink.at(x,z);
  box(wood,0,.51,0,2.4,1,1.38);
  box(trim,0,1.03,0,2.55,.12,1.51);
  for(let i=0;i<10;i++){
    const u=-1.19+i*.24;
    quad(p(u,.1,-.696),p(u+.222,.1,-.696),p(u+.222,.97,-.696),p(u,.97,-.696),oak,i%3?.97:.81);
  }
  for(const side of [-1,1]){
    box(wood,side*1.19,(top-.22)/2,0,.105,top-.22,.11);
    box(wood,side*1.19,top-.35,0,.12,.1,2.22);
  }
  box(wood,0,top-.07,0,3.35,.13,.14);
  for(let i=0;i<8;i++){
    const u=-1.6+.4*i, v=u+.4, color=i%2?cloth:'#f3d7a2';
    const sag=.085*Math.sin(i*Math.PI/8);
    for(const side of [-1,1]){
      const d=side*1.13, a=p(u,top-.36,d), b=p(v,top-.36,d);
      quad(p(u,top,0),p(v,top,0),b,a,color);
      quad(a,b,p(v-.035,top-.54-sag,d),p(u+.035,top-.54-sag,d),color,.9);
    }
  }
  const ware=['#ba422b','#83a046','#ae7750','#8870a2'][goods];
  for(let i=-2;i<=2;i++){
    const u=i*.425;
    if(goods<2){
      // Fruit is built from low-poly facets in the same cell as the canopy.
      for(let j=0;j<3;j++){
        const cx=u+r()*.08, cz=j*.31-.36;
        const a=p(cx-.145,1.2,cz), b=p(cx,1.2,cz+.145), c=p(cx+.145,1.2,cz), d=p(cx,1.2,cz-.145);
        for(const [h,k] of [[1.34,1],[1.08,.71]]){
          const tip=p(cx,h,cz);
          quad(tip,a,b,c,ware,k);
          quad(tip,c,d,a,ware,k*.89);
        }
      }
    }else if(goods===2){
      const height=.3+r()*.18;
      s.cyl(...p(u,1.09+height/2,0),.15,height,ware);
      s.cyl(...p(u,1.15+height,0),.072,.15,trim);
    }else{
      box(i%2?cloth:ware,u,1.19,0,.39,.2,.86);
      box('#e7c899',u,1.31,0,.35,.08,.79);
    }
  }
  if(covered){
    const at=p(1.02,top-.74,-.83);
    s.rod(p(1.02,top-.3,-.83),at,.022,wood);
    g.cyl(...at,.129,.33,'#ffd887');
    for(const h of [-.18,.18]) s.cyl(at[0],at[1]+h,at[2],.16,.055,trim);
  }
}
