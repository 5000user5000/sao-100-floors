// Civic buildings share the street's timber and stone, with different rooflines.
const timber = '#513426', stone = '#968373', bronze = '#ac6b36', gold = '#e1a958';

// East transfer gate. Local X faces the street, Z spans the opening.
export function buildSunGate(s,g,x,y,z,warm,south=false){
  // Turn the facade toward the southern approach.
  if(south){
    const turn=b=>({
      box:(c,X,Y,Z,w,h,d,a=0)=>b.box(c,x+Z-z,Y,z+X-x,d,h,w,0,0,-a),
      cyl:(X,Y,Z,...args)=>b.cyl(x+Z-z,Y,z+X-x,...args)
    });
    s=turn(s); g=turn(g);
  }
  const slate='#494451', cream='#dabf95', red='#942e32';
  const box=(c,u,v,d,w,h,t,a=0)=>s.box(c,x+d,y+v,z+u,t,h,w,a,0,0);
  for(const side of [-1,1]){
    const u=side*6.4;
    box(slate,u,5,0,2.36,10,2.36);
    for(let i=0;i<14;i++)
      box(i%3===0?'#b09a82':stone,u,.36+i*.72,0,2.4,.696,2.4);
    for(const [v,w,h,c] of [[.35,3,.7,slate],[.83,2.82,.26,cream],[1.11,2.65,.3,bronze],
        [8.82,2.68,.26,cream],[9.1,3,.3,slate],[9.4,3.14,.28,gold],[11.1,3.3,.33,slate]]){
      box(c,u,v,0,w,h,w);
    }
    box(stone,u,10.35,0,2.88,1.6,2.88);
    for(const dz of [-1,1]) box(cream,u+dz*.98,5,1.23,.24,7.35,.23);
    box(bronze,u,8.25,1.39,2.2,.13,.18);
    box(red,u,5.79,1.35,1.55,4.88,.1);
    for(const k of [-1,1]) box(gold,u+k*.69,5.79,1.42,.055,4.88,.05);
    box(gold,u,3.36,1.35,1.09,1.09,.1,Math.PI/4);
    box(red,u,3.51,1.42,1,1,.07,Math.PI/4);
    for(let i=0;i<4;i++) box(gold,u,6.6,1.45,.13,1.27,.05,i*Math.PI/4);
    g.box(warm,x+1.5,y+6.6,z+u,.12,.5,.5,Math.PI/4,0,0);
    for(const [v,r,h,c] of [[11.45,1.1,.4,bronze],[11.8,.8,.32,slate],[13.1,.89,.19,bronze],[13.31,.63,.25,slate],[13.65,.16,.56,gold]])
      s.cyl(x,y+v,z+u,r,h,c);
    g.cyl(x,y+12.47,z+u,.61,1.04,warm);
    for(const k of [-1,1]) box(bronze,u+k*.59,12.47,0,.12,1.1,.15);
  }
  box(slate,0,10.22,0,10.4,1.42,2.4);
  for(let i=-5;i<=5;i++) box(cream,i*.94,10.24,0,.91,1.16,2.55);
  box(bronze,0,9.57,0,10.4,.16,2.76);
  box(slate,0,10.98,0,11,.32,2.94);
  // Nine mirror vanes separated by sky, echoing the solar machinery.
  for(let i=-4;i<=4;i++){
    const a=i*.337, u=Math.sin(a), v=Math.cos(a);
    box(bronze,u*3.23,11.08+v*3.23,0,1.09,3.61,.61,a);
    box(gold,u*3.29,11.08+v*3.29,.34,.97,3.35,.12,a);
    box(i%2?'#c7803a':'#ecad54',u*3.35,11.08+v*3.35,.42,.72,2.93,.08,a);
    box(cream,u*4.67,11.08+v*4.67,.48,.71,.12,.06,a);
  }
  for(let i=0;i<14;i++){
    const a=(i+.5)*Math.PI/14-Math.PI/2;
    box(gold,2*Math.sin(a),11+2*Math.cos(a),.78,.48,.28,.45,a);
  }
  box(slate,0,11.55,1.22,6.55,1.25,.4);
  for(const v of [10.94,12.16]) box(gold,0,v,1.43,6.7,.09,.16);
}

