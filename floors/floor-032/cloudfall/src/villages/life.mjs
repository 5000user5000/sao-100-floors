// AI 協作，原版已由層主審閱。只併入原近景批次。陳列留在既有桌面、層板、圖板和網架範圍。
import {OAK,BRASS,LIME,GLASS,STONE} from '../city/batch.mjs'
import {dark,oak,pine,iron,gold,linen,teal,clay} from './craft.mjs'
const paper=0xffedc4,ink=0x253e51,red=0xa83e32,leaf=0x638747,sky=0x65afbb
const top=1.02

// 圖樣貼在後牆或既有圖板，分層繪於同一批頂點，無額外材質與文字貼圖。
function mural({q},x,y,z){
  const polygon=(points,color,n=0)=>{
    const [a,b,c,d=c]=points.map(([u,v])=>[x+u,y+v,z+.0025*n])
    q(a,b,c,d,color)
  }
  function rect(u,v,w,h,color,n=0){
    polygon([[u-w/2,v-h/2],[u+w/2,v-h/2],[u+w/2,v+h/2],[u-w/2,v+h/2]],color,n)
  }
  function line([a,b],[c,d],w,color,n=1){
    const r=w*.5/Math.hypot(c-a,d-b),u=(b-d)*r,v=(c-a)*r
    polygon([[a-u,b-v],[c-u,d-v],[c+u,d+v],[a+u,b+v]],color,n)
  }
  function disk(u,v,r,color,n=1,steps=12){
    const at=i=>[u+r*Math.cos(i*Math.PI*2/steps),v+r*Math.sin(i*Math.PI*2/steps)]
    for(let i=0;i<steps;i+=2)polygon([[u,v],at(i),at(i+1),at(i+2)],color,n)
  }
  return {rect,polygon,line,disk}
}

function weaving(c,z){
  const {box,turn}=c
  const {rect,disk}=mural(c,-.36,2.12,z-.867)
  box(-.36,2.91,z-.867,1.56,.07,.04,dark)
  rect(0,0,1.28,1.55,red)
  for(const j of [-1,1]){
    rect(j*.55,0,.058,1.55,linen,1)
    rect(0,j*.584,1.28,.158,ink,2)
    for(let i=-4;i<=4;i++)disk(i*.134,j*.584,.049,linen,3,4)
    for(let i=1;i<3;i++)disk(j*.36,i*.43-.645,.081,gold,2,4)
  }
  for(const [n,r,col] of [[1,.46,linen],[2,.35,teal],[3,.23,gold],[4,.115,red]])disk(0,0,r,col,n,4)
  for(let i=-10;i<=10;i++)rect(i*.059,-.817,.031,.114+(i%2)*.024,linen,1)
  // 三折粗紡布，繫帶從上緣一路包到底緣。
  for(const [i,col] of [teal,linen,red].entries()){
    const y=top+.039+i*.078
    box(-.84+.039*i,y,z,.89,.078,.39,col,LIME)
    box(-.59,y,z,.065,.079,.399,oak)
    box(-1.1,y,z,.065,.079,.399,oak)
  }
  for(const [x,t,h,r,col] of [[.29,-.068,.295,.123,red],[.56,.08,.23,.101,teal],[1.12,-.032,.274,.118,linen]]){
    for(const a of [top,top+h-.022])turn(x,z+t,[[a,r],[a+.022,r],[a+.022,0]],dark,OAK,8)
    turn(x,z+t,[[top+.022,r*.69],[top+.047,r*.88],[top+h-.048,r*.88],[top+h-.022,r*.69]],col,LIME,9)
    for(const n of [.42,.56])turn(x,z+t,[[top+h*n,r*.895],[top+h*n+.013,r*.895]],gold,LIME,9)
  }
}

