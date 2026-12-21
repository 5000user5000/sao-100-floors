// AI 協作，原版已由層主審閱。工坊與材料陳列。所有器物僅作生活場景表現。
import {OAK,PLANK,LIME,BRASS} from './batch.mjs'
export function workshops({box,beam,q,A,W,Z,Y,id,base,trim,top,ivory,dark,brass,oak,iron,pot,disk,jar,sprig,panel,runner}){
  const copper=0xbc6d38,teal=0x4c9385
  function caseBag(x,y,z,w,h,d,c){
    box(x,y+h*.5,z,w,h,d,c,LIME)
    for(const i of [-1,1]){
      const a=x+i*w*.28
      box(a,y+h*.5,z,.071,h+.018,d+.027,dark)
      box(a,y+h*.59,z+d*.5+.019,.121,.113,.032,brass,BRASS)
      box(a,y+h*.59,z+d*.5+.036,.067,.061,.014,dark)
    }
    for(const a of [-.14,.14])box(x+a,y+h+.053,z,.042,.11,.05,dark)
    box(x,y+h+.107,z,.327,.036,.05,dark)
  }
  function chime(x,y,z,hook,r,c){
    beam([x,hook,z],[x,y-.22,z],.018,brass)
    pot(x,y,z,r,[[0,1],[.19,.99],[.48,.79],[1.28,.61],[1.55,0]],c,BRASS,6)
    pot(x,y+.028,z,r,[[0,1.03],[.12,1]],ivory,BRASS,6)
    box(x,y-.155,z,.067,.074,.064,brass)
    q([x-.067,y-.185,z],[x+.067,y-.185,z],[x+.113,y-.48,z+.017],[x-.018,y-.52,z+.017],c===brass?trim:ivory)
  }
  function cluster(x,y,z,r,c){
    pot(x,y,z,r,[[0,1],[.31,.91],[.36,0]],iron,OAK,7)
    for(const [dx,h,v,k] of [[-.44,1.56,.15,trim],[.05,2.57,-.18,c],[.44,.98,.25,0x79cbca]]){
      const pt=(i,a,f)=>[x+r*(dx*(1+f*.6)+a*Math.cos(i*Math.PI*.4)),y+r*(.26+h*f),z+r*(v+a*Math.sin(i*Math.PI*.4))]
      for(let i=0;i<5;i++){
        q(pt(i,.28,0),pt(i+1,.28,0),pt(i+1,.35,.71),pt(i,.35,.71),k,BRASS)
        q(pt(i,.35,.71),pt(i+1,.35,.71),pt(0,0,1),pt(0,0,1),k,BRASS)
      }
    }
  }
  if(id==='forge'){
    const z=panel(0,2.47,3.9,2.11,base)
    box(0,3.13,z+.048,3.64,.14,.11,dark)
    // 車縫帶、扣具和待補的旅行箱。
    for(const [j,h] of [1.32,1,.73,1.45,1.12].entries()){
      const x=j*.38-1.5,c=[oak,trim,top,dark,copper][j]
      box(x,3.13-h/2,z+.123,.18,h,.053,c,LIME)
      box(x,3.13,z+.143,.074,.074,.091,brass,BRASS)
      box(x,3.25-h,z+.16,.26,.194,.04,brass,BRASS)
      box(x,3.25-h,z+.186,.18,.113,.027,c)
    }
    for(const x of [.72,1.42]){
      box(x,3.13,z+.115,.093,.121,.145,brass)
      disk(x,2.88,z+.159,.26,oak,.113,12)
      for(const r of [.26,.21,.16])disk(x,2.88,z+.164,r,copper,r-.037,12)
    }
    caseBag(-.96,Y,Z,1.18,.71,.59,0xae6239)
    caseBag(2.33,.95,-.57,1.1,.55,.59,trim)
    for(const [x,y,z,c] of [[.67,Y,Z,brass],[1.22,Y,Z-.12,iron],[1.65,Y,Z+.12,copper],[-1.98,.95,1.73,oak]]){
      pot(x,y,z,.2,[[0,1],[.23,1],[.23,.64],[1.52,.64],[1.52,1],[1.76,1],[1.76,0]],c,BRASS)
    }
    box(-2.86,.983,1.7,.88,.066,1.03,trim,LIME)
  }else if(id==='store'||id==='woods'){
    const mill=id==='store',z=panel(0,2.44,4.23,2.39,mill?dark:base)
    if(mill){
      // 車輪由軸心掛在木牆上，旁邊是按色澤與寬度排列的板材樣本。
      const x=-.84,y=2.42
      for(let j=0;j<6;j++){
        const a=Math.PI*j/6,u=.91*Math.cos(a),v=.91*Math.sin(a)
        beam([x-u,y-v,z+.047],[x+u,y+v,z+.047],.074,top,OAK,.079)
      }
      for(let i=0;i<18;i++){
        const p=(j,r,d)=>[x+r*Math.cos(Math.PI*j/9),y+r*Math.sin(Math.PI*j/9),z+d]
        for(const r of [.831,.99])q(p(i,r,.009),p(i+1,r,.009),p(i+1,r,.092),p(i,r,.092),oak)
      }
      disk(x,y,z+.092,.99,oak,.831,18);disk(x,y,z+.096,.982,brass,.945,18)
      box(x,y,z+.11,.29,.29,.22,iron);disk(x,y,z+.221,.098,brass,0,8)
      box(1.03,1.73,z+.124,1.63,.108,.264,oak)
      for(const [i,h] of [.71,.9,1.36,1.57,1.23].entries())
        box(.41+.3*i,1.784+h/2,z+.103,.26,h,.174,[ivory,top,copper,trim,oak][i],PLANK)
      for(let i=0;i<4;i++)box(-.91+.063*i,Y+.08+i*.16,Z,2.18-i*.21,.16,.487,i%2?oak:top,PLANK)
      caseBag(1.39,Y,Z,.84,.46,.55,trim)
    }else{
      for(const [x,y,r] of [[-.92,2.51,.78],[.49,2.88,.49],[1.26,2.04,.47]]){
        disk(x,y,z+.004,r,oak);disk(x,y,z+.008,.9*r,top)
        for(const s of [.23,.48,.74])disk(x+.048,y,z+.012,s*r,copper,s*r-.025)
      }
      // 樹種切片與苗木。
      for(const [x,r,c] of [[-1.64,.216,oak],[-.98,.29,copper],[1.72,.19,base]]){
        pot(x,Y,Z,r,[[0,.76],[1.17,1],[1.17,0]],c)
        sprig(x,Y+1.17*r,Z,r*1.54)
      }
      for(let j=0;j<3;j++){
        const x=.25+j*.42,h=.63-.14*j
        pot(x,Y,Z,.196,[[0,1],[h/.196,1]],j===1?dark:oak,OAK)
        pot(x,Y+h,Z,.196,[[0,1],[0,0]],top,OAK)
      }
    }
  }else if(id==='bell'){
    const z=panel(0,2.5,3.82,2.38,base)
    box(0,3.47,z+.13,3.66,.104,.26,oak)
    for(const [i,y] of [2.82,2.46,2.08,2.31,2.73].entries())
      chime((i-2)*.716,y,z+.203,3.49,.206+(i%3)*.034,[copper,teal,brass,copper,brass][i])
    for(const side of [-1,1]){
      for(let j=0;j<3;j++)chime(2.66*side,1.92+.17*((j+side+1)%3),j*.94-.7,2.7,.183,j===1?teal:brass)
      box(side*2.66,1.275,.45,.84,.09,1.52,trim,LIME)
    }
    for(const [x,r,c] of [[-1.51,.29,teal],[-.9,.21,copper],[1.44,.35,brass]])
      pot(x,Y,Z,r,[[0,1],[.18,1],[.4,.72],[1.1,.61],[1.32,0]],c,BRASS)
    runner(0,.85,trim,.58)
  }else{
    const z=panel(0,2.46,3.17,2.41,base,LIME)
    for(const r of [.67,.99])disk(0,2.52,z+.003,r,brass,r-.029,12)
    for(const i of [-1,1])q([0,3.42,z+.005],[i*.47,2.5,z+.005],[0,1.73,z+.005],[0,2.54,z+.005],i===1?0x64bbbe:teal,BRASS)
    const h=runner(0,1.3,trim)
    box(0,h+.09,Z,1.18,.18,.81,dark)
    cluster(0,h+.18,Z,.38,0x469899)
    for(const s of [-1,1]){
      cluster(s*1.62,Y,Z,s===1?.235:.28,s===1?0x8572a8:teal)
      for(const [i,r] of [.26,.41,.29].entries())cluster(s*2.66,1.23,-.78+i*.98,r,i?teal:0x7599bb)
    }
  }
}
