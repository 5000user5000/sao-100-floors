// Adventurers' hall on the market frontage. Local +Z faces the street.
// ai_assisted: true · human_reviewed: false
const oak='#784429', beam='#452b24', shade='#302023', plaster='#d9b88e';
const tile='#a5422c', brass='#be8036', gold='#eab753', stone='#a18c78', red='#982f31';

export function buildGuild(s,g,b,Y,warm,sink,lampAt){
  const {x0,x1,z0,z1,h}=b, w=x1-x0, d=z1-z0, cx=(x0+x1)/2;
  const dir=b.door==='s'?1:-1, front=dir>0?z1:z0;
  sink.at(cx,(z0+z1)/2);
  const p=(x,y,z)=>[cx+x,Y+y,front+dir*z];
  const box=(c,x,y,z,W,H,D,rx=0,rz=0)=>s.box(c,...p(x,y,z),W,H,D,dir*rx,0,rz);
  const face=(c,a,b,e,f,k=1)=>sink.quad(p(...a),p(...b),p(...e),p(...f),{hex:c,k});
  const rect=(c,x,y,z,W,H)=>face(c,[x-W/2,y-H/2,z],[x+W/2,y-H/2,z],
    [x+W/2,y+H/2,z],[x-W/2,y+H/2,z]);
  const sides=[-1,1], bay=(w/2+2)/2;

  // Set the plaster behind the line of the columns, keeping the shop collision.
  box(plaster,0,h/2,-d/2-.12,w,h,d-.24);
  box('#69574b',0,.33,-d/2,w+.1,.66,d+.08);
  const masonry=[stone,'#b7a38c','#927d6a','#ac9481'];
  // Return the two staggered courses around the corners into both alleys.
  for(let row=0;row<2;row++){
    for(let i=0;i<16+row;i++){
      const a=w*Math.max(0,i-row*.5)/16, f=w*Math.min(16,i+1-row*.5)/16;
      if(a>w/2-1.63 && f<w/2+1.63) continue;
      const depth=.084+i%3*.012, y=.164+.318*row;
      rect(masonry[(i*3+row)%4],(a+f-w)/2,y,depth,f-a-.022,.294);
      for(const x of [a-w/2+.011,f-w/2-.011])
        face('#847365',[x,y-.147,.04],[x,y-.147,depth],[x,y+.147,depth],[x,y+.147,.04]);
    }
    for(const k of sides) for(let i=0;i<14+row;i++){
      const a=d*Math.max(0,i-row*.5)/14, f=d*Math.min(14,i+1-row*.5)/14;
      const x=k*(w/2+.081+i%2*.01), y=.022+.318*row;
      face(masonry[(i+row)%4],[x,y,-a-.013],[x,y,-f+.013],[x,y+.29,-f+.013],[x,y+.29,-a-.013]);
    }
  }
  box('#b5a28b',0,.677,-d/2,w+.26,.095,d+.18);
  for(const y of [3.38,h-.12]) box(beam,0,y,-d/2,w+.2,.26,d+.36);
  for(const side of sides){
    for(const x of [1.87,w/2-.16]){
      box(beam,side*x,h/2,-.04,.3,h,.55);
      box(stone,side*x,.49,.01,.48,.98,.48);
      for(const y of [1,3.09,h-.44]) box(oak,side*x,y,0,.46,.2,.54);
    }
    box(beam,side*(w/2-.62),h-.55,.02,.19,1.04,.27,0,-side*.79);
    // An alley view exposes both storeys. Set mullions proud of the glazing.
    const edge=side*w/2;
    for(let i=1;i<=3;i++){
      const depth=-(d-.22)*i/3;
      box(beam,edge,h*.5,depth,.23,h,.24);
      for(const y of [1.96,5.31]){
        const z=depth+(d-.22)/6;
        box(beam,edge,y,z,.13,1.65,1.53);
        g.box(warm,...p(edge+side*.075,y,z),.038,1.36,1.25);
        const plane=edge+side*.121;
        face(oak,[plane,y-.7,z-.05],[plane,y-.7,z+.05],[plane,y+.7,z+.05],[plane,y+.7,z-.05]);
        const rail=plane+side*.009;
        face(oak,[rail,y+.12,z-.68],[rail,y+.12,z+.68],[rail,y+.2,z+.68],[rail,y+.2,z-.68]);
        box(beam,edge+side*.09,y-.83,z,.25,.14,1.82);
      }
    }
    for(const k of sides)
      box(beam,edge,h+1.52,-d/2+k*d*.25,.14,.17,Math.hypot(d*.5,2.54),k*.432);
    box(beam,edge,h+1.28,-d/2,.19,2.68,.21);
  }

  // Vermilion tile courses on a long ridge and the taller transverse gable.
  const run=d/2+.55, rise=2.8, eave=3, peak=h+3.6, base=h-.18;
  // Separate clay lips on the first visible courses. Upper rows share a seam.
  const clay=['#ba4f31','#a9412d','#cd5d39','#923525'];
  function shingles(map,left,right,n,rows,step){
    for(let j=0;j<rows;j++){
      for(let i=0;i<n+j%2;i++){
        const a=left+Math.max(0,i-(j%2)*.5)*(right-left)/n;
        const b=Math.min(right,left+(i+1-(j%2)*.5)*(right-left)/n);
        const v=j*step, A=map(a+.012,v,.057), B=map(b-.012,v,.057);
        face(clay[(i*3+j+Math.floor(i/5))%4],A,B,map(b-.002,v+step,0),map(a+.002,v+step,0));
        face('#7e3328',map(a+.012,v,-.019),map(b-.012,v,-.019),B,A);
      }
    }
  }
  for(const side of sides){
    const z=t=>-d/2+side*run*(1-t);
    box(tile,0,h+rise/2,z(.5),w+.9,.2,Math.hypot(run,rise),side*Math.atan2(rise,run));
    box(beam,0,h-.14,z(0),w+.88,.22,.18);
    if(side>0) for(const k of sides){
      shingles((x,v,r)=>[k*x,h+rise*v+.119+r,z(v)],2.99,w/2+.45,9,4,1/13);
      for(let i=0;i<5;i++) box(oak,k*(3.28+i*.735),h-.25,.256,.16,.185,.91,.32);
    }
    const end=side*w/2;
    face(plaster,[end,h-.05,-d],[end,h-.05,0],[end,h+rise*.55/run,0],[end,h+rise*.55/run,-d]);
    face(plaster,[end,h+rise*.55/run,-d],[end,h+rise*.55/run,0],[end,h+rise, -d/2],[end,h+rise,-d/2]);
    const angle=-side*Math.atan2(peak-base,eave);
    const length=Math.hypot(peak-base,eave);
    box(tile,side*eave/2,(base+peak)/2,-d/2,eave*.06+length,.22,d+1.96,0,angle);
    shingles((u,v,r)=>[side*eave*(1-v),base+(peak-base)*v+.19+r,u],-1.14,.98,5,13,1/13);
    for(const depth of [.83,-d-.83]){
      face(plaster,[side*eave,base,depth],[0,base,depth],[0,peak,depth],[0,peak,depth]);
      box(beam,side*eave/2,(base+peak)/2,depth,length+.16,.26,.43,0,angle);
    }
    for(let i=0;i<13;i++){
      const t=i/13;
      const roof=(x,v)=>[x,h+rise*v+.117,z(v)];
      face(tile,roof(-w/2-.45,t),roof(w/2+.45,t),roof(w/2+.45,t+.015),roof(-w/2-.45,t+.015),.47);
      const cross=(a,v)=>[side*eave*(1-v),base+(peak-base)*v+.19,a];
      face(tile,cross(.98,t),cross(-d-.98,t),cross(-d-.98,t+.019),cross(.98,t+.019),.49);
    }
    // Return panel between the projecting gable and the front wall.
    box(beam,side*1.86,(base+3.38)/2,.32,.28,base-3.38,1.15);
    box(beam,side*1.44,base-.67,.49,.21,1.6,.69,0,-side*.74);
    box(oak,side*eave/2,(base+peak)/2,1.075,length+.15,.085,.095,0,angle);
    box(beam,side*1.22,base+.88,.926,.155,1.78,.163);
    box(oak,side*1.76,base+.58,.912,.12,1.53,.139,0,-side*.76);
    box(brass,side*2.78,base+.19,1.105,.19,.19,.097,0,Math.PI/4);
    for(let j=0;j<3;j++) box(beam,side*(.46+j*.47),base-.23,.85,.16,.27,.66);
  }
  box(tile,0,h+rise+.08,-d/2,w+1.13,.25,.32);
  box(tile,0,peak+.09,-d/2,.34,.28,d+2.15);
  box(beam,0,base-.11,.32,6.1,.3,1.36);
  box(beam,0,base-.11,-d-.42,6.1,.3,.95);
  box(beam,0,peak-1.82,.85,.22,3.5,.29);
  box(beam,0,9.44,.93,2.34,.14,.14);
  box(oak,0,base+.073,1.018,5.58,.1,.12);
  s.cyl(...p(0,peak+.45,.83),.079,.61,brass);
  box(gold,0,peak+.76,.83,.235,.24,.17,0,Math.PI/4);
  box(stone,-bay,h+rise-.28,-d*.62,.86,3.4,.91);
  for(const y of [h+rise+.95,h+rise+1.41]) box('#694844',-bay,y,-d*.62,1.14,.2,1.18);

  // Gold-edged heater shield and paired swords on the projecting centre bay.
  box(beam,0,5.33,.22,3.64,3.7,1.18);
  for(let i=-5;i<=5;i++) rect(i%2?'#674030':'#704635',i*.317,5.33,.82,.304,3.58);
  const shield=(c,r,z)=>{
    for(const k of sides){
      const a=(u,v)=>[k*u*r,5.46+v*r,z];
      face(c,a(0,1.08),a(.94,.84),a(.84,-.41),a(0,-.41));
      face(c,a(0,-.41),a(.84,-.41),a(.57,-.86),a(0,-1.23));
    }
  };
  for(const side of sides){
    const a=-side*.73;
    box('#d9d6c7',0,5.39,.88,.19,4.27,.1,0,a);
    box(brass,-side*1.07,4.19,.96,.86,.15,.16,0,a);
    box(gold,-side*1.41,3.82,.97,.26,.25,.17,0,a);
  }
  shield(gold,1.16,1.08);
  shield('#22545b',1.04,1.095);
  for(const k of sides){
    const rim=[[0,1.08],[.94,.84],[.84,-.41],[.57,-.86],[0,-1.23]];
    const q=(i,z)=>[rim[i][0]*k*1.16,5.46+rim[i][1]*1.16,z];
    for(let i=0;i<rim.length-1;i++) face(brass,q(i,.845),q(i+1,.845),q(i+1,1.08),q(i,1.08));
    for(const i of [1,3]){
      const [x,y]=q(i,1.08);
      box('#f5d590',x*.938,5.46+(y-5.46)*.935,1.09,.058,.058,.033,0,Math.PI/4);
    }
  }
  function sun(x,y,z,r){
    const at=(a,l)=>[x+Math.sin(a)*l*r,y+Math.cos(a)*l*r,z];
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6;
      face(gold,at(a-.262,.49),at(a+.262,.49),at(a,0),at(a,0));
      face(gold,at(a-.19,.58),at(a,i%2?.84:1),at(a+.19,.58),at(a,.53));
    }
  }
  sun(0,5.5,1.11,.78);
  box(beam,0,8.45,.99,1.25,1.25,.18,0,Math.PI/4);
  g.box(warm,...p(0,8.45,1.1),.95,.95,.08,0,0,Math.PI/4);
  for(const side of sides) box(oak,0,8.45,1.17,1,.07,.09,0,side*Math.PI/4);

  // Deep double doors, lintel, tiled shelter and suspended lamps.
  box(shade,0,1.53,-.05,3.41,3.06,.32);
  for(let i=0;i<12;i++) box(i%2?oak:'#925831',(i-5.5)*.224,1.4,.122,.211,2.4,.041);
  box(beam,0,1.4,.155,.078,2.4,.079);
  box(oak,0,2.57,.157,2.85,.14,.09);
  g.box(warm,...p(0,2.81,.137),2.63,.272,.048);
  for(let i=-4;i<=4;i++) box(beam,i*.29,2.81,.185,.054,.361,.067,0,i%2?.59:-.59);
  box(stone,0,.1,.11,3.17,.2,.36);
  box(tile,0,3.29,.64,4.95,.17,1.88,.32);
  shingles((x,v,r)=>[x,3.09+v*.59+r,1.532-v*1.784],-2.475,2.475,14,4,.25);
  box(beam,0,2.98,1.49,5.04,.18,.23);
  box(brass,0,3.021,1.615,5.07,.048,.056);
  for(const side of sides){
    for(const y of [.65,2.09]){
      box(shade,side*.76,y,.155,1.2,.115,.047);
      box(shade,side*.19,y,.16,.16,.16,.044,0,Math.PI/4);
      for(let i=0;i<4;i++) rect(brass,side*(.19+i*.355),y,.188,.053,.053);
    }
    box(beam,side*1.46,1.44,.06,.21,2.88,.36);
    box(oak,side*1.46,1.44,.245,.085,2.86,.064);
    box(shade,side*.29,1.34,.164,.26,.26,.043,0,Math.PI/4);
    box(brass,side*.29,1.39,.207,.095,.112,.12);
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      box(gold,side*.29+.095*Math.sin(a),1.29+.095*Math.cos(a),.256,.093,.033,.039,0,-a);
    }
    s.rod(p(side*1.85,2.31,.18),p(side*1.85,2.98,1.43),.094,beam);
    const lx=side*2.24;
    box(beam,lx,2.84,1.22,.08,.52,.08);
    // A diamond section puts the four lamp ribs at the corners and shares
    // the window batch, avoiding a separate emissive cylinder mesh.
    g.box(warm,...p(lx,2.51,1.22),.276,.47,.276,0,Math.PI/4,0);
    lampAt?.(...p(lx,2.51,1.22),0xffbd64,.8);
    for(const y of [2.26,2.76]) s.cyl(...p(lx,y,1.22),.24,.082,brass);
    for(const k of sides) for(const j of sides){
      box(beam,lx+k*.203,2.51+j*.116,1.22,.04,.279,.043,0,j*k*.335);
      box(beam,lx,2.51+j*.116,1.22+k*.203,.04,.279,.043,-j*k*.335);
    }
  }

  function window(x,y){
    box(beam,x,y,-.11,1.96,1.91,.41);
    g.box(warm,...p(x,y,.117),1.64,1.61,.06);
    for(const k of sides){
      box(beam,x+k*.28,y,.163,.077,1.67,.063);
      box('#375649',x+k*1.17,y,-.11,.43,1.82,.26);
      for(const j of sides) rect('#53705a',x+k*1.17+j*.079,y,.032,.018,1.77);
      for(const dy of [-.62,.62]){
        box(beam,x+k*1.17,y+dy,.038,.44,.095,.047);
        rect(brass,x+k*1.29,y+dy,.071,.062,.062);
      }
      box(oak,x+k*.898,y,.108,.088,1.87,.139);
      box(brass,x+k*.677,y-1,.294,.056,.26,.012);
    }
    box(beam,x,y+.28,.17,1.66,.093,.081);
    box(oak,x,y+.926,.062,2.16,.117,.28);
    box(oak,x,y-1,.025,2.1,.27,.53);
    for(let i=0;i<18;i++){
      const u=x+(i-8.5)*.113, v=y-.81+.095*Math.sin(i*2.5);
      const t=v-(i%4===0?.56:.21);
      face(['#78902e','#485d28','#a8a838'][i%3],[u-.16,v,.21],[u,v+.18,.17],[u+.15,v,.275],[u-.07,t,.3]);
      if(i%2) rect(i%3?'#eae5d6':'#eabc50',u,v+.075,.29,.115,.12);
    }
  }
  for(const side of sides){
    window(side*bay,5.42);
    const x=side*2.4;
    box(brass,x,6.87,.38,1.12,.085,.093);
    for(const k of sides){
      const flag=(u,v,z)=>[x+k*u,v,z];
      face(gold,flag(0,6.86,.41),flag(.46,6.86,.41),flag(.46,4.08,.54),flag(0,4.54,.46));
      face(red,flag(0,6.81,.43),flag(.407,6.81,.43),flag(.407,4.22,.55),flag(0,4.63,.48));
    }
    sun(x,5.65,.56,.34);
  }
  window(-bay,1.83);
  // Oak noticeboard with wax-sealed parchment sheets, no baked-in language.
  box(beam,bay,1.71,-.04,3.02,1.93,.37);
  rect(oak,bay,1.71,.155,2.8,1.73);
  for(const y of [.79,2.65]) box('#955a32',bay,y,.075,3.22,.16,.42);
  for(let i=0;i<7;i++){
    const x=bay+(i<4?i-1.5:i-5)*.675, y=(i<4?2.09:1.31)+.067*Math.cos(i*4);
    rect(i%2?'#e7c890':'#cda269',x,y,.17,.53,.69);
    for(let j=0;j<3;j++) rect('#8c5a3c',x,y+.13-j*.089,.184,.33-j*.04,.025);
    rect(red,x+.09,y-.201,.188,.103,.097);
  }
}