function overlook(c,z){
  const {turn,beam,box}=c
  const {rect,disk,polygon}=mural(c,0,2.03,z-.866)
  // 瀑布長卷，上下木軸。遠山、雙瀑和水上日影。
  for(const h of [1.37,2.69])box(0,h,z-.865,1.55,.06,.045,dark)
  rect(0,0,1.37,1.32,linen)
  disk(.31,.35,.172,clay)
  polygon([[-.65,-.24],[-.65,.04],[-.29,.56],[.43,-.24]],0x82a495,2)
  polygon([[.09,-.29],[.65,.34],[.65,-.29]],0x4c827b,3)
  polygon([[-.65,-.31],[-.65,.25],[.02,.12],[.29,-.31]],teal,4)
  rect(0,-.448,1.3,.34,ink,5)
  polygon([[-.23,.149],[-.095,.14],[-.051,-.342],[-.284,-.342]],paper,6)
  polygon([[-.061,.135],[-.025,.13],[.098,-.298],[.009,-.298]],sky,6)
  for(let i=0;i<4;i++){
    rect(-.14+.045*(i%2),-.344-.048*i,.65-i*.094,.026,sky,7)
    rect(.34+.047*(i%2),-.392-i*.058,.131+.024*i,.022,gold,7)
  }
  box(-.48,top+.006,z,1.57,.012,.45,red,LIME)
  for(const x of [-1.19,.23])box(x,top+.013,z,.029,.003,.448,linen,LIME)
  // 藍釉提壺、兩盞茶和一碟蜜餅
  const h=top+.012,x=-.86
  turn(x,z,[[h,.11],[h+.078,.174],[h+.17,.14],[h+.201,.09],[h+.201,0]],teal,BRASS,12)
  turn(x,z,[[h+.2,.111],[h+.222,.037],[h+.248,.035],[h+.25,0]],gold,BRASS)
  beam([x+.122,h+.089,z],[x+.259,h+.131,z],.081,teal,BRASS)
  beam([x+.223,h+.119,z],[x+.332,h+.221,z],.06,teal,BRASS,.06,true)
  const handle=i=>[x+.16*Math.cos(i*Math.PI/8),h+.14+.141*Math.sin(i*Math.PI/8),z]
  for(let i=0;i<8;i++)beam(handle(i),handle(i+1),.024,dark)
  for(const [u,v] of [[-.244,.069],[.045,-.049]]){
    turn(u,z+v,[[h,.121],[h+.023,.147],[h+.023,.054],[h+.151,.092],[h+.151,.076],[h+.122,.072]],paper,LIME)
    turn(u,z+v,[[h+.122,.073],[h+.122,0]],oak,LIME)
    turn(u,z+v,[[h+.109,.081],[h+.122,.085]],teal)
  }
  turn(1,z,[[top,.119],[top+.041,.199],[top+.042,0]],teal,BRASS,12)
  for(const [u,v] of [[.918,-.048],[1.077,-.052],[1,.084]])
    turn(u,z+v,[[1.062,.072],[1.091,.072],[1.106,.052],[1.106,0]],gold,LIME,8)
}

function weighing(c,z){
  const {box,turn}=c
  const {rect,line}=mural(c,-3.16,2.94,z-.867)
  rect(0,0,1.77,1.11,dark)
  rect(0,0,1.64,1,0x294041,1)
  rect(0,.32,1.44,.023,linen,2)
  for(let i=0;i<3;i++){
    const v=.183-i*.238
    rect(-.59,v,.172,.095,[sky,gold,linen][i],2)
    for(let j=0;j<[8,3,6][i];j++){
      const x=-.335+j*.109
      line([x,v-.072],[x+.018,v+.072],.024,paper,2)
      if(j===3)line([-.384,v-.055],[.044,v+.055],.022,paper,3)
    }
  }
  // 一盤礦樣、一盤配重，保留秤架的柱心。
  turn(-1.38,z+.03,[[1.909,.069],[2.049,.273],[2.104,.13],[2.109,0]],sky,STONE,6)
  turn(1.38,z+.03,[[1.949,.143],[2.087,.154],[2.107,0]],iron,BRASS,9)
  for(const [x,v,r] of [[.58,-.04,.128],[.898,.089,.102],[1.147,-.06,.073]]){
    turn(x,z+v,[[top,r],[top+r*1.24,r*.95],[top+r*1.4,r*.35],[top+r*1.78,r*.35],[top+r*1.78,0]],gold,BRASS)
    turn(x,z+v,[[top+.042,r],[top+.066,r]],iron,BRASS)
  }
  box(-.874,top+.022,z,.921,.044,.429,dark)
  for(const s of [-1,1])box(-.874,top+.077,z+s*.196,.921,.072,.037,pine)
  for(const [x,t,h,r,col] of [[-1.17,-.009,.14,.118,iron],[-.893,.047,.184,.134,sky],[-.67,-.036,.123,.099,0x8aabbc],[-.534,.09,.085,.066,iron]]){
    turn(x,z+t,[[1.064,r*.7],[1.064+h*.44,r],[1.064+h,r*.5],[1.064+h+.017,0]],col,BRASS,5,x)
  }
}