export function buildHall(s, g, lot, y, kind, warm){
  const {x0,x1,z0,z1} = lot, x=(x0+x1)/2, z=(z0+z1)/2, w=x1-x0, d=z1-z0;
  const inn=kind==='inn', oil=kind==='oil', tea=kind==='tea';
  const wall=inn?9:tea?4:6, rise=inn?4:tea?2.4:oil?1.6:3;
  const roof=inn?'#455166':oil?'#714234':tea?'#576762':'#903e2b';
  const face=oil?z0:z1, out=oil?-1:1;
  const strip=(c,u,h,offset,width,height,depth)=>s.box(c,x+u,y+h,face+out*offset,width,height,depth);
  if(!tea){
    s.box(inn?'#c59d77':oil?'#ab8561':'#d4bf98',x,y+wall/2,z,w,wall,d);
    s.box(stone,x,y+.34,z,w+.22,.68,d+.22);
    for(const side of [-1,1]){
      strip(timber,side*1.13,1.32,.11,.21,2.64,.24);
      strip(bronze,side*.73,1.1,.13,.1,.34,.08);
    }
    strip(timber,0,2.57,.1,2.65,.26,.26);
    strip(roof,0,2.96,.4,3.7,.18,1.45);
  }
  const bays=inn?6:oil?5:4;
  for(let i=0;i<=bays;i++){
    const u=(i/bays-.5)*(w-.4);
    // Leave the centre aisle clear at the entrance.
    if(Math.abs(u)<1.3 || tea) continue;
    strip(timber,u,wall/2,0,.24,wall,.28);
    strip(stone,u,.42,0,.42,.84,.49);
    for(const side of [-1,1]) if(Math.abs(u+side*1.2)<w/2)
      s.rod([x+u,y+wall-1.3,face],[x+u+side*1.2,y+wall,face],.11,timber);
  }
  for(const side of [-1,1]){
    const run=d/2+.85, angle=Math.atan2(rise,run);
    const roofZ=z+side*run/2;
    s.box(roof,x,y+wall+rise/2,roofZ,w+1.55,.24,Math.hypot(run,rise),side*angle,0,0);
    s.box(timber,x,y+wall-.1,z+side*run,w+1.65,.32,.23);
    // Close the gables behind sloped fascia.
    for(let i=0;i<10;i++)
      s.box(timber,x+side*(w/2-.09),y+wall+rise*(i+.5)/10,z,.18,rise/10,d*(1-i/10));
  }
  s.box(timber,x,y+wall+rise,z,w+1.8,.32,.38);
  if(tea){
    // Hang the split curtain from the eaves, leaving the NPC approach open.
    for(const side of [-1,1]){
      strip(timber,0,3.9,side*.76,w+.9,.24,.25);
      for(let j=0;j<8;j++){
        const u=side*(2.9+1.4*j);
        strip('#295353',u,3.45,.71,1.32,.94,.05);
        strip(gold,u,3.09,.75,1.32,.058,.04);
      }
      strip(timber,side*2.34,4.63,.81,.14,1.6,.16);
    }
    return;
  }
  if(oil){
    // A spoked press wheel mounted flat against the street wall.
    const point=a=>[x-6+1.94*Math.cos(a),y+3+1.94*Math.sin(a),face-.16];
    for(let i=0;i<20;i++){
      const a=i*Math.PI/10;
      s.rod(point(a),point(a+Math.PI/10),.125,timber);
      if(i%2===0) s.rod(point(a),[x-6,y+3,face-.16],.065,bronze);
    }
    strip(bronze,-6,3,.16,.5,.5,.25);
    for(let i=0;i<5;i++){
      const vx=x0+3+i*4.5;
      s.box(timber,vx,y+7.85,z,2.4,1.1,2.2);
      for(const h of [7.7,8,8.3]) s.box(bronze,vx,y+h,z,2.58,.09,2.48);
    }
  }
  if(inn){
    for(const u of [-3.1,3.1]){
      strip(timber,u,5,.72,.15,.15,1.6);
      strip('#98362a',u,3.96,1.39,1.1,2.04,.065);
      for(const h of [3.06,4.84]) strip(gold,u,h,1.43,1.1,.08,.04);
      s.box(gold,x+u,y+4,face+1.45,.51,.51,.05,0,0,Math.PI/4);
    }
  }
  for(const h of inn?[3.2,6.1]:[3.45]) strip(timber,0,h,.04,w,.24,.23);
  for(const u of inn?[-10,-6,-2,2,6,10]:oil?[4.5,8.4]:[-6,6]){
    for(const h of inn?[1.75,4.57,7.37]:[2.2]){
      if(inn && Math.abs(u)<3 && h<6) continue;
      strip(timber,u,h,.045,1.65,1.85,.15);
      g.box(warm,x+u,y+h,face+out*.14,1.35,1.54,.05);
      strip(timber,u,h,.18,.09,1.6,.08);
      strip(timber,u,h+.18,.18,1.4,.09,.08);
      strip(bronze,u,h-.94,.14,1.88,.14,.3);
      if(inn && h>4){
        strip(timber,u,h-.98,.37,2.4,.14,.91);
        strip(timber,u,h-.24,.8,2.4,.1,.1);
        for(let j=-3;j<=3;j++) strip(timber,u+j*.36,h-.6,.8,.065,.72,.07);
      }
    }
  }
}

export function crownMarket(s,g,dome,top,warm){
  const {x,z}=dome;
  for(const [dy,r,h,c] of [[0,3,.46,bronze],[.4,2.4,.42,gold],[2.42,2.4,.26,bronze]])
    s.cyl(x,top+dy,z,r,h,c);
  g.cyl(x,top+1.5,z,1.7,1.86,warm);
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5;
    s.cyl(x+1.76*Math.cos(a),top+1.5,z+1.76*Math.sin(a),.12,2,bronze);
  }
  s.cone(bronze,x,top+3.65,z,2.85,2.4);
  s.ball(gold,x,top+4.96,z,.45);
  s.cone(gold,x,top+5.8,z,.24,1.65);
}

// One repeating stone surface for the entire street. Staggered rows wrap at
// the edges so a joint never runs the full length of the town.
export function drawPaving(c, size, random){
  c.fillStyle='#66544c';
  c.fillRect(0,0,size,size);
  const stones=['#b19a83','#ab9583','#ac9989','#bca38e','#b49b84','#a89589'];
  const h=size/24;
  for(let row=0;row<24;row++){
    let x=row%2?-h:0;
    const y=row*h;
    for(let i=0;i<12;i++){
      const w=h*(2*(i+1)-(row%2)+(i===11?0:random()*.52-.26))-x;
      const color=stones[Math.floor(random()*stones.length)];
      for(const left of x<0?[x,x+size]:[x]){
        c.fillStyle=color;
        c.beginPath(); c.roundRect(left+1,y+1,w-2,h-2,3); c.fill();
        c.fillStyle='#fff2d344'; c.fillRect(left+3,y+1,w-6,1.6);
        c.fillStyle='#3c251535'; c.fillRect(left+3,y+h-3,w-6,2);
      }
      x+=w;
    }
  }
}
