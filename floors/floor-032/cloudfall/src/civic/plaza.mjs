// AI 協作，原版已由層主審閱。木骨街廓與廣場共用色彩與批次材質。
import {OAK,LIME,STONE,TILE,GLASS,PLANK,BRASS,PAVE} from '../city/batch.mjs'
import {draw,oak,beamwood,slate,red,green,brass,wool,iron,earth,tau} from './detail.mjs'
import {at} from './plots.mjs'
export const names=['共用烤爐','毯商','木材','託運','香梨','借籃','天瀑環廊','東水車','飲水','公用菜畦']
const boards={oven:0,clothes:1,logs:2,port:3,pears:4,herbs:5,view:6,wheel:7,garden0:9}
const accents={gate:0x987144,home:0x638066,hill:0x406571,root:0x785038,station:0x9b5741,easttown:0x566887,view:0x42817d,forge:0x984534,garden:0x6d8644}
function pave(ctx,p,{q,tri},accent){
  const n=48,d=p.pad
  const pos=(r,i)=>{
    const u=r*Math.sin(tau*i/n),v=r*Math.cos(tau*i/n)
    return [u,r===d?ctx.height(...at(p,u,v))-p.y+.009:0,v]
  }
  // 工坊使用整齊方磚、農圃留夯土，環廊與泉庭才鋪彩色嵌石。
  const farm=p.node==='garden'
  if(farm||!p.id.startsWith('spring-')&&p.id!=='view'&&p.id!=='bell'){
    const fill=farm?0x977752:p.id==='wheel'?0x988877:0xbca586
    for(let i=0;i<n;i++){
      const a=pos(d,i),b=pos(d,i+1),c=pos(d-.8,i+1),e=pos(d-.8,i)
      q(a,b,c,e,farm?0x827357:0x9a8a72,farm?LIME:STONE)
      const uv=v=>[v[0],v[2]]
      // 面內統一材質座標，避免石縫在每片三角形重複。
      const o=[0,0,0]
      tri(o,c,e,fill,farm?LIME:PAVE,[0,0],uv(c),uv(e))
    }
    return
  }
  const bands=[[d-.8,slate],[d-1.08,accent],[d-1.16,wool],[d-1.68,0xb7a083],[d-1.79,accent],[.87,0xbba587],[.69,slate]]
  for(let i=0;i<n;i++){
    let prev=d
    for(const [r,c] of bands){
      const a=pos(prev,i),b=pos(prev,i+1),u=pos(r,i),v=pos(r,i+1)
      if(r===d-1.68){
        tri(a,b,u,i%2?c:accent)
        tri(u,b,v,i%2?accent:c)
      }else q(a,b,v,u,c,c===slate?STONE:PAVE)
      prev=r
    }
    tri(pos(prev,i),pos(prev,i+1),[0,0,0],accent)
  }
}
function plaque({box,q},id,x,y,z,w=1.84){
  const h=w*.46
  box(x,y,z,w+.10,h+.09,.097,beamwood)
  q([x-w/2,y-h/2,z+.052],[x+w/2,y-h/2,z+.052],[x+w/2,y+h/2,z+.052],[x-w/2,y+h/2,z+.052],wool,8+boards[id],1,1)
}
function spring(o,p,accent){
  const {vessel,line,boxseat,box}=o
  vessel(0,0,0,[[0,1.57],[.16,1.57],[.22,1.39],[.63,1.39],[.68,1.51],[.80,1.51],[.81,1.17],[.46,1.17]],0xaa967d,STONE,20)
  vessel(0,0,0,[[.33,1.405],[.46,1.405]],accent,LIME,20)
  vessel(0,.60,0,[[0,1.188],[.008,0]],0x559999,GLASS,20)
  vessel(0,0,0,[[.51,.52],[.83,.44],[.91,.33],[1.66,.32],[1.78,.45],[1.86,.45],[1.95,.33],[2.31,.31],[2.34,0]],slate,STONE)
  vessel(0,2.2,0,[[0,.34],[.16,.47],[.24,.47],[.31,.3],[.66,.19],[1.01,0]],brass,BRASS)
  for(const s of [-1,1]){
    boxseat(s*(p.r-1.05),0,2.31,true)
    for(const k of [-1,1])box(s*(p.r-.79),.78,k*.93,.13,.72,.14,beamwood)
    box(s*(p.r-.79),.93,0,.114,.23,2.32,oak,PLANK)
    line([0,1.53,.29*s],[0,1.48,.65*s],.136,brass,BRASS)
    const pt=t=>[0,1.48-.88*t*t,s*(.65+.32*t)]
    for(let i=0;i<9;i++)line(pt(i/9),pt((i+1)/9),.058,0x9ad7d5,GLASS)
    vessel(0,.603,s*.97,[[0,.176],[.017,.116],[.033,.10]],0xb5d7cd,GLASS)
  }
}
function stall(o,p,accent){
  const {box,q,line,tri,garland,vessel,bed,tub}=o
  const id=p.id
  for(const sign of [-1,1]){
    bed(sign*3.76,.005,.82,.96,2.41,2,true)
    for(const z of [-2.59,-.53]){
      box(sign*2.64,1.35,z,.16,2.96,.16,beamwood)
      line([sign*2.64,1.94,z],[sign*2.01,2.62,z],.12,oak)
      box(sign*2.64,.17,z,.36,.48,.36,slate,STONE)
    }
    box(0,2.59,-1.56+1.03*sign,5.64,.14,.17,oak)
    line([2.64*sign,2.59,-2.59],[2.64*sign,2.59,-.53],.13,oak)
  }
  if(id!=='oven'){
    for(let i=0;i<11;i++){
      const x=(i-5.5)*.56,col=i%2?wool:accent
      const a=(t,j)=>[x+j*.56,3.37-.69*t-.13*Math.sin(t*Math.PI),-2.9+t*2.75]
      for(let j=0;j<4;j++)q(a(j/4,0),a(j/4,1),a((j+1)/4,1),a((j+1)/4,0),col)
      q(a(1,0),a(1,1),[x+.56,2.41,-.15],[x,2.41,-.15],col)
      tri([x+.56,2.41,-.15],[x,2.41,-.15],[x+.28,2.27,-.15],col)
    }
    for(const s of [-1,1]){
      line([2.64*s,2.59,-2.59],[2.64*s,3.12,-2.59],.12,oak)
      line([2.64*s,3.12,-2.59],[2.64*s,2.29,-.53],.09,oak)
    }
    box(0,.42,-.86,4.88,.85,.82,oak,PLANK)
    box(0,.89,-.86,5.09,.12,.95,beamwood)
    for(const i of [-2,-1,0,1,2])box(1.1*i,.43,-.436,.12,.87,.12,beamwood)
    plaque(o,id,0,2.81,-.114,1.48)
  }
  if(id==='pears'||id==='herbs'){
    for(let i=0;i<5;i++)tub(i-2,.96,-.85,1.16,id==='pears'?[1,0,2,0,3][i]:-1)
    for(let i=0;i<3;i++)bed((i-1)*1.6,.03,-2.05,1.57,.96,3,id==='herbs')
    garland(0,2.46,-1.63,5.2,9,.28)
  }else if(id==='clothes'){
    garland(0,2.55,-2.59,5.28,6,.21,true)
    for(let i=0;i<4;i++)for(let j=0;j<=i%3+1;j++)box((i-1.5)*1.17,.998+.097*j,-.87,.94,.093,.79,[green,red,wool,brass][(i+j)%4],LIME)
  }else if(id==='oven'){
    box(0,.55,-1.63,4.9,1.14,2.2,slate,STONE)
    box(0,1.13,-1.59,5.14,.18,2.29,0xc89d7c,STONE)
    vessel(0,1.21,-1.6,[[0,1.17],[.73,1.11],[1.18,.91],[1.45,.56],[1.56,0]],0xb6724e,STONE,16)
    box(.32,2.91,-1.74,.69,1.57,.67,slate,STONE)
    box(.32,3.72,-1.74,.83,.18,.83,0xac8864,STONE)
    const pt=(i,r,z)=>[r*Math.cos(Math.PI*i/13),1.2+r*Math.sin(Math.PI*i/13),z]
    for(let i=0;i<13;i++){
      q(pt(i,.91,-.16),pt(i+1,.91,-.16),pt(i+1,.67,-.16),pt(i,.67,-.16),i%2?0xbd916b:0xe0bd90)
      q(pt(i,.91,-.16),pt(i+1,.91,-.16),pt(i+1,.91,-1.17),pt(i,.91,-1.17),0x95583b,STONE)
      tri(pt(i,.67,-.165),pt(i+1,.67,-.165),[0,1.2,-.165],0x342521)
    }
    for(const i of [-1,0,1]){
      box(i*.26,1.26,-.147,.29,.097,.08,red)
      tri([i*.26-.10,1.29,-.13],[i*.26+.09,1.29,-.13],[i*.26+.08,i===0?1.71:1.59,-.15],0xe5a548)
    }
    for(const s of [-1,1])tub(s*1.67,1.23,-1.02,1.3,s>0?2:0)
    plaque(o,id,0,2.78,-.26,2.1)
  }else{
    for(let i=0;i<5;i++){
      const x=(i-2)*.96
      if(id==='logs'){
        for(let j=0;j<4;j++){
          const y=1.14+.36*j
          const pt=(a,z)=>[x+Math.cos(a)*.187,y+Math.sin(a)*.187,z]
          for(let k=0;k<9;k++){
            const a=k*tau/9,b=(k+1)*tau/9
            q(pt(a,-2.44),pt(a,-.38),pt(b,-.38),pt(b,-2.44),beamwood,OAK)
            tri(pt(a,-.38),pt(b,-.38),[x,y,-.38],0xc89e6c)
          }
        }
      }else{
        const h=.59+.21*(i%3)
        box(x,.95+h/2,-.95,.86,h,.94,[red,oak,slate][i%3],PLANK)
        for(const s of [-1,1])box(x+s*.26,.95+h/2,-.95,.077,h+.03,.972,iron)
        box(x,1.02+h,-.95,.39,.093,.19,brass,BRASS)
      }
    }
  }
}
function garden(o,p){
  const {box,line,plant,bed,tub}=o
  for(const s of [-1,1]){
    for(const t of [-1,1])bed(s*2.14,0,t*1.69,3.26,1.54,7,t===s&&p.id!=='garden0')
    box(s*2.54,1.37,-3.57,.18,3.18,.18,beamwood)
    line([s*2.54,2.08,-3.57],[s*1.85,2.78,-3.57],.14,oak)
    tub(s*3.16,.418,1.66,1)
  }
  box(0,2.85,-3.57,5.6,.23,.21,beamwood)
  for(let i=-5;i<=5;i++){
    box(i*.5,2.99,-3.57,.14,.17,1.02,oak)
    plant(i*.5,2.93,-3.39,.53,true)
  }
  if(p.id==='garden0')plaque(o,p.id,0,2.71,-3.13,1.74)
}
export function build(ctx,g,p){
  const o=draw(ctx,g,p),{box,boxseat,vessel,line,garland,tub}=o,accent=accents[p.node]||green
  if(p.pad)pave(ctx,p,o,accent)
  if(p.id.startsWith('spring-'))spring(o,p,accent)
  else if(p.id.startsWith('garden'))garden(o,p)
  else if(p.kind==='table'){
    for(const s of [-1,1]){
      boxseat(0,s,4.08)
      for(const t of [-1,1])box(s*1.48,.21,t*.39,.14,1.31,.14,beamwood)
    }
    box(0,.88,0,4.1,.14,1.14,oak,PLANK)
    for(const s of [-1,1]){
      box(s*1.19,.962,0,.56,.022,1.13,s>0?green:red,LIME)
      for(const t of [-1,1])vessel(s*1.19,.975,t*.33,[[0,.18],[.049,.23],[.052,0]],wool)
    }
    if(p.role==='guild'){
      box(0,.985,0,.84,.052,.59,0x927045)
      box(0,1.03,0,.79,.052,.55,wool,LIME)
      for(let i=-2;i<=2;i++)box(0,1.059,i*.083,.62,.008,.014,iron)
      vessel(.57,.955,-.09,[[0,.07],[.11,.084],[.153,.044],[.174,0]],iron)
      line([.57,1.12,-.09],[.65,1.43,-.17],.023,brass)
    }else{
      tub(0,.955,0,.92,0)
      for(const s of [-1,1])for(const t of [-1,1]){
        vessel(s*1.19,1.02,t*.33,[[0,.14],[.074,.124],[.125,0]],p.role==='bakery'?0xc88946:0xad6f35)
        vessel(s*1.68,.95,t*.32,[[0,.087],[.18,.099],[.18,.078],[.13,.074],[.13,0]],0x7b6256)
      }
    }
  }else if(p.id==='view'){
    const pt=(j,r,h)=>[r*Math.sin(j*tau/20),h,-r*Math.cos(j*tau/20)]
    for(const i of [-6,-5,-4,-3,-2,-1,1,2,3,4,5,6]){
      const x=pt(i,4.13,0)[0],z=pt(i,4.13,0)[2]
      box(x,1.49,z,.23,4.06,.23,beamwood)
      box(x,.19,z,.38,.85,.38,slate,STONE)
      box(x,3.33,z,.36,.17,.37,brass,BRASS)
      if(i===-1||i===6)continue
      for(const h of [.48,1.05,3.42])line(pt(i,4.13,h),pt(i+1,4.13,h),.114,oak)
      for(let j=0;j<4;j++){
        const a=i+.25*j
        o.q(pt(a,3.33,3.81),pt(a+.25,3.33,3.81),pt(a+.25,4.62,3.39),pt(a,4.62,3.39),green,TILE)
      }
    }
    line(pt(-1,4.13,3.36),pt(1,4.13,3.36),.21,oak)
    line(pt(-1,4.13,1.05),pt(1,4.13,1.05),.127,oak)
    plaque(o,'view',0,3.46,-3.74,1.89)
  }else if(p.id==='bell'){
    for(const s of [-1,1])for(const t of [-1,1]){
      box(s*2.5,1.81,t*2.5,.32,3.76,.32,beamwood)
      box(s*2.5,.38,t*2.5,.58,.89,.58,slate,STONE)
      box(s*2.5,3.62,t*2.5,.71,.29,.71,brass,BRASS)
      line([s*2.5,3.62,t*2.5],[0,4.36,0],.21,oak)
    }
    for(const s of [-1,1]){
      box(0,3.62,s*2.5,6.32,.21,.22,oak)
      box(2.5*s,3.62,0,.22,.21,6.32,oak)
      garland(0,3.55,s*2.5,5,10,.27)
    }
    vessel(0,3.56,0,[[0,4.56],[.43,3.02],[1.68,1.04],[2.17,0]],green,TILE,8)
    vessel(0,5.54,0,[[0,.36],[.31,.24],[.70,0]],brass,BRASS)
    vessel(0,0,0,[[0,1.32],[.34,1.32],[.44,1.17],[.46,0]],slate,STONE)
    vessel(0,1.14,0,[[0,1.12],[.19,1.16],[.46,.88],[1.63,.72],[1.94,.39],[2.07,0]],brass,BRASS,16)
    for(const y of [1.39,2.56,2.64])vessel(0,y,0,[[0,y<2?1.12:.82],[.05,y<2?1.05:.82]],beamwood,BRASS,16)
    box(0,3.66,0,.22,1.47,.22,iron)
    box(0,1.14,0,.13,.81,.13,iron)
  }else if(p.id==='wheel')mill(o)
  else stall(o,p,accent)
}
function mill(o){
  const {box,line,q}=o
  box(.28,.16,.46,9.31,.39,3.69,slate,STONE)
  for(const s of [-1,1]){
    box(.28,.42,.46+s*1.75,9.31,.31,.24,0x908877,STONE)
    box(.28+4.53*s,.42,.46,.24,.31,3.62,0x908877,STONE)
    box(1,1.81,s*1.42,.33,3.66,.38,beamwood)
    for(const i of [-1,1])line([1+i*.98,.02,s*1.42],[1,3.46,s*1.42],.23,oak)
    box(1,3.52,s*1.42,.62,.55,.47,brass,BRASS)
    box(-1.47,7.09,s*.65,5.63,.57,.14,beamwood)
    for(let i=0;i<5;i++)box(-3.45+i*1.08,7.07,s*.66,.14,.71,.18,iron)
  }
  box(.28,.414,.46,9.05,.032,3.48,0x508c8a,GLASS)
  box(1,3.54,0,.39,.39,3.77,iron)
  box(-3.85,3.13,0,2.23,6.66,2.26,slate,STONE)
  box(-3.85,6.48,0,2.49,.52,2.54,0xa38a72,STONE)
  o.vessel(-3.85,6.71,0,[[0,1.13],[1.39,1.13],[1.41,0]],oak,PLANK,12)
  for(const h of [6.88,7.87])o.vessel(-3.85,h,0,[[0,1.17],[.15,1.17]],iron,BRASS,12)
  o.vessel(-3.85,8.13,0,[[0,1.43],[.79,0]],green,TILE,12)
  box(-1.49,6.88,0,5.72,.18,1.33,oak,PLANK)
  box(-.71,7.11,0,4.18,.065,1.15,0x62a7ad,GLASS)
  for(let i=0;i<12;i++){
    const pt=(j,z)=>[1.37+.72*j/12,7.14-.92*(j/12)**2,z]
    q(pt(i,-.56),pt(i+1,-.56),pt(i+1,.56),pt(i,.56),0x82b8bd,GLASS)
    for(let j=0;j<5;j++)line(pt(i,j*.23-.47),pt(i+1,j*.23-.47),.021,0xbbd8d8,GLASS)
  }
  plaque(o,'wheel',-3.84,2.56,1.18,1.86)
}
export function rotor(g){
  const {beam,box}=g.local({x:0,y:0,z:0,dx:0,dz:1})
  const at=(i,r,z)=>[r*Math.sin(tau*i/32),r*Math.cos(tau*i/32),z]
  for(const s of [-1,1]){
    const z=s*.76
    for(let i=0;i<32;i++){
      beam(at(i,2.71,z),at(i+1,2.71,z),.26,oak)
      beam(at(i,2.74,z+s*.14),at(i+1,2.74,z+s*.14),.055,iron,OAK,.15)
      if(i%2===0){
        beam(at(i,0,z),at(i,2.64,z),.143,beamwood)
        box(...at(i,2.72,z+s*.19),.105,.11,.09,brass,BRASS)
      }
    }
    box(0,0,z,.74,.74,.41,oak)
  }
  for(let i=0;i<32;i++)for(let j=0;j<2;j++){
    beam(at(i,2.67+j*.18,-.8),at(i,2.67+j*.18,.8),.18,oak,OAK,.18,true)
  }
}
