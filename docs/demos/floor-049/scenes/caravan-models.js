// Floor 049 · night-road caravan. ai_assisted: true · human_reviewed: false
// Unit-local +X points forwards. All convoys share these instance buffers.
export function caravanModels({THREE:T,group,material,camera},count){
  const pi=Math.PI, sides=[-1,1];
  const wood=0x81512e, oak=0xb48049, iron=0x343339, brass=0xdba951, leather=0x482c20;
  const batches=[];
  function batch(name,geometry,capacity){
    const m=new T.InstancedMesh(geometry,material,capacity);
    m.name='Caravans / '+name;
    m.frustumCulled=false;
    m.setColorAt(0,new T.Color());
    m.instanceColor.setUsage(T.DynamicDrawUsage);
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    m.count=0;
    group.add(m); batches.push(m);
    return m;
  }
  // At 133 m spacing per lane, at most four convoys are within 90 m.
  const cube=batch('joinery',new T.BoxGeometry(),count*12+640);
  const round=batch('figures',new T.SphereGeometry(1,10,7),count*14+384);
  const post=batch('limbs',new T.CylinderGeometry(1,1,1,9),count*16+512);
  const rim=batch('tyres',new T.TorusGeometry(.54,.061,6,20),count*8);
  const cover=batch('canvas',new T.CylinderGeometry(1,1,1,12,1,false,0,pi).rotateZ(pi/2),count*5+48);
  const root=new T.Matrix4(), local=new T.Matrix4(), world=new T.Matrix4();
  const q=new T.Quaternion(), rot=new T.Euler(), pos=new T.Vector3(), size=new T.Vector3();
  const axis=new T.Vector3(0,1,0), direction=new T.Vector3(), color=new T.Color();
  const positions=Array.from({length:5},()=>new T.Vector3());
  const transforms=positions.map(()=>new T.Matrix4());
  const visibleScale=new Float32Array(5);
  const hand=new T.Vector3(), bit=new T.Vector3();
  let close=false;
  function stamp(m,c,x,y,z,a,b,d){
    local.compose(pos.set(x,y,z),q,size.set(a,b,d));
    const k=m.count++;
    m.setMatrixAt(k,world.multiplyMatrices(root,local));
    m.setColorAt(k,color.setHex(c));
  }
  function part(m,c,x,y,z,a,b,d,tilt=0,roll=0){
    q.setFromEuler(rot.set(roll,0,tilt));
    stamp(m,c,x,y,z,a,b,d);
  }
  function rod(c,r,x,y,z,u,v,w){
    direction.set(u-x,v-y,w-z);
    const len=direction.length();
    q.setFromUnitVectors(axis,direction.normalize());
    stamp(post,c,(x+u)/2,(y+v)/2,(z+w)/2,r,len,r);
  }
  function lantern(x,y,z){
    for(const s of sides)part(post,brass,x,y+s*.15,z,.12,.045,.12);
    for(const s of sides)rod(iron,.014,x,y-.15,z+s*.1,x,y+.15,z+s*.1);
  }
  function walker(lead,phase,trim){
    const cloth=lead?0x30495b:0x714836, skin=0xcb9065;
    const bounce=.035*Math.sin(phase*2), hip=.87+bounce;
    part(post,cloth,0,hip+.23,0,.236,.65,.236);
    part(round,skin,.025,hip+.69,0,.164,.213,.162);
    part(post,leather,0,hip+.86,0,.293,.06,.293);
    if(!lead)part(cube,0x826341,-.255,hip+.36,0,.34,.64,.55);
    if(!close){
      for(const s of sides)rod(leather,.095,0,hip,s*.117,.287*s*Math.sin(phase),.06,s*.117);
      return;
    }
    part(round,0x342322,-.056,hip+.74,0,.169,.214,.187);
    part(round,skin,.18,hip+.68,0,.04,.046,.04);
    part(post,lead?0x71442c:0x524338,0,hip+.944,0,.19,.14,.19);
    part(post,trim,0,hip+.91,0,.194,.05,.194);
    part(post,leather,0,hip+.12,0,.252,.09,.252);
    part(cube,brass,.251,hip+.12,0,.033,.081,.1);
    part(round,trim,0,hip+.496,0,.245,.097,.301);
    if(lead)rod(wood,.024,.3,.42,.28,.3,2.12,.28);
    else part(post,0xc7ac7c,-.26,hip+.71,0,.115,.69,.115,0,pi/2);
    for(const s of sides){
      part(round,iron,.165,hip+.734,s*.071,.019,.022,.016);
      if(!lead)part(cube,leather,-.266,hip+.39,s*.17,.369,.74,.047);
      const swing=s*Math.sin(phase), lift=Math.max(0,s*Math.cos(phase));
      const foot=.287*swing, ankle=.114+.123*lift, knee=.15*swing+.13*lift+.057;
      rod(0x40373a,.105,0,hip,s*.117,knee,.51+lift*.05,s*.117);
      rod(leather,.086,knee,.51+lift*.05,s*.117,foot,ankle,s*.117);
      part(round,0x34231f,foot+.056,ankle-.038,s*.117,.156,.081,.096);
      const elbow=-.12*swing-.045;
      rod(cloth,.096,0,hip+.456,s*.238,elbow,hip+.18,s*.294);
      const hx=s>0 ? (lead ? .30 : .37) : (lead ? -.27 : .086-.26*swing);
      const hy=s>0 ? 1.2 : (lead ? hip+.09 : hip-.081);
      if(lead && s<0)hand.set(hx,hy,s*.285).applyMatrix4(root);
      rod(leather,.073,elbow,hip+.18,s*.294,hx,hy,s*.285);
      part(round,skin,hx,hy,s*.285,.078,.084,.07);
    }
    if(!lead)rod(iron,.018,.37,1.2,.3,.37,1.33,.34);
  }
  function buildHorse(phase,trim,index){
    const coat=[0x955236,0x56392d,0xa68158,0x693b25][index%4], mane=0x291e1d;
    const bob=.043*Math.sin(phase*2), neck=1.67+bob;
    part(round,coat,-.13,1.23+bob*.5,0,1.02,.46,.415);
    part(round,coat,-.72,1.24,0,.46,.49,.427);
    part(round,coat,.54,1.24,0,.4,.49,.404);
    part(round,coat,.76,neck,0,.31,.666,.281,-.53);
    part(round,coat,1.184,neck+.265,0,.426,.214,.194,-.69);
    part(round,0x42312b,1.47,neck+.031,0,.184,.15,.159,-.46);
    part(round,mane,-1.123,1.046,0,.122,.532,.124,-.32+.13*Math.sin(phase));
    for(const s of sides)for(const front of sides){
      // Four-beat walk: opposite sides alternate and the hind hoof leads.
      const a=phase+(s<0?pi:0)+(front<0?pi/2:0);
      const lift=Math.max(0,Math.cos(a)), x=front>0?.57:-.737, z=s*.255;
      const hoof=x+.35*Math.sin(a), y=.086+.166*lift;
      const joint=x+.146*Math.sin(a)+(front>0?.045+.18*lift:-.144);
      rod(coat,.111,x,1.24,z,joint,.599+lift*.106,z);
      rod(mane,.067,joint,.599+lift*.106,z,hoof,y,z);
      if(close){
        part(round,coat,x,1.04,z,.194,.334,.142);
        part(round,coat,joint,.599+lift*.106,z,.09,.11,.084);
        part(post,iron,hoof+.014,y,z,.098,.15,.098);
      }
    }
    if(!close)return;
    bit.set(1.388,neck+.09,-.18).applyMatrix4(root);
    part(round,mane,.586,neck+.082,0,.19,.59,.197,-.52);
    part(cube,trim,-.14,1.634,0,.81,.113,.81);
    for(const s of sides){
      part(round,mane,1.001,neck+.537,s*.112,.059,.157,.061,-.17);
      part(round,0x15131a,1.224,neck+.337,s*.169,.046,.046,.028);
      part(round,0xfbeac9,1.24,neck+.352,s*.194,.011,.012,.008);
      part(round,mane,1.57,neck+.065,s*.114,.042,.027,.02);
      rod(leather,.029,1.01,neck+.46,s*.16,1.42,neck+.048,s*.17);
      rod(leather,.032,1.36,neck+.179,s*.17,1.51,neck+.22,0);
      rod(oak,.021,1.388,neck+.09,s*.18,.48,1.4,s*.417);
      rod(leather,.076,.38,1.64,s*.26,.64,1.025,s*.397);
      part(round,brass,.604,1.14,s*.427,.079,.079,.04);
      part(cube,trim,-.14,1.454,s*.401,.81,.35,.06);
      part(cube,brass,-.14,1.301,s*.436,.82,.045,.024);
      part(cube,leather,-.12,1.403,s*.445,.098,.525,.064);
    }
  }
  function wagon(covered,travel,trim){
    part(cube,wood,0,.918,0,3.76,.25,1.92);
    part(cube,oak,0,1.217,0,3.59,.44,1.86);
    if(covered){
      part(cube,0xceb990,-.15,1.69,0,3.2,.68,1.89);
      part(cover,0xead5ac,-.15,2.006,0,3.22,.728,.974);
    }else{
      part(cube,0x935f32,-.85,1.8,0,1.46,.82,1.56);
      part(cube,trim,.73,1.704,0,1.51,.562,1.56);
      part(post,0xba9867,.73,2.092,0,.214,1.66,.214,0,pi/2);
    }
    for(const a of sides)for(const s of sides){
      const x=a*1.18,z=s*1.067;
      part(rim,iron,x,.605,z,1,1,1);
      const spokes=close ? 5 : 2;
      for(let k=0;k<spokes;k++)part(cube,oak,x,.605,z,1.035,.056,.063,k*pi/spokes-travel/.6);
      if(!close)continue;
      part(post,wood,x,.605,z,.134,.233,.134,0,pi/2);
      part(post,brass,x,.605,z+s*.123,.082,.05,.082,0,pi/2);
    }
    if(!close)return;
    for(const s of sides){
      part(cube,leather,0,1.068,s*.951,3.8,.104,.082);
      part(cube,wood,0,1.434,s*.951,3.8,.114,.11);
      part(post,iron,s*1.18,.605,0,.077,2.18,.077,0,pi/2);
      for(const x of [-1.71,-.69,.42,1.71])
        part(cube,wood,x,1.24,s*.986,.105,.638,.09);
      if(covered){
        part(cube,trim,-.15,1.942,s*.961,3.23,.14,.044);
        part(cube,brass,-.15,1.845,s*.968,3.23,.041,.047);
        part(cube,0x382722,s*1.608-.15,1.743,0,.033,.63,1.088);
      }else{
        part(cube,leather,-.85+s*.483,1.85,0,.088,.82,1.63);
        part(cube,oak,-.85,1.824,s*.8,1.56,.095,.071,.468);
        part(cube,leather,.73+s*.419,1.929,0,.076,.782,1.693);
      }
    }
    if(covered)for(const x of [-1.72,-.77,.39,1.42]){
      part(cover,leather,x,2.007,0,.073,.75,.993);
      for(const s of sides)part(cube,leather,x,1.714,s*.982,.068,.594,.042);
    }
    else rod(iron,.036,-1.7,1.443,1,-2,1.443,1);
  }
  const from=new T.Vector3(),to=new T.Vector3();
  function hitch(a,b,x1,y1,z1,x2,y2,z2,r){
    const scale=Math.min(visibleScale[a],visibleScale[b]);
    if(!scale)return;
    from.set(x1,y1,z1).applyMatrix4(transforms[a]);
    to.set(x2,y2,z2).applyMatrix4(transforms[b]);
    rod(wood,r*scale,from.x,from.y,from.z,to.x,to.y,to.z);
  }
  return {
    begin(){ for(const m of batches)m.count=0; },
    unit(u,x,y,z,yaw,fade,travel,index,trim,lamp){
      root.compose(pos.set(x,y,z),q.setFromAxisAngle(axis,yaw),size.setScalar(fade));
      transforms[u].copy(root);
      const distance=camera.position.distanceTo(pos);
      close=distance<90;
      visibleScale[u]=distance<520 ? fade : 0;
      if(u===0)hand.y=NaN;
      if(u===1)bit.y=NaN;
      if(visibleScale[u]){
        if(u===1)buildHorse(travel*2*pi/1.54+index,trim,index);
        else if(u===2 || u===3)wagon(u===2,travel,trim);
        else walker(u===0,travel*2*pi/1.26+index+u,trim);
        if(lamp && close)lantern(...lamp);
      }
      return lamp?positions[u].set(...lamp).applyMatrix4(root):null;
    },
    link(){
      root.identity();
      if(Number.isFinite(hand.y+bit.y)){
        from.lerpVectors(hand,bit,.5);
        from.y-=.18;
        const r=.018*Math.min(visibleScale[0],visibleScale[1]);
        for(const p of [hand,bit])rod(leather,r,p.x,p.y,p.z,from.x,from.y,from.z);
      }
      for(const s of sides)hitch(1,2,.51,1.12,s*.483,1.8,.9,s*.72,.042);
      hitch(2,3,-1.83,.88,0,1.83,.88,0,.076);
    },
    end(){
      for(const m of batches){
        if(!m.count)continue;
        for(const attr of [m.instanceMatrix,m.instanceColor]){
          attr.clearUpdateRanges();
          attr.addUpdateRange(0,m.count*attr.itemSize);
          attr.needsUpdate=true;
        }
      }
    }
  };
}