function cook(c,z){
  const {turn,box,beam}=c
  const {rect,line,polygon,disk}=mural(c,0,2.3,z-.577)
  // 獵營手繪山徑與林相
  const river=[[-.77,.812],[-.69,.46],[-.3,.218],[-.2,-.164],[.136,-.42],[.113,-.807]]
  for(let i=1;i<river.length;i++)line(river[i-1],river[i],.079,sky)
  for(const [x,h] of [[-.47,.39],[.015,.63],[.24,.567],[.57,.413],[.931,.283]]){
    polygon([[x-.229,h-.298],[x,h],[x+.213,h-.298]],teal,2)
    polygon([[x-.229,h-.298],[x,h],[x-.046,h-.298]],leaf,3)
  }
  for(const [x,h] of [[-1.064,.08],[-.919,.2],[-.788,.066],[-.603,-.072],[.661,-.394],[.801,-.447],[1.014,-.237],[1.127,-.34]]){
    rect(x,h,.024,.249,oak,2)
    polygon([[x-.096,h-.051],[x,h+.176],[x+.096,h-.051]],teal,3)
  }
  const trail=[[-1,-.56],[-.636,-.365],[-.348,-.41],[.145,.015],[.566,-.123],[1.06,.07]]
  for(let i=1;i<trail.length;i++){
    const [a,b]=trail[i-1],[u,v]=trail[i]
    for(let n=0;n<4;n++)disk(a+(u-a)*n/4,b+(v-b)*n/4,.029,red,4,6)
  }
  for(const [x,v] of [trail[0],trail.at(-1)]){
    rect(x,v,.159,.149,oak,5)
    polygon([[x-.127,v+.038],[x,v+.164],[x+.127,v+.038]],red,6)
    rect(x,v-.022,.054,.106,linen,7)
  }
  // 帶雙耳的燉鍋、野菇與麵包板
  const x=.839
  turn(x,z,[[top,.152],[1.092,.209],[1.245,.193],[1.268,.212],[1.268,.171],[1.226,.174]],iron,BRASS,12)
  turn(x,z,[[1.226,.175],[1.226,0]],0xb85423,LIME,12)
  for(const j of [-1,1]){
    box(x+j*.231,1.211,z,.088,.033,.091,gold,BRASS)
    box(x+j*.277,1.239,z,.034,.089,.091,gold,BRASS)
  }
  for(let i=0;i<7;i++)box(x+.106*Math.cos(i*2.66),1.226,z+.106*Math.sin(i*2.66),.044,.022,.045,[linen,leaf,gold][i%3],LIME)
  box(-.704,top+.021,z,1.19,.042,.426,dark)
  turn(-1.035,z,[[1.062,.15],[1.121,.188],[1.192,.144],[1.219,.068],[1.223,0]],gold,LIME)
  for(const s of [-1,0,1])beam([-1.078+s*.075,1.217-Math.abs(s)*.012,z+.051],[-.992+s*.075,1.217-Math.abs(s)*.012,z-.051],.017,linen)
  for(const [u,v,r] of [[-.621,.041,.117],[-.394,-.061,.103],[-.269,.094,.073]]){
    turn(u,z+v,[[1.062,r*.36],[1.062+r,r*.33]],paper,LIME,7)
    turn(u,z+v,[[1.062+r*.82,0],[1.062+r*.91,r],[1.062+r*1.5,r*.71],[1.062+r*1.77,0]],clay,LIME,8)
  }
}

