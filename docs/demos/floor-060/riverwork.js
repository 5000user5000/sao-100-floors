/* 築夢鎮河岸晚班。固定岸構用世界座標，輪、筏各自繞本地原點運動。 */
(() => {
  'use strict'
  const navy='#284c60',teal='#287879',mint='#82bbaa',chalk='#ffedc9'
  const pine='#785039',cedar='#a56643',oak='#d49d68',brass='#e3b662',iron='#374951'
  const line='#d6b483',tau=Math.PI*2

  // 輪軸沿 X，兩面輪圈包住獨立的承水板。外輪緣保留一枚淡金色換修片。
  window.drawRiverWheel=function(g){
    const {beam,tube,face}=g
    const p=(x,r,a)=>[x,r*Math.cos(a),r*Math.sin(a)]
    const axle=(c,a,b,r,m)=>tube(c,[a,0,0],[b,0,0],r,r,24,m)
    axle(iron,-.89,1.037,.102,3)
    axle(pine,-.52,.52,.242,1)
    for(const s of [-1,1]){
      const x=s*.388
      axle(teal,s*.417,s*.495,.327,3)
      axle(brass,s*.495,s*.532,.254,3)
      axle(iron,s*.532,s*.564,.172,3)
      for(let i=0;i<12;i++){
        const a=tau*i/12
        beam(i%2?cedar:oak,p(x,.202,a),p(x,1.373,a),.113,.11,1)
        beam(pine,p(x,.713,a),p(x,.713,a+tau/12),.13,.065,1)
        tube(brass,p(s*.441,.714,a),p(s*.464,.714,a),.036,.029,6,3)
        if(i%2===0)tube(iron,p(s*.529,.208,a),p(s*.552,.208,a),.024,.024,6,3)
      }
      for(let i=0;i<32;i++){
        const a=i*tau/32,b=(i+1)*tau/32
        // 弧段前後以相同半徑共邊，輪圈在側面近看也有厚度。
        const strip=(c,x1,r1,x2,r2,m)=>face(c,[p(x1,r1,a),p(x1,r1,b),p(x2,r2,b),p(x2,r2,a)],m)
        strip(pine,s*.323,1.292,s*.323,1.49,1)
        strip(cedar,s*.323,1.292,s*.469,1.292,1)
        strip(i%2?oak:'#c48954',s*.469,1.292,s*.469,1.49,1)
        strip(iron,s*.323,1.49,s*.469,1.49,3)
        strip(i===3?brass:teal,s*.473,1.39,s*.473,1.465,3)
        if(i%2===0)tube(brass,p(s*.47,1.431,a),p(s*.49,1.431,a),.037,.029,6,3)
      }
    }
    for(let i=0;i<16;i++){
      const a=tau*i/16
      // 斜板向後收水，折邊在側視時仍可辨識。兩端嵌入側圈。
      const point=(x,r,t)=>p(x,r,a+t)
      for(const s of [-1,1]){
        const x=s*.336
        beam(pine,point(x,1.339,.03),point(x,1.611,-.056),.062,.058,1)
      }
      for(const s of [-1,1]){
        face(s>0?cedar:oak,[
          point(-.341,1.332,.04+s*.018),point(.341,1.332,.04+s*.018),
          point(.341,1.633,-.061+s*.015),point(-.341,1.633,-.061+s*.015)
        ],1)
      }
      beam(i===2?brass:teal,point(-.365,1.629,-.061),point(.365,1.629,-.061),.029,.029,3)
    }
  }

  function lamp(g,x,y,z){
    const {tube,beam}=g
    const turn=(c,a,b,r,t,m)=>tube(c,[x,y+a,z],[x,y+b,z],r,t,10,m)
    turn(brass,-.195,-.126,.071,.126,3)
    turn('#ffe3a4',-.126,.137,.111,.125,4)
    turn(navy,.137,.235,.17,.052,3)
    for(const s of [-1,1])
      beam(iron,[x+s*.11,y-.124,z],[x+s*.124,y+.141,z],.018,.018,3)
  }

  window.drawRiverwork=function(g,env,s){
    const {box,beam,tube,face}=g
    // 街側欄杆在輪葉前縮進，兩端接既有的 x10、14 石柱。
    for(const side of [-1,1]){
      const x=12+side*.652
      box(chalk,x,.452,9.805,.144,.962,.139,2)
      box(navy,x,.958,9.805,.184,.084,.187,3)
      for(const y of [.42,.839]){
        beam(pine,[x,y,9.805],[12+side*1.113,y,10.12],.084)
        beam(pine,[12+side*1.113,y,10.12],[12+side*2,y,10.12],.084)
        if(side===1)beam(teal,[11.348,y,9.805],[12.652,y,9.805],.082)
      }
    }
    // 兩個獨立木棧臺，中間槽口讓葉片轉過水面。
    for(const [a,b] of [[9.5,11.421],[12.579,15]]){
      const x=(a+b)/2
      for(const u of [a+.15,b-.15]){
        for(const z of [10.47,11.62,13.334]){
          tube(pine,[u,-1.37,z],[u,.061,z],.133,.11,9,1)
          tube(iron,[u,-.232,z],[u,-.138,z],.136,.135,9,3)
        }
        box(pine,u,-.058,11.9,.197,.18,3.39,1)
      }
      for(let i=0;i<17;i++)
        box(i%3?oak:'#c18754',x,.091,10.3+.2*i,b-a,.119,.19,1)
      for(const u of [a+.09,b-.09]){
        box(cedar,u,.032,11.9,.179,.179,3.40,1)
        box(iron,u,.19,13.358,.209,.103,.193,3)
        tube(navy,[u,.211,13.358],[u,.445,13.358],.064,.089,8,3)
        tube(brass,[u,.423,13.358],[u,.473,13.358],.119,.115,8,3)
      }
    }
    // 輪軸承座。開孔由兩半環夾持，軸心進入作坊內側的傳動箱。
    for(const side of [-1,1]){
      const x=12+side*.751
      box(pine,x,.23,11.62,.268,.156,2.34,1)
      for(const k of [-1,1]){
        beam(cedar,[x,.293,11.62+k*.968],[x,.911,11.62+k*.093],.193,.148,1)
        box(navy,x,.315,11.62+k*.952,.229,.101,.201,3)
      }
      box(iron,x,.733,11.62,.225,.157,.692,3)
      for(let i=0;i<16;i++){
        const point=j=>[x,1+.168*Math.cos(tau*j/16),11.62+.168*Math.sin(tau*j/16)]
        beam(i<8?navy:teal,point(i),point(i+1),.175,.119,3)
      }
      for(const k of [-1,1]){
        box(brass,x,.91,11.62+k*.229,.213,.046,.106,3)
        tube(iron,[x,.785,11.62+k*.225],[x,1.024,11.62+k*.225],.026,.026,6,3)
      }
    }
    // 西側的步橋、吊架及卸料機由 slipway.js 依同一條軌道佈置。
    // 東緣的木料留在軌道之外。
    for(const a of [10.49,10.932])box(pine,a,.235,11.634,.114,.169,1.587,1)
    for(let k=0;k<4;k++)for(const x of [10.487,10.861])
      box(k%2?cedar:oak,x,.386+k*.122,11.59,.36,.118,1.88-.027*k,1)
    for(const z of [10.876,12.144]){
      box(line,10.674,.827,z,.779,.035,.042,1)
      for(const x of [10.289,11.061])box(line,x,.56,z,.028,.54,.04,1)
    }

    // 東側木工場。靠街的一面敞開，木板由滾床送入刨臺。
    const cx=13.861,cz=11.9
    for(const x of [12.873,14.849])for(const z of [10.416,13.384]){
      box(pine,x,1.583,z,.161,2.872,.16,1)
      box(navy,x,.37,z,.204,.433,.203,3)
      box(brass,x,.584,z,.195,.048,.211,3)
      beam(oak,[x,2.35,z],[x,2.993,z+(cz-z)*.46],.103,.124,1)
    }
    for(const z of [10.416,13.384])box(teal,cx,2.989,z,2.294,.183,.191,1)
    box(chalk,cx,1.522,13.401,1.839,2.741,.101)
    box(chalk,14.858,1.521,cz,.096,2.74,2.831)
    box(teal,13.018,.884,11.62,.273,1.452,.559,3)
    box(brass,13.018,1.638,11.62,.293,.062,.584,3)
    for(const x of [13.21,14.56]){
      box(pine,x,.525,10.986,.145,.76,.931,1)
      box(oak,x,.933,10.986,.182,.125,1.265,1)
    }
    for(let i=0;i<6;i++){
      const z=10.467+i*.211
      tube(iron,[13.102,1.068,z],[14.669,1.068,z],.069,.069,10,3)
      tube(brass,[13.084,1.068,z],[13.139,1.068,z],.041,.041,8,3)
    }
    for(let i=0;i<3;i++)box(i===1?cedar:oak,13.599+i*.256,1.207,11.449,.241,.139,2.013+i*.107,1)
    // 滾床上方壓料軸兩端嵌入支座，傳動側與水車主軸同一直線。
    for(const x of [13.253,14.494]){
      box(teal,x,1.313,11.57,.139,.719,.188,3)
      box(navy,x,1.452,11.452,.174,.153,.058,3)
      tube(brass,[x,1.45,11.438],[x,1.45,11.394],.049,.049,8,3)
      box(brass,x,1.301,11.45,.061,.023,.056,3)
      box(teal,x,.721,10.414,.126,.467,.104,3)
      box(brass,x,.664,10.354,.136,.051,.044,3)
    }
    tube(navy,[13.014,1.422,11.616],[14.614,1.422,11.616],.069,.069,12,3)
    for(let i=0;i<3;i++){
      const x=13.473+i*.256
      tube(i===1?brass:cedar,[x,1.425,11.616],[x+.241,1.425,11.616],.142,.142,16,3)
    }
    box(cedar,13.875,.729,10.473,1.33,.139,.138,1)
    box(line,13.875,.724,10.397,1.04,.071,.019)
    for(let i=0;i<=24;i++)box(navy,13.39+.04*i,.729,10.385,.008,i%4?.026:.054,.011)
    // 依截面、木色分類的乾料架，前沿留著兩張分貨籤。
    for(const x of [13.132,14.62]){
      box(pine,x,1.607,13.259,.108,2.813,.158,1)
      for(const y of [1.439,1.998,2.532])
        beam(teal,[x,y-.301,13.24],[x,y,12.943],.063,.073,3)
    }
    for(let row=0;row<3;row++){
      const y=1.439+row*.559
      box(oak,13.875,y,13.122,1.732,.085,.424,1)
      for(let i=0;i<3;i++)for(const dir of [-1,1]){
        const x=13.875+.327*dir
        const c=[oak,cedar,'#b8805c','#eac995'][row+(dir>0?1:0)]
        box(c,x,y+.11+i*.127,13.121,.596-.032*i,.115,.293,1)
      }
      if(row!==1){
        const x=13.875+(row-1)*.27
        box(chalk,x,y+.085,12.943,.16,.204,.022)
        tube('#ba5944',[x,y+.069,12.94],[x,y+.069,12.921],.044,.044,8,0)
      }
    }
    for(const z of [10.512,11.256,12.032,12.809]){
      const y=3.961-Math.abs(z-cz)*.715
      box(cedar,cx,y,z,1.977,.119,.094,1)
    }
    for(const u of [-1,1]){
      beam(oak,[cx+u*.917,2.367,10.428],[cx+u*.352,2.941,10.428],.104,.119,1)
      box(brass,cx+u*.897,2.45,10.34,.08,.079,.127,3)
    }
    for(const x of [12.877,14.845]){
      box(pine,x,2.981,cz,.15,.206,3.246,1)
      face(chalk,[[x,3.035,10.331],[x,3.035,13.469],[x,4.123,cz]])
      box(oak,x,3.535,cz,.125,1.206,.089,1)
      const d=x<13?-1:1
      for(let i=-2;i<=2;i++){
        const h=.515-.119*Math.abs(i)
        box(teal,x+d*.064,3.476,cz+i*.181,.037,h+.098,.167,1)
        box(g.dusk('#94cbd6','#ffda8a',4,.35),x+d*.086,3.476,cz+i*.181,.018,h,.123,7)
      }
      box(oak,x+d*.104,3.126,cz,.169,.065,1.141,1)
    }
    for(const side of [-1,1]){
      const roof=(x,t,h=0)=>[x,4.188-1.178*t+h,cz+side*1.646*t]
      face(navy,[roof(12.635,0),roof(15.086,0),roof(15.086,1),roof(12.635,1)],6)
      for(let j=0;j<6;j++)for(let i=0;i<9;i++){
        const a=12.636+i*.272,b=a+.267
        const color=s.season===3?'#e4ece3':['#347d8e','#337084','#4f95a0'][(i*2+j)%3]
        face(color,[roof(a,j/6,.011),roof(b,j/6,.011),roof(b,(j+1)/6,.057),roof(a,(j+1)/6,.057)],6)
        face(teal,[roof(a,(j+1)/6,.057),roof(b,(j+1)/6,.057),roof(b,(j+1)/6),roof(a,(j+1)/6)],6)
      }
      for(const x of [12.635,15.086])beam(teal,roof(x,0),roof(x,1),.122,.146,1)
      beam(mint,roof(12.6,1),roof(15.13,1),.123,.113,1)
    }
    for(let i=0;i<8;i++)tube(navy,[12.543+.327*i,4.213,cz],[12.868+.327*i,4.213,cz],.101,.079,10,6)
    lamp(g,14.461,2.462,10.416)
    tube(brass,[14.461,2.683,10.416],[14.461,2.938,10.416],.023,.023,8,3)
  }

  // 平底運材筏。y=0 是設計吃水線，兩端收窄上翹，甲板與原木綁在同一組筏架。
  window.drawBarge=function(g){
    const {box,tube,beam,face}=g
    const frames=[[-2.51,.675,.207],[-2.218,.871,.054],[-1.822,.937,0],
      [1.822,.937,0],[2.218,.871,.054],[2.51,.675,.207]]
    const edge=(i,s,t)=>{
      const [x,w,h]=frames[i]
      return [x*(.968+.032*t),-.201+.468*t+h,s*(w-.105+.105*t)]
    }
    for(let i=0;i<frames.length-1;i++){
      for(const side of [-1,1]){
        const p=(j,t)=>edge(j,side,t)
        for(let n=0;n<3;n++){
          const a=n/3,b=(n+1)/3
          face([pine,navy,teal][n],[p(i,a),p(i,b),p(i+1,b),p(i+1,a)],1)
        }
        for(const t of [.57,1])beam(t===1?oak:chalk,p(i,t),p(i+1,t),t===1?.085:.036,t===1?.066:.033,1)
        if(i<4){
          const [x,y,z]=p(i,1)
          box(navy,x,y,z,.119,.131,.106,3)
          tube(brass,[x,y,z],[x,y,z+.065*side],.031,.025,7,3)
        }
      }
      face(pine,[edge(i,-1,0),edge(i,1,0),edge(i+1,1,0),edge(i+1,-1,0)],1)
      for(let j=0;j<8;j++){
        const plank=(k,d)=>{
          const [x,w,h]=frames[k]
          return [x,.248+h,w*d]
        }
        const a=j/4-.992,b=a+.24
        face(j%2?oak:'#bd865b',[plank(i,a),plank(i,b),plank(i+1,b),plank(i+1,a)],1)
      }
    }
    for(const i of [0,5]){
      face(cedar,[edge(i,-1,0),edge(i,1,0),edge(i,1,1),edge(i,-1,1)],1)
      beam(navy,edge(i,-1,1),edge(i,1,1),.094,.082,3)
    }
    for(const side of [-1,1]){
      const x=side*1.154
      box(pine,x,.307,0,.157,.118,1.783,1)
      for(const k of [-1,1]){
        box(cedar,x,.728,k*.745,.113,.959,.091,1)
        box(teal,x,1.171,k*.745,.127,.094,.106,3)
        box(brass,x,.401,k*.745,.173,.049,.143,3)
      }
    }
    // 錯縫堆放三層。端面可辨髓心、邊材與木場的淡金出貨章。
    for(let row=0;row<3;row++)for(let i=0;i<4-row;i++){
      const z=(i-(3-row)*.5)*.334,y=.531+row*.289
      const a=-1.84+.041*((i+row)%3),b=1.81-.038*((2*i+row)%3)
      toneLog(a,b,y,z,i+row)
    }
    function toneLog(a,b,y,z,j){
      tube([pine,cedar,'#8d573d'][j%3],[a,y,z],[b,y,z],.166,.165,12,1)
      for(const s of [-1,1]){
        const x=s<0?a:b
        for(const [depth,r,c] of [[.006,.147,'#efc489'],[.012,.103,'#cd925c'],[.018,.081,'#e7b77c'],[.024,.026,cedar]]){
          tube(c,[x+s*(depth-.006),y,z],[x+s*depth,y,z],r,r,10,1)
        }
      }
    }
    for(const s of [-1,1]){
      const path=[[-.82,.34],[-.68,.656],[-.311,1.204],[-.186,1.282],[.186,1.282],[.311,1.204],[.68,.656],[.82,.34]]
      for(const dx of [-.05,.05]){
        const pts=path.map(([z,y])=>[s*.959+dx,y,z])
        for(let i=1;i<pts.length;i++)beam(line,pts[i-1],pts[i],.035,.043,1)
        for(const k of [-1,1])beam(line,[s*.959+dx,.34,k*.82],[s*.959+dx,.243,k*.82],.038,.038,1)
      }
      box(navy,s*.959,1.289,0,.206,.043,.176,3)
      box(brass,s*.959,1.314,0,.104,.017,.072,3)
    }
    // 兩條墊木跨在頂層兩根原木上，承接青邊樣板的綁帶。
    for(const s of [-1,1]){
      box(oak,s*.598,1.2965,0,.148,.043,.637,1)
      for(const d of [-1,1])box(brass,s*.598,1.296,d*.319,.103,.026,.006,3)
    }
    // 兩端繫柱與收繩。艉燈由外側銅座托起，光口低於視線，棧板上可看見對岸。
    for(const s of [-1,1]){
      const x=s*2.049
      box(teal,x,.423,0,.165,.307,.167,1)
      box(brass,x,.54,0,.084,.077,.501,3)
      for(let i=0;i<3;i++){
        tube(line,[x,.321+.048*i,0],[x,.361+.048*i,0],.14,.14,10,1)
      }
    }
    box(pine,-2.061,.585,.473,.095,.796,.103,1)
    box(teal,-2.061,.973,.473,.148,.088,.15,3)
    beam(brass,[-2.061,.53,.109],[-2.061,.885,.474],.052,.052,3)
    lamp(g,-2.061,1.18,.473)
    tube(navy,[-2.061,1.392,.473],[-2.061,1.461,.473],.029,.041,8,3)
  }
})()
