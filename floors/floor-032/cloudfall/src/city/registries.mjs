// AI 協作，原版已由層主審閱。招募手續、路線查詢。
import {LIME,BRASS} from './batch.mjs'
export function registries({box,beam,q,W,Z,Y,id,base,trim,ivory,dark,brass,oak,iron,disk,jar,panel,runner}){
  const red=0xab3024,ink=0x293642
  function books(x,y,z,n){
    for(let j=0;j<n;j++){
      const a=x+(j%2)*.067,h=y+j*.113
      box(a,h+.0565,z,.57,.113,.4,[base,red,dark][j%3],LIME)
      box(a+.02,h+.0565,z+.02,.535,.072,.37,ivory,LIME)
    }
  }
  function scroll(x,y,z){
    beam([x-.41,y+.069,z],[x+.41,y+.069,z],.137,ivory,LIME,.14,true)
    beam([x-.04,y+.069,z],[x+.04,y+.069,z],.151,red,LIME,.15,true)
  }
  function quill(x,y,z){
    jar(x,y,z,.096,ink)
    beam([x,y+.14,z],[x+.23,y+.54,z],.024,dark)
    q([x+.05,y+.235,z],[x+.09,y+.48,z],[x+.36,y+.68,z],[x+.23,y+.39,z],ivory)
  }
  if(id==='guild'){
    const z=panel(0,2.4,3.93,2.1,base)
    // 軟木板上的委託單留有已取走的位置，紅蠟印和圖記不含偽字。
    for(const [x,y,w,h] of [[-1.53,2.83,.57,.92],[-.78,2.96,.6,.66],[.18,2.68,.87,1.22],[1.29,2.95,.82,.72],[-1.24,1.93,.88,.54],[-.46,2.15,.46,.57],[1.09,2.05,.56,.72],[1.67,2.19,.38,.51]]){
      box(x,y,z+.01,w,h,.022,h>.8?ivory:0xdebc8c,LIME)
      box(x,y+h*.42,z+.038,.047,.047,.046,brass,BRASS)
      for(let i=0;i<3;i++)box(x,y+h*(.19-.13*i),z+.025,w*(i===2?.39:.66),.019,.009,oak)
      disk(x+w*.27,y-h*.31,z+.023,.052,red,0,6)
    }
    const h=runner(-.06,1.12,trim,.96)
    box(0,h+.017,Z,.85,.034,.64,ivory)
    quill(.82,Y,Z+.13)
    books(-1.59,Y,Z,4)
    scroll(1.61,Y,Z-.16);scroll(1.57,Y,Z+.07)
    books(2.65,.95,-.97,5);books(2.64,.95,-.34,2)
    quill(-1.76,.95,.35)
    box(-2.53,.967,.46,.85,.034,.72,ivory)
  }else{
    const z=panel(0,2.48,3.73,2.07,0xe4bc83,LIME)
    const pts=[[0,2.32],[1.13,2.49],[-1.14,2.51],[-.81,3.16],[.73,3.04],[-.25,1.93]]
    for(const [i,j] of [[0,1],[0,2],[0,3],[0,4],[0,5],[3,4]])beam([...pts[i],z+.012],[...pts[j],z+.012],.032,oak)
    for(const [i,[x,y]] of pts.entries()){
      const r=i?.18:.28
      disk(x,y,z+.034,r,i?0x426460:red,0,7)
      disk(x,y,z+.038,r*.65,ivory,r*.51,7)
      box(x,y,z+.043,.058,.058,.086,brass,BRASS)
    }
    // 六座山峰的桌上模型和側桌的測繪卷。
    const y=runner(0,1.54,base,.68)
    box(0,y+.054,Z,1.51,.108,.84,ink)
    for(const [i,[x,a]] of pts.entries()){
      const u=x*.46,v=Z+(a-2.55)*.4,h=y+.108
      const p=[u,h+.25+.05*(i%3),v]
      const corners=[[-.164,-.11],[.16,-.112],[.14,.12],[-.13,.115]]
      for(let j=0;j<4;j++){
        const at=k=>[u+corners[k%4][0],h,v+corners[k%4][1]]
        q(at(j),at(j+1),p,p,i?0x659080:brass)
      }
    }
    books(1.71,Y,Z-.09,3);quill(-1.55,Y,Z)
    for(const a of [-.24,0,.24])scroll(2.54,.95,.38+a)
    box(-2.67,.972,-.1,1.02,.044,1.96,ivory)
    beam([-3.1,1.02,-.7],[-2.3,1.02,.24],.051,brass,BRASS)
  }
}