function hydro(c,z){
  const {box,turn}=c
  const {rect,line,disk}=mural(c,0,2.3,z-.577)
  // 水位尺與一高一低兩條水位紀錄，刻度跟桌上瓶子的紙標同色。
  rect(0,0,2.59,1.53,ink)
  for(let i=-2;i<=2;i++)rect(.066,.21*i,2.196,.01,0x709292,1)
  for(let i=0;i<=12;i++){
    const x=-1.018+i*.18
    rect(x,0,.01,1.059,0x708084,2)
    rect(x,-.61,.019,i%3?.066:.104,linen,3)
  }
  for(let j=0;j<2;j++){
    const color=j?gold:0xa1edf3
    const series=j?[-.26,-.19,-.16,-.18,-.33,-.21,-.165,-.12,-.02,-.11,-.17,-.091,.02]:[.19,.12,.211,.315,.23,.04,.08,.25,.4,.21,.17,.27,.31]
    const at=i=>[-1.018+i*.18,series[i]]
    for(let i=0;i<series.length;i++){
      if(i)line(at(i-1),at(i),.025,color,3)
      if(i%2===0)disk(...at(i),.041,color,4,8)
    }
    rect(-.823+j*.64,.616,.291,.033,color,4)
    disk(-1.068+j*.64,.616,.069,color,4,8)
  }
  for(const [u,v,r,h,col] of [[-1.19,-.044,.135,.543,sky],[-.91,.103,.088,.312,0xc9822d],[-.58,-.04,.167,.451,teal],[1.232,.05,.116,.28,0x4e7498]]){
    const a=top+h
    turn(u,z+v,[[top,r*.78],[top+.037,r],[a-.143,r],[a-.089,r*.39],[a-.042,r*.39],[a-.042,r*.49],[a-.018,r*.49],[a-.018,0]],col,GLASS,10)
    turn(u,z+v,[[a-.018,r*.31],[a+.038,r*.36],[a+.038,0]],pine,OAK,8)
    turn(u,z+v,[[top+.061,r+.002],[top+.132,r+.002]],paper,LIME,10)
    box(u,top+.097,z+v+r,.078,.029,.014,u===-.91?gold:teal,LIME)
  }
  box(.415,1.042,z,.784,.044,.421,red)
  for(const i of [-1,1]){
    const x=.415+i*.183
    box(x,1.085,z,.349,.042,.396,paper,LIME)
    for(let j=0;j<7;j++)box(x-.008*(j%3),1.107,z-.142+.043*j,.259-.024*(j%3),.004,.011,ink,LIME)
  }
}

const desks={study:hydro,hunt:cook,ore:weighing,wool:weaving,view:overlook}
export function life(c){
  const {p,box,ground}=c,draw=desks[p.type]
  if(!draw)return
  const W=p.w/2-.8,D=p.d/2-.71
  draw(c,-D+.97)
  // 柱腳與桌腳各自隨坡下埋，保留原柱心與淨寬。
  for(const i of [-1,1]){
    for(const j of [-1,1]){
      const x=i*W,z=j*D,y=ground(x,z)
      box(x,y+.034,z,.322,.347,.322,0x857669,STONE)
      box(x,y+.229,z,.32,.064,.32,iron,BRASS)
    }
    const x=i*W*(p.type==='ore'?1.63:p.type==='study'?1.76:1.41)*.39
    const z=-D+.97,y=ground(x,z)
    box(x,y+.024,z,.219,.29,.417,dark)
    box(x,y+.167,z,.223,.051,.42,iron,BRASS)
  }
}
