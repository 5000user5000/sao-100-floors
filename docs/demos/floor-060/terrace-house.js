/* 背風坪｜旅人的住宅。僅以共用幾何函式組裝，不讀畫面或存檔。 */
(() => {
  'use strict'
  const rise = 3.15, stepCount = 15
  const cream = '#fff3d7', mint = '#a8d5bf', pine = '#895d45'
  const oak = '#be8a5c', brass = '#daa75e', dark = '#4a6362'
  // 地籍的色相決定簷口、屋面及家飾。保持印染感，保留陰影和日照差。
  function tint(deg, light) {
    const channel = n => {
      const k = (n + deg / 30) % 12
      const value = light - .43 * Math.min(light, 1-light) * Math.max(-1, Math.min(k-3, 9-k, 1))
      return Math.round(255*value).toString(16).padStart(2,'0')
    }
    return '#' + channel(0) + channel(8) + channel(4)
  }

  window.drawTravelerHouse = function (g, house, section=0) {
    const {box, beam, tube, ball, face} = g
    const {h=1, hue=178, shape=0, material=0} = house
    const floors = Math.max(1, Math.min(3, h))
    const stop = section ? Math.min(floors, section) : floors
    const paint = tint(hue, .41), pale = tint(hue, .74), seam = tint(hue,.31)
    const skin = ['#f0d4af','#eee8d8','#bad2da','#aadddf'][material]
    const finish = [1,2,3,7][material]
    const frame = material < 2 ? pine : dark
    const grain = material < 2 ? 1 : 3
    const glass = material === 3

    // 層板上表面 y=.12+n*3.15。二樓起四片圍出右側梯井。
    function floor(n,y) {
      const mat = n ? 1 : 2
      const deck = (x0,x1,z0,z1) => {
        box('#896854',(x0+x1)/2,y-.063,(z0+z1)/2,x1-x0,.114,z1-z0,mat)
        // 板面與踏階齊平，錯縫在梯口及牆邊截斷。
        const timber=['#d2a373','#ddb384','#e3bb91','#d9ab7d','#e5bd93']
        for(let i=0;i<20;i++){
          const l=Math.max(z0,-2.5+i*.25),r=Math.min(z1,-2.25+i*.25)
          if(l>=r)continue
          for(let j=0;j<5;j++) {
            const a=Math.max(x0,-.7+2.13*j+[.23,.94,1.65][i%3])
            const b=Math.min(x1,-.7+2.13*(j+1)+[.23,.94,1.65][i%3])
            if(b-a<=.009)continue
            box(timber[(j*3+i*2)%5],(a+b)/2,y-.003,(l+r)/2,b-a-.007,.006,r-l-.005,1)
          }
        }
      }
      if(!n) { deck(3.5,8.5,-2.5,2.5); return }
      deck(3.5,7.26,-2.5,2.5)
      deck(7.26,8.5,-2.5,-1.5)
      deck(7.26,8.5,1.5,2.5)
      deck(8.36,8.5,-1.5,1.5)
      // 下面一段的出梯端保持開放，轉身通往房間。頂層才封住梯井前緣。
      box(oak,7.237,y-.08,0,.06,.18,3.02,1)
      for(const z of [-1.45,0,1.45]) box(frame,7.21,y+.38,z,.064,.76,.064,grain)
      for(const dy of [.33,.77]) box(dy>.5?paint:oak,7.21,y+dy,0,.079,.065,3,1)
      if(n===floors-1) {
        box(frame,8.31,y+.38,1.53,.064,.76,.064,grain)
        for(const dy of [.33,.77]) box(dy>.5?paint:oak,7.76,y+dy,1.53,1.18,.065,.079,1)
      }
    }

    function stairs(y,cut) {
      const dy=rise/stepCount, dz=3/stepCount
      for(let k=0;k<stepCount;k++) {
        const z=1.5-(k+.5)*dz, top=y+(k+1)*dy
        box(k%2?oak:'#d29c67',7.8,top-.041,z,1,.082,dz,1)
        box(pine,7.8,top-(dy+.082)/2,z+.077,.97,dy-.082,.046,1)
        // 踏鼻深淺變化讓上行時看得出每級邊線。
        box(dark,7.8,top-.027,z+.099,.98,.025,.015,3)
        for(const side of [-1,1]){
          const a=7.8+side*.391
          box(brass,a,top+.001,z+.084,.106,.004,.019,3)
        }
      }
      for(const x of [7.35,8.25]) beam(frame,[x,y+.02,1.44],[x,y+rise-.16,-1.46],.11,.115,grain)
      for(const k of [0,5,10,14]) {
        const z=1.5-(k+.5)*dz, top=y+(k+1)*dy
        box(frame,7.324,top+.345,z,.046,.69,.046,grain)
      }
      beam(paint,[7.324,y+dy+.69,1.40],[7.324,y+rise+.69,-1.40],.059,.065,1)
      // 剖面用三道金色踏緣表示上樓方向，不在行走區增加柱子。
      if(cut) for(const k of [0,7,14])
        box(brass,7.8,y+(k+1)*dy+.004,1.48-k*dz,.89,.008,.034,3)
    }

    // 壁面座標 u 沿牆走，v 往上，w 指向外側。實牆與洞口分段建立，保留視線。
    function wall(y,axis,sign,openings,cut) {
      const height=cut?1.16:rise-.12
      const edge=axis==='z'?2.5:2.36
      const block=(color,u,v,w,width,high,depth,mat)=>{
        const a=sign*(2.43+w)
        if(axis==='z') box(color,6+u,y+v,a,width,high,depth,mat)
        else box(color,6+a,y+v,u,depth,high,width,mat)
      }
      const fill=(l,r,b,t)=>{
        t=Math.min(t,height)
        if(t<=b || r<=l)return
        if(cut&&t===height)block(paint,(l+r)/2,height+.01,0,r-l,.02,.14,grain)
        block(skin,(l+r)/2,(b+t)/2,0,r-l,t-b,.14,finish)
      }
      let start=-edge
      for(const [l,r,door] of openings) {
        const b=door?0:glass ? .44 : .84
        const t=door?2.46:glass?2.59:2.38
        const size=r-l,mid=(l+r)/2
        // 窗框嵌入牆身，留出框料和窗台本身的厚度，避免視角改變時相同深度閃爍。
        fill(start,l-.078,0,height)
        if(!door)fill(l-.078,r+.078,0,b-.04)
        fill(l-.078,r+.078,t+.053,height)
        start=r+.078
        const top=Math.min(height,t)
        // 立框貼洞外，不縮減門口。中央視線不放玻璃板。
        for(const u of [l-.039,r+.039]) block(frame,u,(b+top)/2,.006,.078,top-b,.18,grain)
        if(!cut) block(door?paint:frame,mid,t+.053,.007,size+.18,.106,.192,grain)
        if(door)continue
        block(cream,mid,b-.04,.016,size+.24,.08,.245,0)
        if(!cut) {
          const head=t-.34
          // 上氣窗嵌在木框中間。金屬窗扣在室內側，下面留出真正的通風口。
          block('#90c3d1',mid,(head+t)/2,0,size+.012,t-head+.014,.016,7)
          block(brass,l-.028,b+.26,-.10,.052,.14,.043,3)
          block(dark,l+.017,b+.305,-.13,.144,.033,.027,3)
          block(paint,mid,head,0,size,.046,.07,grain)
          if(size>1.9 || glass) {
            for(const u of [l+.25,r-.25]) block(paint,u,(b+t)/2,0,.036,t-b,.065,grain)
          } else {
            block(brass,mid,(head+t)/2,0,.036,t-head,.048,3)
          }
        }
      }
      fill(start,edge,0,height)
      // 窗下飾帶分兩邊，門前不設門檻。
      const portal=openings.some(v=>v[2])
      for(const [l,r] of (portal?[[-edge,-.828],[.828,edge]]:[[-edge,edge]])) {
        block(paint,(l+r)/2,.096,.088,r-l,.192,.036,grain)
        if(material===0) block(oak,(l+r)/2,.27,.082,r-l,.028,.024,1)
        // 內牆護板跟著低窗降低，門邊分段，保留出入口。
        const cap=glass?.36:.72
        block('#8bb4a3',(l+r)/2,cap/2,-.08,r-l,cap,.025,1)
        block(seam,(l+r)/2,.063,-.101,r-l,.126,.042,1)
        block(oak,(l+r)/2,cap,-.105,r-l,.063,.048,1)
        for(let u=l+.22;u<r;u+=.33)block(mint,u,cap/2,-.098,.022,cap-.06,.014,1)
      }
      if(cut)return
      block(frame,0,2.945,-.11,edge*2,.148,.082,grain)
      block(oak,0,2.84,-.12,edge*2,.061,.099,1)
      block(frame,0,height-.102,.1115,2*edge,.144,.083,grain)
      block(pale,0,height-.208,.093,2*edge,.052,.046,grain)
      if(material===1) {
        for(let k=0;k<9;k++) block(k%2?'#e1d7c0':'#e9dfcd',edge*((k+.5)*2/9-1),2.706,.0845,2*edge/9-.018,.104,.029,2)
      }
      if(material>=2) for(const u of [-edge+.09,edge-.09])
        block(dark,u,1.55,.082,.054,2.78,.056,3)
    }

    function room(y,n,cut) {
      floor(n,y)
      const front=[[-2.09,-1.10],[-.75,.75,!n],[1.10,2.09]]
      wall(y,'z',1,front,cut)
      wall(y,'z',-1,[[-1.68,1.68]],cut)
      wall(y,'x',-1,[[-1.86,1.86]],cut)
      g.roomCover(true)
      wall(y,'x',1,[[-1.83,1.83]],cut)
      g.roomCover(n>0)
      const top=cut?1.16:rise-.12
      for(const x of [3.57,8.43])for(const z of [-2.43,2.43])
        box(frame,x,y+top/2,z,.181,top+.052,.181,grain)
      if(n<floors-1) stairs(y,cut)
      if(!cut&&!n){
        // 前門上方吊燈，入口內側維持淨空。
        for(const x of [5.078,6.922]){
          box(frame,x,y+2.04,2.53,.10,.48,.10,grain)
          box('#fff2ba',x,y+2.02,2.611,.126,.26,.105,4)
          for(const v of [1.87,2.17])box(brass,x,y+v,2.61,.168,.045,.16,3)
        }
      }
      furnishings(y,n,cut)
    }

    // 室內靠西側布置用品，正中的地毯和東側樓梯維持動線。
    function herb(x,y,z) {
      tube('#b76146',[x,y,z],[x,y+.204,z],.107,.154,10,0)
      tube('#d8895b',[x,y+.178,z],[x,y+.224,z],.166,.166,10,0)
      tube('#593e30',[x,y+.224,z],[x,y+.231,z],.133,.133,10,2)
      for(let i=0;i<5;i++) {
        const a=i*2.4, dx=Math.sin(a), dz=Math.cos(a)
        const tip=[x+dx*.108,y+.34+i*.039,z+dz*.108]
        beam('#508056',[x,y+.22,z],tip,.014,.014,5)
        for(const flip of [-1,1]){
          const p=[tip[0]+flip*dz*.089,tip[1]+.053,tip[2]-flip*dx*.089]
          const m=[(tip[0]+p[0])/2,tip[1]+.049,(tip[2]+p[2])/2]
          const rib=k=>[m[0]+dx*.043*k,m[1]-.016,m[2]+dz*.043*k]
          face('#76b68a',[tip,rib(-1),m],5)
          face('#76b68a',[rib(-1),p,m],5)
          face('#5c9467',[tip,m,rib(1)],5)
          face('#5c9467',[m,p,rib(1)],5)
        }
      }
    }

    // 西窗束起雙層褶布。上下放寬，繫帶收窄，布側保留可透視的空隙。
    function curtains(y) {
      tube(brass,[3.79,y+2.75,-2.19],[3.79,y+2.75,2.19],.024,.024,10,3)
      for(const s of [-1,1]) {
        ball(brass,3.79,y+2.75,s*2.20,.054,.054,.065,3)
        box(pine,3.715,y+2.738,s*2.08,.17,.072,.066,1)
        const folds=[[2.73,.66],[2.49,.64],[1.53,.27],[1.44,.265],[.94,.53],[.89,.53]]
        for(let i=0;i<=12;i+=3)
          tube(brass,[3.79,y+2.699,s*(2.06-.055*i)],[3.79,y+2.762,s*(2.06-.055*i)],.013,.013,6,3)
        for(let layer=0;layer<2;layer++){
          const point=(j,i)=>{
            const [h,w]=folds[j], f=i/12, tie=j===2||j===3
            return [3.764+layer*.063+(i%2?.047:0)+(tie?.025:0),
              y+h-(j>3?.028*Math.sin(Math.PI*f):0),
              s*(2.07-f*(w+(layer?0:.17))-(tie?.029:0))]
          }
          for(let j=0;j<5;j++)for(let i=0;i<12;i++){
            const color=j===2?brass:j===4||!layer?cream:i===11?mint:i%2?pale:paint
            const a=point(j,i),b=point(j,i+1),c=point(j+1,i+1),d=point(j+1,i)
            face(color,[a,b,c]);face(color,[a,c,d])
          }
        }
        const z=s*1.79
        tube(brass,[3.896,y+1.5,z],[3.91,y+1.23,z+s*.07],.009,.009,6,3)
        tube(cream,[3.91,y+1.24,z+s*.07],[3.91,y+1.13,z+s*.07],.014,.043,8)
      }
    }

    function deskLamp(y) {
      const x=4.12,z=-.265
      const turn=(c,a,b,r,t,m=3)=>tube(c,[x,y+a,z],[x,y+b,z],r,t,16,m)
      turn(seam,.8,.838,.14,.126)
      turn(brass,.838,.88,.126,.067)
      turn(dark,.88,1.092,.045,.026)
      turn(brass,1.064,1.132,.046,.091)
      turn('#ffce79',1.132,1.33,.091,.123,54)
      turn('#fff1bd',1.33,1.393,.123,.085,54)
      turn(brass,1.369,1.397,.208,.208)
      turn(paint,1.397,1.516,.208,.074)
      turn(brass,1.516,1.548,.078,.058)
      ball(seam,x,y+1.567,z,.036,.039,.036,3)
      for(let k=0;k<6;k++){
        const a=(k+.5)*Math.PI/3;
        const lead=(v,r)=>[x+r*Math.cos(a),y+v,z+r*Math.sin(a)];
        beam(brass,lead(1.115,.092),lead(1.333,.124),.008,.009,3);
        beam(brass,lead(1.333,.124),lead(1.381,.097),.008,.009,3);
        beam(seam,lead(1.396,.205),lead(1.512,.079),.009,.011,3);
      }
      turn(seam,1.351,1.36,.119,.119)
      turn(brass,1.156,1.164,.099,.103)
    }

    const covers=['#aa5141','#418688','#e6a355','#314d64','#85a685','#b57551']
    function library(y,cut,n) {
      const low=!n||cut,high=low?1.04:1.895
      const z=.525
      box('#704331',3.73,y+high/2,z,.047,high,.956,1)
      for(const side of [-1,1]) {
        box(pine,3.923,y+high/2,z+side*.459,.389,high,.05,1)
        box(oak,4.133,y+high/2,z+side*.459,.045,high,.068,1)
      }
      for(const h of (low?[.06,.332,.689,1.02]:[.06,.55,1.02,1.445,1.874]))if(h<=high){
        box(oak,3.936,y+h,z,.484,.056,1.034,1)
        box(pine,4.149,y+h-.042,z,.032,.03,.902,1)
      }
      for(let j=0;j<(low?1:2);j++)for(const s of [-1,1]){
        const u=z+s*.216,v=y+.201+j*.221
        box(j?paint:seam,3.955,v,u,.352,.206,.413,1)
        box(brass,4.136,v,u,.026,.082,.17,3)
        box(cream,4.152,v+.011,u,.009,.046,.129)
        box(dark,4.164,v-.031,u,.018,.017,.123,3)
      }
      for(let j=0;j<(low?2:3);j++) {
        const v=y+(low?[.36,.717]:[.578,1.048,1.473])[j]
        let u=.101
        for(let i=0;i<(j===1?5:9);i++){
          const w=.069+((i*3+j)%5)*.008,h=(low?.195:.262)+((i+5*j)*7%8)*.012
          const c=covers[(i*5+2*j)%6],x=4.101-((7*i+j)%3)*.016
          box(c,x-.149,v+h/2,u+w/2,.298,h,w-.004)
          box('#fbe6b4',x-.153,v+h+.002,u+w/2,.255,.005,w-.016)
          box(brass,x+.004,v+.045,u+w/2,.009,.021,w-.005,3)
          box(cream,x+.004,v+h-.085,u+w/2,.009,.051,w*.57)
          u+=w
        }
        if(j===1)for(let i=0;i<(low?3:4);i++){
          box(covers[i],3.934,v+.037+i*.075,.762,.337,.073,.342)
          box(cream,4.106,v+.037+i*.075,.762,.013,.049,.305)
        }
      }
      if(cut)return
      if(!n) {
        // 紙樣架靠牆，顏色和屋主選的門框同源。用過的兩支鉛筆插在陶罐裡。
        box(pine,3.895,y+1.066,.42,.22,.039,.56,1)
        for(let i=0;i<5;i++) {
          const c=[seam,mint,pale,'#e5b856','#ca6849'][i]
          const l=.222+.099*i,h=.126+.022*i
          box(c,3.894,y+1.079+h*.5,l,.064,h,.089,0)
          box(cream,3.93,y+1.117,l,.007,.039,.059)
        }
        box(oak,4.013,y+1.089,.42,.039,.083,.563,1)
        tube('#bf7051',[3.953,y+1.05,.859],[3.953,y+1.211,.859],.067,.078,10,2)
        tube(pine,[3.953,y+1.211,.859],[3.953,y+1.215,.859],.064,.064,10,1)
        for(const a of [-1,1]){
          const end=[3.956+.029*a,y+1.376+.032*a,.848+.083*a]
          tube(a<0?paint:'#c65c47',[3.964,y+1.20,.848+a*.021],end,.014,.014,6,1)
          tube(cream,end,[end[0],end[1]+.036,end[2]+.012*a],.014,.002,6)
        }
      }
      clock(y,n?z:1.369,n?1.9:.712)
    }

    function clock(y,z,base) {
      const cy=y+base+.26
      box(pine,3.98,y+base+.046,z,.301,.091,.568,1)
      for(const [c,x,r,d,m] of [[pine,3.844,.243,.238,1],[brass,4.082,.219,.036,3],[cream,4.118,.195,.009,0]])
        tube(c,[x,cy,z],[x+d,cy,z],r,r,32,m)
      const dial=(a,r)=>[4.135,cy+r*Math.cos(a),z+r*Math.sin(a)]
      for(let i=0;i<12;i++){
        const a=i*Math.PI/6
        beam(dark,dial(a,.18),dial(a,i%3?.155:.137),.013,.01)
      }
      // 與採光預覽同步。指針僅依現在四段時間擺位，不改共用時鐘。
      g.onSky(({period})=>{
        const [h,m]=[[6,18],[10,8],[17,38],[21,12]][period]||[10,8]
        beam(seam,dial((h+m/60)*Math.PI/6,0),dial((h+m/60)*Math.PI/6,.105),.019,.018,3)
        beam(seam,dial(m*Math.PI/30,0),dial(m*Math.PI/30,.15),.014,.017,3)
      })
      ball(brass,4.15,cy,z,.021,.023,.023,3)
    }

    // 斜圖板上的立面與左側縮尺樣屋相互對照。
    function drawing(y) {
      const pt=(u,v,d=0)=>[4.506-v*.551,y+.827+v*.238+d,-.989+u]
      for(const a of [-1,1]){
        box(pine,3.983,y+.914,-.989+a*.402,.065,.228,.053,1)
        beam(oak,pt(a*.457,0),pt(a*.457,1),.058,.05,1)
      }
      const pad=(c,w,lo,hi,d,m=0)=>face(c,[pt(-w,lo,d),pt(w,lo,d),pt(w,hi,d),pt(-w,hi,d)],m)
      pad(pine,.451,0,1,0,1)
      pad(cream,.431,.04,.965,.006)
      pad('#286083',.41,.075,.93,.009)
      const line=(a,b,c,d,w=.009,col=cream)=>beam(col,pt(a,b,.017),pt(c,d,.017),w,.006,0)
      line(-.362,.227,.362,.227)
      for(const s of [-1,1]){
        line(s*.278,.227,s*.278,.604)
        line(0,.823,s*.334,.587,.014)
        line(s*.065,.227,s*.065,.498)
        for(const v of [.317,.48])line(s*.116,v,s*.227,v)
        for(const u of [.116,.172,.227])line(s*u,.317,s*u,.48)
        for(const u of [.278,.065])line(s*u,.122,s*u,.184,.008,mint)
      }
      line(-.065,.495,.065,.495)
      line(-.314,.59,.314,.59)
      line(-.357,.152,.357,.152,.006,mint)
      for(let i=0;i<16;i++){
        const p=j=>[.051*Math.sin(j*Math.PI/8),.681+.084*Math.cos(j*Math.PI/8)]
        line(...p(i),...p(i+1),.009,'#ffcf83')
      }
      for(const u of [-.43,.43]){
        const a=pt(u,.012,.037),b=pt(u,.975,.037)
        tube('#ffe7b8',a,b,.032,.032,10)
        tube(pine,[a[0]+.002,a[1],a[2]],[a[0]+.006,a[1],a[2]],.016,.016,10,1)
      }
      beam(brass,pt(-.47,.02,.02),pt(.47,.02,.02),.029,.028,3)
      for(let i=0;i<23;i++)line(-.34+i*.03,.04,-.34+i*.03,.058,.006,pine)
      tube('#cc6245',pt(-.31,.054,.03),pt(-.025,.054,.03),.013,.013,6,1)
      tube(cream,pt(-.025,.054,.03),pt(.019,.054,.03),.013,.002,6)
    }

    function miniature(y) {
      const z=-1.73
      box(pine,4.36,y+.82,z,.359,.04,.411,1)
      box(cream,4.36,y+.958,z,.273,.236,.323)
      for(const s of [-1,1]){
        const edge=z+s*.201
        face(paint,[[4.198,y+1.056,edge],[4.522,y+1.056,edge],[4.522,y+1.2,z],[4.198,y+1.2,z]],6)
        beam(oak,[4.522,y+1.057,edge],[4.522,y+1.201,z],.014,.018,1)
        const u=z+s*.101
        box('#5d98a6',4.498,y+.961,u,.012,.078,.064,7)
        box(pine,4.507,y+.961,u,.009,.078,.007,1)
        box(oak,4.505,y+.921,u,.03,.009,.084,1)
        box(pine,4.498,y+.951,z+s*.153,.012,.221,.012,1)
      }
      for(const x of [4.496,4.224])
        face(cream,[[x,y+1.073,z-.174],[x,y+1.073,z+.174],[x,y+1.199,z]])
      tube(seam,[4.19,y+1.2,z],[4.532,y+1.2,z],.011,.011,8,6)
      box(pine,4.499,y+.909,z,.014,.138,.07,1)
      ball(brass,4.51,y+.911,z+.021,.006,.006,.006,3)
      tube(brass,[4.495,y+1.101,z],[4.512,y+1.101,z],.037,.037,16,3)
      tube('#2376b3',[4.512,y+1.101,z],[4.518,y+1.101,z],.028,.028,16,7)
    }

    function table(y,n,cut) {
      for(const x of [3.88,4.42])for(const z of [-1.86,-.16]) {
        box(pine,x,y+.362,z,.074,.724,.074,1)
        box(brass,x,y+.06,z,.083,.119,.083,3)
      }
      box(oak,4.14,y+.76,-1.01,.847,.08,1.95,1)
      box(pine,4.14,y+.627,-1.01,.556,.19,1.61,1)
      for(const z of [-1.41,-.61]) {
        box(pale,4.43,y+.625,z,.034,.162,.762,1)
        box(paint,4.449,y+.625,z,.018,.123,.708,1)
        for(const u of [-.085,.085])ball(brass,4.47,y+.63,z+u,.034,.03,.03,3)
        box(brass,4.496,y+.63,z,.021,.024,.171,3)
      }
      // 皮面圓凳推入桌下，不佔通道。
      for(const a of [0,2.094,4.189]){
        const p=(r,v)=>[4.304+r*Math.cos(a),y+v,-1.01+r*Math.sin(a)]
        beam(pine,p(.208,0),p(.121,.412),.045,.044,1)
      }
      tube(oak,[4.304,y+.393,-1.01],[4.304,y+.431,-1.01],.222,.228,16,1)
      tube('#c26e4f',[4.304,y+.431,-1.01],[4.304,y+.492,-1.01],.218,.196,16)
      if(!cut)deskLamp(y)
      if(!n){
        herb(3.97,y+.8,-1.70)
        drawing(y)
        miniature(y)
        cup(4.418,y+.8,-.235)
      }else{
        // 三樓試樣桌，木石、金屬及玻璃分槽展示。
        box(pine,4.085,y+.837,-1.176,.63,.074,1.413,1)
        for(let i=0;i<4;i++){
          const z=-1.673+.329*i
          if(i===0){
            for(let k=0;k<3;k++)box(k===1?pine:oak,4.049,y+.918+k*.087,z,.381,.085,.283,1)
          }else if(i===1){
            for(let k=0;k<2;k++)box(k?'#b5b9b4':'#d5caae',4.049,y+.934+k*.121,z,.351,.119,.274,2)
          }else if(i===2){
            for(const a of [-1,1])box(dark,4.049,y+1.01+a*.116,z,.383,.038,.268,3)
            box('#a7b8be',4.049,y+1.01,z,.383,.202,.041,3)
          }else{
            box('#327aad',4.049,y+1.067,z,.051,.364,.263,7)
            for(const a of [-1,1])box(brass,4.049,y+1.067,z+.135*a,.072,.386,.023,3)
            for(const b of [.889,1.249])box(brass,4.049,y+b,z,.072,.023,.25,3)
          }
          box(brass,4.311,y+.88,z,.09,.014,.221,3)
        }
      }
    }

    function cup(x,y,z) {
      tube(paint,[x,y,z],[x,y+.016,z],.086,.111,14)
      tube(cream,[x,y+.016,z],[x,y+.121,z],.049,.074,14)
      tube('#984c27',[x,y+.121,z],[x,y+.124,z],.063,.063,14)
      for(const a of [-1,1])beam(cream,[x,y+.078+a*.034,z+.048],[x,y+.079,z+.112],.017,.018,0)
    }

    function furnishings(y,n,cut) {
      const matColor=n===1?mint:pale
      // 地毯、包邊和細緯線分層。入口沿 x=6 保持淨空。
      box(paint,5.83,y+.006,.05,1.94,.012,2.73)
      box(matColor,5.83,y+.015,.05,1.79,.006,2.56,23)
      for(const sign of [-1,1]){
        box(cream,5.83+sign*.802,y+.021,.05,.026,.006,2.037)
        for(let i=0;i<8;i++) {
          const z=-.84+.255*i
          const p=(u,v)=>[5.83+sign*(.717+u),y+.022,z+v]
          face(paint,[p(-.039,0),p(0,.068),p(.039,0),p(0,-.068)])
        }
      }
      for(const dz of [-1,1]) {
        for(let i=0;i<3;i++)box(i===1?cream:paint,5.83,y+.022,.05+dz*(1.01+.061*i),1.78,.008,.028)
        for(let i=0;i<9;i++)box(cream,5.07+.19*i,y+.006,.05+dz*1.412,.08,.01,.095)
      }
      if(!cut)curtains(y)
      if(n!==1) library(y,cut,n)
      if(n===1) {
        box(pine,4.112,y+.20,1,.86,.40,2.16,1)
        box(cream,4.112,y+.48,1,.83,.16,2.12)
        box(matColor,4.112,y+.54,1.31,.854,.15,1.54)
        box(paint,4.112,y+.627,.62,.86,.026,.16)
        ball('#ffefd4',4.112,y+.633,.231,.403,.097,.247)
        box(oak,4.112,y+.44,-.102,.89,.88,.067,1)
        box(pine,4.112,y+.4,-.38,.597,.8,.471,1)
        for(const dy of [.234,.591]) {
          box(oak,4.417,y+dy,-.38,.026,.324,.409,1)
          ball(brass,4.452,y+dy,-.38,.033,.033,.033,3)
        }
        for(const z of [.418,1.512]){
          box(oak,4.551,y+.217,z,.028,.302,1.038,1)
          box(brass,4.574,y+.217,z,.024,.042,.18,3)
        }
        for(const z of [.82,.86,1.831,1.87])
          box(cream,4.112,y+.618,z,.854,.009,.019)
        if(!cut)deskLamp(y)
        for(let i=0;i<3;i++)box(covers[i],4.127,y+.824+i*.05,-.511,.292,.047,.166)
      } else table(y,n,cut)
      if(!cut) {
        g.roomCover(true)
        const x=5.55,z=-.35
        for(const u of [-1,1]) {
          box(pine,5.475,y+2.955,u*1.136,3.658,.15,.114,1)
          beam(oak,[3.656,y+2.62,u*1.136],[4.086,y+2.923,u*1.136],.093,.091,1)
          box(brass,4.106,y+2.927,u*1.136,.056,.106,.123,3)
        }
        for(const a of [5.55,7.195])box(pine,a,y+2.956,0,.14,.148,4.727,1)
        tube(brass,[x,y+2.734,z],[x,y+3.03,z],.021,.021,7,3)
        tube(paint,[x,y+2.61,z],[x,y+2.764,z],.24,.069,16,3)
        tube(brass,[x,y+2.588,z],[x,y+2.612,z],.241,.241,16,3)
        ball('#ffe19d',x,y+2.61,z,.098,.102,.098,4)
        g.roomCover(n>0)
      }
      // 入口旁矮櫃及陶盆。
      const dz=n===1?-2.987:0
      box(frame,4.047,y+.317,1.612+dz,.613,.634,1.04,grain)
      box(oak,4.047,y+.671,1.612+dz,.688,.082,1.09,1)
      for(const z of [1.365+dz,1.859+dz]) {
        box(mint,4.365,y+.343,z,.031,.479,.455,1)
        ball(brass,4.396,y+.365,z,.031,.028,.028,3)
      }
      herb(4.077,y+.712,1.842+dz)
      if(n)cup(4.212,y+.712,1.349+dz)
    }

    // 屋面天花、簷下收口與包邊。不同屋頂共用開間與入口位置。
    function eaves(y) {
      box(cream,6,y+.046,0,5.14,.092,5.14)
      for(const sign of [-1,1]) {
        box(frame,6,y+.095,2.57*sign,5.37,.152,.122,grain)
        box(frame,6+2.57*sign,y+.095,0,.122,.152,5.06,grain)
        for(const u of [-1.94,-.99,.99,1.94])
          beam(oak,[6+u,y-.27,2.485*sign],[6+u,y+.047,2.645*sign],.086,.096,1)
      }
    }

    function pitched(y) {
      const edge=2.716, depth=2.704, peak=1.505
      const point=(side,t,z,offset=0)=>[6+side*t*edge,y+peak*(1-t)+offset,z]
      for(const side of [-1,1]) {
        // 暗色底瓦壓住接縫。每列錯半片，收頭有單獨的厚度與亮邊。
        face(seam,[point(side,0,-depth),point(side,1,-depth),point(side,1,depth),point(side,0,depth)],6)
        const colors=[paint,tint(hue,.45),tint(hue,.478),tint(hue,.435)]
        for(let row=0;row<8;row++)for(let j=0;j<12;j++) {
          const left=(j-.5*(row%2))*2*depth/11-depth
          const z0=Math.max(-depth,left)+.005,z1=Math.min(depth,left+2*depth/11)-.005
          if(z1<=z0)continue
          const a=row/8, b=(row+1)/8
          const tip=z=>point(side,b,z,.069)
          face(colors[(j+3*row+(side+1))%colors.length],[
            point(side,a,z0,.019),point(side,a,z1,.019),tip(z1),tip(z0)
          ],6)
          face(seam,[tip(z0),tip(z1),point(side,b,z1,.012),point(side,b,z0,.012)],6)
        }
        box(paint,6+side*edge,y-.031,0,.073,.097,depth*2,6)
      }
      tube(paint,[6,y+peak, -depth-.055],[6,y+peak,depth+.055],.104,.104,10,6)
      for(const z of [-1,1]) {
        const left=point(-1,1,z*depth), right=point(1,1,z*depth)
        const top=point(1,0,z*depth)
        face(cream,[left,right,top])
        for(const p of [left,right])beam(paint,p,top,.104,.138,1)
        box(frame,6,y+.107,z*depth,5.22,.11,.078,1)
        box(pine,6,y+.76,z*depth,.099,1.27,.073,1)
        for(const dir of [-1,1]) {
          beam(oak,[6+dir*.037,y+.27,z*depth],[6+dir*1.25,y+.771,z*depth],.078,.07,1)
        }
      }
    }

    function barrel(y) {
      const a=i=>Math.PI*i/14
      const rim=(i,z)=>[6-2.69*Math.cos(a(i)),y+1.32*Math.sin(a(i)),z]
      for(let i=0;i<14;i++){
        face(i%2?paint:tint(hue,.445),[rim(i,-2.68),rim(i+1,-2.68),rim(i+1,2.68),rim(i,2.68)],3)
        for(const z of [-2.68,2.68]){
          face(cream,[[6,y,z],rim(i,z),rim(i+1,z)])
          beam(seam,rim(i,z),rim(i+1,z),.081,.108,3)
        }
        if(i>0)beam(pale,rim(i,-2.68),rim(i,2.68),.034,.065,3)
      }
      for(const z of [-2.68,2.68]) {
        box(frame,6,y+.055,z,5.25,.105,.058,grain)
        const f=z>0?1:-1
        for(let i=0;i<9;i++) {
          const x=5.42+.145*i,high=.53-.065*Math.abs(i-4)
          box(paint,x,y+.49,z+f*.023,.071,high,.062,grain)
        }
      }
    }

    function terrace(y,modern) {
      const depth=modern?5.59:5.33
      box(paint,6,y+.088,0,depth,.176,depth,3)
      if(modern){
        // 退縮的採光帶和出挑薄簷，與平頂女兒牆區別。
        box('#8ec5d3',6,y+.435,-.35,3.58,.53,3.03,7)
        for(const x of [4.207,5.4,6.6,7.793])for(const z of [-1.88,1.18])
          box(dark,x,y+.437,z,.069,.531,.087,3)
        box(seam,6,y+.766,-.35,4.12,.137,3.61,3)
        box(pale,6,y+.852,-.35,4.18,.046,3.65,3)
      } else {
        for(const s of [-1,1]) {
          box(cream,6,y+.33,s*2.465,5.05,.33,.12)
          box(cream,6+s*2.465,y+.33,0,.12,.33,4.81)
          box(seam,6,y+.517,s*2.465,5.12,.057,.159,3)
          box(seam,6+s*2.465,y+.517,0,.159,.057,4.77,3)
        }
      }
    }

    // 東側水切和回屋的石階共用一段地坪，在剖視時仍能看清楚哪裡是外街。
    for(let j=0;j<12;j++) {
      const a=-2.748+(j+.5)*.458
      box('#998679',8.587,.022,a,.163,.043,.449,2)
      box('#e4d2b8',8.843,.011,a,.351,.021,.452,2)
      box('#cebda2',9.201,.01,a,.345,.021,.45,2)
      box('#907e70',9.435,.01,a,.097,.022,.455,2)
      if(j===1||j===10){
        box(dark,8.828,.029,a,.21,.016,.291,3)
        for(let k=-2;k<=2;k++)box('#455258',8.828,.038,a+.05*k,.16,.009,.02,3)
      }
    }
    for(const w of [-1,1]){
      for(let i=0;i<3;i++){
        const x=6+w*(1.209+i*.54)
        box('#d8c19d',x,.024,2.637,.539,.041,.275,2)
        box('#c0aa8c',x,.023,-2.658,.537,.041,.281,2)
      }
    }
    for(const x of [5.6,6.4]) {
      box('#c6a886',x,.041,2.709,.797,.074,.323,2)
      box(brass,x,.078,2.812,.782,.006,.019,3)
    }
    box(oak,6,.071,2.519,1.577,.123,.112,1)
    for(let n=0;n<stop;n++){
      g.roomCover(n>0)
      room(.12+n*rise,n,!!section&&n===stop-1)
      if(!n)window.travelerTools(g,paint,seam,cream,section===1,floors>1)
    }
    g.roomCover(true)
    if(!section) {
      const y=floors*rise
      eaves(y)
      if(shape===0) pitched(y+.17)
      else if(shape===2) barrel(y+.17)
      else terrace(y+.17,shape===3)
    }
    g.roomCover(false)
  }
})()
