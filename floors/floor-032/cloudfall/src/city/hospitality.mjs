// AI 協作，原版已由層主審閱。旅宿、餐食與烘焙的桌面及牆面陳設。
import {OAK,LIME,BRASS} from './batch.mjs'
export function hospitality({box,beam,q,A,W,Z,Y,id,base,trim,top,ivory,dark,brass,oak,iron,pot,disk,jar,sprig,panel,runner}){
  const red=0xae4731,green=0x425e42,blue=0x3e6879,wheat=0xeaa553
  function bread(x,y,z,r,loaf=1){
    pot(x,y,z,r,[[0,.78],[.46,1],[.84,.74],[1.04,.32],[1.04,0]],loaf===1?wheat:0xbd682c,LIME,8,loaf)
    if(loaf>1)for(const i of [-1,0,1]){
      const u=x+i*r*loaf*.38,h=y+r*(i?.982:1.042)
      beam([u-.034,h,z-.058],[u+.034,h,z+.058],.042,0xffca78,LIME,.035)
    }
  }
  function pitcher(x,y,z,r,c){
    jar(x,y,z,r,c)
    const a=[x+r*.4,y+r*1.52,z]
    beam(a,[x+r*1.35,a[1],z],.046,c)
    beam([x+r*1.35,a[1],z],[x+r*.78,y+r*.65,z],.045,c)
  }
  function cup(x,y,z,c){
    pot(x,y,z,.116,[[0,.54],[1.52,1],[1.52,.8],[.82,.64],[.82,0]],c,BRASS,6)
  }
  function bowls(x,y,z,n,c){
    for(let j=0;j<n;j++)pot(x,y+j*.074,z,.224,[[0,.5],[.76,1],[.78,.9],[.24,.48],[.24,0]],c,BRASS)
  }
  function cloth(x,z,c){
    box(x,.958,z,.86,.016,1.08,c,LIME)
    for(const i of [-1,1])box(x+i*.34,.969,z,.03,.007,1.08,ivory,LIME)
  }
  function curtain(x,c){
    box(x,3.03,W+.131,2.05,.095,.27,dark)
    for(const s of [-1,1]){
      const u=x+s*.92
      q([u,3.03,W+.26],[u-s*.62,3.03,W+.26],[u-s*.22,1.8,W+.32],[u,1.8,W+.32],c)
      q([u,1.8,W+.32],[u-s*.22,1.8,W+.32],[u-s*.42,1.03,W+.31],[u,1.03,W+.31],c)
      box(u-s*.106,1.8,W+.32,.26,.081,.072,brass,BRASS)
    }
  }
  if(id==='bakery'){
    // 兩架不同進度的麵包。長條麵包留在出爐木板，編籃旁放一束穀穗。
    for(const [x,y,w] of [[-.55,2.43,2.62],[.67,1.73,2.43]]){
      box(x,y-.057,W+.246,w,.114,.49,oak)
      for(const s of [-1,1])beam([x+s*.82,y-.47,W],[x+s*.82,y-.102,W+.407],.082,dark)
    }
    for(const [x,y,r,a] of [[-1.37,2.43,.19,1.92],[-.42,2.43,.192,2.52],[.36,2.43,.213,1],[.48,1.73,.207,1],[.93,1.73,.198,1],[1.36,1.73,.175,1]])
      bread(x,y,W+.266,r,a)
    // 窯門以弧形磚列收口，燒紅的炭床在下方。
    const px=-A+1.32
    for(let j=0;j<8;j++){
      const pt=(a,r,d=2.292)=>[px+r*Math.cos(a*Math.PI/8),.744+r*Math.sin(a*Math.PI/8),W+d]
      const l=j+.025,r=j+.975,c=j%2?0xbf6038:0xe09353
      q(pt(l,.69),pt(r,.69),pt(r,.87),pt(l,.87),c)
      for(const a of [.69,.87])q(pt(l,a,2.08),pt(r,a,2.08),pt(r,a),pt(l,a),c)
      for(const a of [l,r])q(pt(a,.69,2.08),pt(a,.87,2.08),pt(a,.87),pt(a,.69),c)
    }
    for(const s of [-1,1])box(px+s*.781,.594,W+2.181,.184,.327,.228,0xc97041)
    // 上方木框是壁掛穀物紮束的固定點。
    for(const s of [-1,1]){
      const u=s*.53
      box(u,2.845,W+.067,.057,.057,.14,dark)
      for(const j of [-1,0,1])beam([u,2.845,W+.115],[u+j*.107,3.246-Math.abs(j)*.046,W+.119],.056,wheat,LIME,.054,true)
      box(u,2.926,W+.125,.134,.042,.072,green)
    }
    const h=runner(.06,1.48,trim,.64)
    box(.06,h+.044,Z,1.36,.088,.82,oak)
    for(const i of [-1,1])bread(.06,h+.088,Z+i*.19,.18,3.25)
    pot(-1.41,Y,Z,.412,[[0,.74],[.67,1],[.82,1],[.82,.87],[.5,.79],[.5,0]],0xb57942,OAK)
    for(const [x,z] of [[-.165,-.13],[.161,-.142],[0,.132]])bread(-1.41+x,Y+.206,Z+z,.164)
    const x=1.62
    jar(x,Y,Z,.237,green)
    for(const i of [-2,-1,0,1,2]){
      const v=x+i*.127,a=Y+.88-Math.abs(i)*.069
      beam([x,Y+.39,Z],[v,a,Z],.021,wheat)
      beam([v,a,Z],[v+i*.068,a+.248,Z],.073,wheat,LIME,.07,true)
    }
    for(const i of [-1,1])bread(2.5,.95,-.84+i*.21,.199,2.85)
    pot(2.21,.95,.14,.276,[[0,.55],[.69,1],[.76,.84],[.38,.72],[.38,0]],ivory)
    box(-2.46,.981,1.73,1.8,.062,.84,dark)
    for(const x of [-3.05,-2.48,-1.95])bread(x,1.012,1.73,.24)
  }else if(id==='inn'){
    for(const s of [-1,1])curtain(s*A*.66,trim)
    const z=panel(0,2.48,3.08,1.72,base)
    // 空掛鉤與尚未領取的房牌。
    for(const j of [0,1])for(let i=-2;i<=2;i++){
      const x=i*.55,y=2.4+.69*j
      box(x,y,z+.08,.063,.063,.16,brass,BRASS)
      if((i===1&&j===1)||(i===-2&&j===0))continue
      beam([x,y,z+.125],[x,y-.23,z+.125],.026,brass)
      box(x,y-.31,z+.124,.189,.203,.064,j?ivory:brass)
      disk(x,y-.31,z+.158,.045,red,0,6)
    }
    const h=runner(0,1.24,trim,.97)
    box(0,h+.065,Z,1.18,.13,.69,base)
    for(const s of [-1,1])box(s*.267,h+.16,Z,.513,.06,.63,ivory)
    pot(-1.15,Y,Z,.201,[[0,1],[.14,1],[.62,.7],[.83,.24],[1,0]],brass,BRASS)
    jar(1.55,Y,Z,.256,base);sprig(1.55,Y+.46,Z,.43)
    cloth(-2.48,.44,trim)
    cup(-2.68,.966,.63,ivory);cup(-2.23,.966,.18,ivory)
    for(let j=0;j<3;j++)box(2.52,.95+.075+j*.15,.44,1.18,.15,.86,j===1?trim:ivory,LIME)
  }else if(id==='fish'){
    // 網繩垂掛在兩個木栓上，沿上緣串浮子。雙床與床尾箱由村落模組提供。
    const z=panel(0,2.45,3.93,2.25,base)
    for(const s of [-1,1])box(s*1.68,3.39,z+.12,.12,.12,.29,dark)
    const node=(i,j)=>[(i-5)*.336,3.39-.099*(5-Math.abs(i-5))-j*.221,z+.156]
    for(let i=0;i<10;i++){
      beam(node(i,0),node(i+1,0),.037,ivory)
      if(i%2===1)box(...node(i,0),.17,.132,.115,i===5?red:brass)
      for(let j=0;j<5;j++){
        const a=(j+i)%2
        beam(node(i,j+a),node(i+1,j+1-a),.019,0xd5bd8e)
      }
    }
    for(const s of [-1,1]){
      const x=s*1.53
      for(let i=0;i<3;i++)box(x,Y+.064+i*.128,Z,.89,.128,.62,i===1?blue:ivory,LIME)
      box(x,Y+.19,Z,.118,.397,.63,dark)
    }
    const y=runner(0,.93,trim)
    pitcher(-.13,y,Z,.184,ivory)
    cup(.245,y,Z+.14,blue)
  }else{
    if(id==='diner'){
      const z=panel(0,2.54,1.77,1.77,base)
      disk(0,2.54,z+.005,.81,brass,0,24);disk(0,2.54,z+.009,.71,ivory,0,24)
      const hand=(i,r)=>[r*Math.sin(i*Math.PI/6),2.54+r*Math.cos(i*Math.PI/6),z+.026]
      for(let i=0;i<12;i++)beam(hand(i,.568),hand(i,.67),.036,iron)
      for(const [i,r] of [[10,.37],[2,.53]])beam(hand(0,0),hand(i,r),.054,iron)
      for(const s of [-1,1]){
        const x=s*A*.66
        box(x,3.02,W+.136,2,.103,.278,dark)
        for(let j=0;j<7;j++){
          const u=x+(j-3)*.27
          q([u-.135,3.02,W+.27],[u+.135,3.02,W+.27],[u+.135,2.41,W+.295],[u-.135,2.41,W+.295],j%2?ivory:trim)
        }
      }
      bowls(-1.69,Y,Z,4,ivory);bowls(-1.1,Y,Z+.16,2,blue)
      pot(.19,Y,Z,.394,[[0,.73],[.75,1],[1.09,.81],[1.22,1],[1.5,.19],[1.66,.19],[1.66,0]],iron,BRASS)
      for(const i of [-1,1])box(.19+i*.42,Y+.29,Z,.213,.071,.13,brass,BRASS)
      pitcher(1.59,Y,Z,.243,green)
      for(const s of [-1,1]){
        cloth(s*2.59,.33,trim);bowls(s*2.6,.966,.41,1,ivory);cup(s*2.29,.966,.013,green)
      }
      box(3.18,1.066,1.12,.82,.232,.55,oak)
      box(3.18,1.066,1.12,.081,.251,.571,ivory,LIME)
    }else{
      box(0,3.16,W+.112,3.59,.118,.245,oak)
      for(const s of [-1,1])beam([s*1.73,3.17,W+.106],[s*1.73,2.64,W],.087,dark)
      for(const [i,h] of [.39,.61,.48,.33,.46].entries()){
        const x=(i-2)*.68,y=3.16-h,z=W+.197
        beam([x,3.16,z],[x,y,z],.023,dark)
        for(const j of [-1,0,1])q([x,y+.07,z],[x+j*.16-.105,y-.27,z+.06],[x+j*.224,y-.59+j*.12,z],[x+j*.16+.105,y-.27,z+.06],j?green:0x869649)
        box(x,y-.036,z,.192,.072,.086,wheat)
      }
      const h=runner(.08,1.39,blue)
      box(.08,h+.035,Z,1.28,.07,.796,oak)
      for(let j=0;j<2;j++)pot(.08,h+.07+j*.218,Z,.356,[[0,1],[.613,1],[.613,0]],j?wheat:0xe1b65d,LIME,12)
      pitcher(-1.47,Y,Z,.33,ivory)
      for(const x of [1.24,1.73])cup(x,Y,Z,blue)
      cloth(2.54,.18,blue)
      pitcher(2.54,.966,.18,.227,ivory)
      bread(-2.33,.95,.44,.23,1.79);bowls(-2.93,.95,.51,1,blue)
    }
  }
}
