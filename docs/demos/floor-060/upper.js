"use strict";
// 北坡的轉運廊與東側貨梯是街景試排。行人仍走原有下街，不在遠景開啟交通。
window.drawUpperStreet = function drawUpperStreet(g,env,s){
  const {box,beam,tube,face,ball}=g,{sin,cos,PI}=Math;
  const pair=[-1,1],snow=s.season===3;
  const navy="#29475b",steel="#436d83",mint="#62aa9e",bronze="#ad7042",gold="#edbd6d",
    ivory="#fff1cf",plaster="#e7dcc2",ash="#94a19a",brown="#784437",wood="#c3834b",
    pane=g.dusk("#87c5d0","#ffda90",4,.3),shine=7,cap=snow?"#e5eeee":"#53918d";
  const iron=(c,a,b,w,t=w)=>beam(c,a,b,w,t,3);
  function pennant(x,y,z){
    tube(navy,[x,y,z],[x,y+2.47,z],.07,.048,6,3);
    ball(gold,x,y+2.51,z,.12,.15,.12,3);
    const hem=(t,f)=>[x+t*1.95,y+2.25-.18*sin(t*PI)-(.87-.46*t)*f,z+.16*sin(6*t)];
    for(let i=0;i<8;i++){
      const a=i/8,b=(i+1)/8;
      for(const [u,v,c] of [[0,.72,mint],[.72,.88,ivory],[.88,1,gold]])
        face(c,[hem(a,u),hem(b,u),hem(b,v),hem(a,v)],12);
    }
  }
  // 上承棧道繞過各戶後窗。藍色雙肋自兩岸向上收，露出拱頂透空的菱形繫桿。
  function crossing(){
    const span=13.68,deck=11.7;
    box(navy,0,deck-.32,-16.52,span*2,.52,3.11,3);
    box(snow?ivory:wood,0,deck-.055,-16.52,span*2,.11,3.23,1);
    for(const d of pair){
      const z=-16.52+1.27*d;
      const pt=(j,dy=0,dz=0)=>[span*j/16,11.79+9.95*(1-(j/16)**2)+dy,z+dz];
      for(let i=-16;i<16;i++){
        iron(steel,pt(i),pt(i+1),.42,.51);
        iron(gold,pt(i,.18,.215*d),pt(i+1,.18,.215*d),.074,.112);
        iron(navy,pt(i,-.87),pt(i+1,-.87),.21,.24);
        iron(mint,pt(i,i%2?0:-.87),pt(i+1,i%2?-.87:0),.14);
        if(d===1){
          iron(navy,pt(i),pt(i,0,-2.54),.145);
          iron(steel,pt(i,0,i%2?0:-2.54),pt(i+1,0,i%2?-2.54:0),.101);
        }
        if(i%2===0){
          const x=pt(i)[0];
          for(const u of pair)iron(steel,[x+u*.855,deck-.58,z],[x,deck-1.13,z],.103);
          if(i===-16)continue;
          iron(navy,[x,deck,z],pt(i,-.64),.092);
          box(gold,x,pt(i,-.8)[1],z,.27,.39,.32,3);
          box(steel,x,deck+.18,z,.19,1.36,.22,3);
          box(ivory,x,deck+.95,z,.167,.22,.166,4);
        }
      }
      for(const h of [-1.14,-.42,.42,.78])box(h===-.42?gold:navy,0,deck+h,z+(h<0?.28:0)*d,27.41,.107,.125,3);
    }
    // 拱冠的黃銅方榫和穿心銷。
    for(const a of pair){
      iron(navy,[a*1.15,21.66,-14.96],[0,22.63,-14.96],.22);
      iron(gold,[a*1.15,21.66,-14.96],[0,20.68,-14.96],.15);
    }
    tube(gold,[0,21.66,-15.1],[0,21.66,-14.72],.51,.51,12,3);
    tube(mint,[0,21.66,-14.71],[0,21.66,-14.64],.35,.31,12,7);
    // 棧橋上的木材車，短木上兩道銅束。
    for(const x of [-6.1,-2.85]){
      for(const d of pair)for(const k of pair)
        tube(navy,[x+d,12,-16.52+.54*k],[x+d,12,-16.52+.77*k],.31,.31,10,3);
      box(brown,x,12.33,-16.52,3.05,.23,1.73,1);
      for(let j=0;j<4;j++)box(j%2?wood:"#dca768",x,12.54+j*.215,-16.52,2.91,.196,1.45,1);
      for(const u of pair)box(bronze,x+u*.84,12.89,-16.52,.105,.86,1.51,3);
    }
  }
  // 轉運棧與後排的職人住宅。平台階差留出中央的公共通道。
  function terrace(x,w,z,h){
    box("#98a19b",x,h/2-.08,z,w,h,9.02,2);
    for(const v of [.38,.64,.94]){
      box(v>.9?steel:ash,x,h*v,z,w+.16,.31,9.39,2);
    }
    box(plaster,x,h-.08,z,w+.42,.16,9.57,2);
    for(let i=-1;i<=1;i++){
      const a=x+i*w*.335;
      box(navy,a,h*.56,z+4.526,w*.232,h*.61,.09,3);
      for(let j=1;j<4;j++)box(steel,a,h*(.26+j*.154),z+4.6,w*.24,.086,.09,3);
      for(const u of pair)box(plaster,a+u*w*.127,h*.47,z+4.6,.25,h*.95,.39,2);
    }
  }
  // 後街的轉運廊從台地下穿過。保留高處的住家與棧道，窗口下留一處雙向通光的送貨間。
  function transferHall(d){
    const mid=d*10.23,inner=1.892,tall=3.591,top=4.87,z=-20.7;
    const panel=(c,a,b,y,h,s,l,m=2)=>box(c,d*(a+b)/2,y,s,b-a,h,l,m);
    for(const [a,b] of [[2.93,10.23-inner],[10.23+inner,13.55]]){
      panel("#98a19b",a,b,top/2-.08,top,z,9.02);
      for(let j=0;j<3;j++)panel(j===2?steel:ash,a-.057,b+.062,top*[.38,.64,.94][j],.296,z,9.391);
      panel(navy,a+.153,b-.155,2.152,2.711,z+4.553,.095,3);
      const n=Math.max(1,Math.floor(b-a));
      for(let i=0;i<=n;i++){
        const u=d*(a+.12+(b-a-.24)*i/n);
        box(plaster,u,2.34,z+4.645,.216,4.68,.396,2);
        for(const y of [1.196,3.41])box(steel,u,y,z+4.661,.291,.198,.469,3);
      }
      for(const y of [1.066,3.506])panel(brown,a,b,y,.14,z+4.606,.268,1);
    }
    box(steel,mid,(top+tall)*.5,z,inner*2,top-tall,9.281,2);
    box(plaster,d*8.24,top-.08,z,11.04,.161,9.578,2);
    box(ash,mid,.373,z,inner*2,.761,9.132,2);
    for(const n of pair){
      const ux=mid+n*(inner-.167);
      box(brown,ux,1.288,z,.324,.235,8.981,1);
      box(gold,ux,1.417,z,.326,.038,8.998,3);
      for(let j=0;j<7;j++){
        const v=z+3.988-j*1.383;
        box(j%2?navy:steel,ux,1.989,v,.458,.985,.81,1);
        for(const t of pair)box(bronze,ux,2.503,v+t*.257,.529,.065,.089,3);
        box(ivory,ux-n*.236,1.842,v,.027,.139,.227,2);
      }
    }
    for(let k=0;k<4;k++){
      const v=-16.009-k*2.884;
      for(const n of pair){
        const px=mid+n*1.623;
        box(navy,px,2.053,v,.186,2.949,.236,3);
        iron(steel,[px,2.522,v],[mid+n*.842,3.431,v],.152,.169);
        box(gold,px,2.442,v,.222,.117,.268,3);
        const scale=k===0?1:.702,post=mid+n*1.302;
        beam(bronze,[px,2.714,v+.136],[post,2.714,v+.239],.053,.056,3);
        tube(navy,[post,2.491,v+.239],[post,2.753,v+.239],.028,.026,7,3);
        tube(pane,[post,2.152,v+.239],[post,2.587,v+.239],.104*scale,.146*scale,7,4);
        for(const y of [2.176,2.571])tube(gold,[post,y,v+.239],[post,y+.058,v+.239],.178*scale,.184*scale,7,3);
      }
      box(navy,mid,3.447,v,3.604,.234,.294,3);
      box(gold,mid,3.346,v+.139,3.577,.054,.042,3);
    }
    for(const n of pair)iron(gold,[mid+n*.449,.783,-16.109],[mid+n*.449,.783,-25.431],.049,.049);
    // 遠端是暖色收貨間，側光順著四座框架進入。兩端不同色的窗框對應外面兩段檐廊。
    const paint=d>0?"#a74838":"#23615d";
    const bright=g.dusk(d>0?"#f6c185":"#9ad1cc","#ffd983",4,.28);
    box(steel,mid,1.773,-24.902,3.576,1.911,.202,3);
    for(let i=-2;i<=2;i++){
      const u=mid+i*.603;
      box(paint,u,2.254,-24.778,.579,2.538,.143,1);
      box(bright,u,2.165,-24.689,.481,1.726,.061,7);
      for(const y of [1.698,2.722])box(plaster,u,y,-24.632,.559,.078,.069,2);
    }
  }
  function home(x,z,y,w,h,c){
    const t=y+h,r=w*.56;
    box(plaster,x,y+h*.5,z,w,h,4.58,2);
    for(const d of pair){
      face(plaster,[[x-w/2,t,z+d*2.29],[x+w/2,t,z+d*2.29],[x,t+1.86,z+d*2.29]],2);
      beam(snow?ivory:c,[x+r*d,t-.18,z],[x,t+1.91,z],5.33,.2,6);
      for(let i=0;i<5;i++){
        const f=i/5;
        box(snow?ivory:navy,x+r*d*(1-f),t-.088+f*2.09,z,.088,.136,5.41,6);
      }
      iron(navy,[x+r*d,t-.18,z+2.7],[x,t+1.91,z+2.7],.17);
      box(brown,x+(w/2-.087)*d,y+h*.5,z+2.3,.17,h,.18,1);
    }
    box(gold,x,t+1.99,z,.164,.18,5.54,3);
    box(brown,x+w*.22,t+1.27,z-.97,.61,2.66,.69,2);
    box(ivory,x+w*.22,t+2.62,z-.97,.79,.24,.87,2);
    for(let j=0;j<Math.floor(h/2.86);j++){
      const a=t-1.62-j*2.92;
      for(const d of pair){
        const u=x+d*w*.23;
        box(navy,u,a,z+2.31,1.55,1.98,.18,1);
        box(j%2?pane:"#6da2aa",u,a,z+2.41,1.31,1.73,.043,j%2?shine:7);
        box(ivory,u,a,z+2.46,.102,1.82,.071);
        box(ivory,u,a+.31,z+2.46,1.42,.093,.074);
        box(c,u,a-1,z+2.52,1.78,.2,.5,6);
      }
      box(ivory,x,a-1.32,z,w+.22,.17,4.86,2);
    }
// 由山坡回望轉運棧，先見交叉的屋架，再望見工作窗。住戶和貨梯不共用同一種簷口。
    const mid=Math.abs(x)<8,large=Math.abs(x)>15;
    const frame=large?navy:mid?brown:"#526555",sill=large?steel:mid?"#a5684c":mint;
    const sillTop=snow?"#e6eeed":"#f2cf90",dark="#203746";
    const wall=z-2.29,at=(u,v,o)=>[x+u,v,wall-o];
    const part=(paint,u,v,o,l,b,d,m=1)=>box(paint,...at(u,v,o),l,b,d,m);
    const brace=(paint,u,v,a,b,o,bw,m=1)=>beam(paint,at(u,v,o),at(a,b,o),bw,bw,m);
    const flat=(paint,u,v,o,l,b,m)=>face(paint,[at(u-l/2,v-b/2,o),at(u-l/2,v+b/2,o),at(u+l/2,v+b/2,o),at(u+l/2,v-b/2,o)],m);
    const head=t-.17;
    for(const side of pair){
      const q=(w/2-.125)*side;
      part(frame,q,y+h*.5,.051,.206,h,.155);
      part(steel,q-side*.162,y+h*.5,.13,.088,h,.114,3);
      brace(navy,side*r,t-.18,0,t+1.91,.416,.167,3);
      brace(snow?ivory:gold,side*r,t-.075,0,t+2.015,.50,.061,3);
      brace(frame,q,head,q*.53,head-.683,.12,.134);
      brace(frame,q*.39,t+.971,q*.77,head,.069,.11);
      part(sill,q,y+.33,.12,.281,.582,.239,2);
    }
    part(frame,0,head,.089,w+.143,.242,.227);
    part(wood,0,head+.084,.198,w-.041,.07,.087);
    if(mid){
      const hub=t+.616;
      tube(frame,at(0,hub,.013),at(0,hub,.186),.589,.589,12,1);
      tube(gold,at(0,hub,.188),at(0,hub,.235),.478,.494,12,3);
      tube(x>0?pane:"#84b5c2",at(0,hub,.239),at(0,hub,.263),.407,.407,12,shine);
      for(let k=0;k<3;k++){
        const i=sin(PI*k/3)*.421,j=cos(PI*k/3)*.421;
        brace(frame,-i,hub-j,i,hub+j,.282,.065);
      }
    }else{
      part(frame,0,t+.588,.081,1.244,1.031,.176);
      flat(dark,0,t+.571,.171,1.084,.824,3);
      for(let k=0;k<4;k++)part(large?steel:sill,0,t+.248+k*.212,.195,1.032,.112,.179,3);
      part(sillTop,0,t+.046,.192,1.391,.094,.264,2);
      part(frame,0,t+1.461,.104,.122,.75,.166);
    }
    const floors=Math.floor(h/2.86);
    for(let j=0;j<floors;j++){
      const row=t-1.608-j*2.92;
      const glass=g.dusk(large?"#6094ab":"#7cb7be",mid?"#ffca77":"#ffdc95",4,.32);
      // 較矮的一戶看向拱下，另一戶二樓有窄小的托欄。窄框與採光氣窗分層。
      const gallery=mid&&j===0;
      const lintel=row+.926,low=row-(gallery?1.142:.898);
      const wide=large?1.632:1.365;
      part(frame,0,row-1.292,.092,w-.19,.167,.163);
      if(!large&&j>0&&row-1.36>y+.3)part(sill,0,row-1.414,.166,w+.021,.092,.236,3);
      for(const side of pair){
        const u=side*w*.224;
        const H=lintel-low;
        part(frame,u,(low+lintel)/2,.081,wide,H,.187);
        const lit=(side>0)!==(j%2===0)!==(x<0);
        flat(lit?glass:"#669ba8",u,(low+lintel)/2,.182,wide-.225,H-.216,shine);
        part(plaster,u,(low+lintel)/2,.206,.073,H-.159,.082,2);
        part(large?mint:ivory,u,lintel-.468,.219,wide-.081,.091,.098,2);
        if(large)part(navy,u,row-.27,.239,wide-.055,.075,.088,3);
        part(snow?ivory:sill,u,low-.033,.239,wide+.264,.169,.416,large?3:2);
        if(!gallery){
          for(const k of pair)part(steel,u+k*wide*.326,low-.175,.168,.161,.171,.261,3);
        }
      }
      if(gallery){
        part(brown,0,low-.121,.486,w-.52,.194,.981);
        part(steel,0,low-.187,.948,w-.444,.143,.144,3);
        for(const side of pair){
          const u=side*(w*.5-.327);
          brace(frame,u,low-.861,u,low-.199,.155,.166);
          beam(frame,at(u,low-.821,.099),at(u,low-.206,.857),.149,.149,1);
          part(navy,u,low+.464,.515,.076,.091,.935,3);
          part(sillTop,u,low+.886,.491,.108,.114,.969,2);
        }
        for(let k=-5;k<=5;k++)part(navy,k*(w-.654)/10,low+.4,.924,k%5?.067:.141,.973,.096,3);
        part(steel,0,low+.152,.929,w-.551,.077,.129,3);
        part(sillTop,0,low+.881,.939,w-.406,.133,.172,3);
      }
    }

    tube(navy,[x,t+.55,z+2.28],[x,t+.55,z+2.42],.49,.49,12,3);
    tube(pane,[x,t+.55,z+2.426],[x,t+.55,z+2.49],.36,.36,12,shine);
  }
  for(const d of pair){
    terrace(d*17.69,8,-19.71,11.7);
    box(ash,d*18.36,5.76,-24.82,6.72,11.64,1.18,2);
    box(plaster,d*18.36,11.61,-25.04,6.91,.18,1.08,2);
// 坡頂望向轉運臺底部。臺身背後隔著窄溝，無人行出口，拱形採光帶對內照亮料間。
    {
      const wall=-25.41,wooden=d<0,paint=wooden?"#844c36":navy,edge=wooden?"#a3724c":"#438780";
      const pane=g.dusk(wooden?"#7aa5ab":"#6fb4be",wooden?"#ffda88":"#ffc56c",4,.236);
      const part=(c,i,y,dz,w,h,t,m=2)=>box(c,18.36*d+i,y,wall-dz,w,h,t,m);
      const cap=snow?"#f1f2df":"#ead7a7";
      part(steel,0,8.36,.079,6.644,.289,.221);
      part(plaster,0,8.548,.173,6.772,.122,.269);
      part(paint,0,11.329,.138,6.78,.238,.312,1);
      part(cap,0,11.559,.251,6.92,.229,.367);
      for(let k=-1;k<=1;k++){
        const x=k*2.186,arc=(i,r,off)=>[18.36*d+x+r*cos(i*PI/8),10.224+r*sin(i*PI/8),wall-off];
        part(navy,x,9.514,.048,1.682,1.425,.108,3);
        part(k?(wooden?pane:"#538090"):(wooden?"#588b91":pane),x,9.549,.122,1.475,1.353,.047,7);
        for(let j=0;j<8;j++){
          const a=arc(j,.818,.178),b=arc(j+1,.818,.178);
          face(navy,[arc(0,0,.099),arc(j+1,.848,.099),arc(j,.848,.099)],3);
          face(j%2?edge:paint,[arc(0,0,.166),arc(j+1,.811,.166),arc(j,.811,.166)],1);
          beam(j===0||j===7?ash:cap,a,b,.17,.147,2);
        }
        for(let n=-1;n<=1;n++)part(paint,x+n*.399,9.528,.185,.092,1.452,.123,1);
        part(paint,x,9.831,.192,1.536,.096,.172,1);
        part(cap,x,10.227,.208,1.791,.12,.24);
        part(steel,x,8.751,.241,1.84,.178,.388,3);
        part(cap,x,11.064,.256,.284,.316,.275);
        for(const side of pair)part(ash,x+side*.824,9.499,.187,.148,1.452,.214);
      }
      for(let j=0;j<4;j++){
        const x=(j-1.5)*2.186;
        part(plaster,x,9.908,.115,.237,2.587,.273);
        part(cap,x,10.286,.218,.352,.265,.336);
        part(steel,x,11.189,.243,.254,.261,.274,3);
        part(gold,x,10.253,.388,.211,.067,.055,3);
      }
    }

    transferHall(d);
    home(d*10.91,-22.91,4.87,4.39,d>0?9.52:6.61,steel);
    home(d*5.77,-22.34,4.87,4.88,d>0?6.07:8.8,d>0?mint:"#b86547");
    home(d*19.18,-22.93,11.7,4.38,d>0?5.92:4.4,d>0?navy:mint);
  }
  crossing();
  // 西端磨坊。帆架由中央木軸伸出，帆布逐格收分，留出一段裸露桁格。
  function mill(){
    const x=-16.32,z=-18.37;
    tube(ivory,[x,11.7,z],[x,19.84,z],2.12,1.14,12,2);
    for(const [y,r] of [[11.87,2.24],[15.19,2.32],[19.81,1.54]]){
      tube(navy,[x,y-.15,z],[x,y+.14,z],r,r,12,3);
      tube(gold,[x,y+.14,z],[x,y+.23,z],r+.037,r+.037,12,3);
    }
    for(let j=0;j<12;j++){
      const p=(k,r,y)=>[x+sin(k*PI/6)*r,y,z+cos(k*PI/6)*r];
      iron(steel,p(j,2.23,15.26),p(j,2.23,16.27),.076);
      iron(gold,p(j,2.23,16.27),p(j+1,2.23,16.27),.092);
      if(j%2)continue;
      iron(navy,p(j,1.9,13.17),p(j,1.74,14.69),.91,.27);
      iron(g.dusk("#87c5d0","#ffda90",3,.3),p(j,1.96,13.34),p(j,1.8,14.56),.67,.26);
      iron(brown,p(j,1.81,14.38),p(j,2.22,15.18),.133);
    }
    tube(cap,[x,20.06,z],[x,22.23,z],1.76,.33,12,6);
    tube(gold,[x,22.15,z],[x,22.61,z],.36,.15,12,3);
    tube(bronze,[x,19.55,z],[x,19.55,-15.19],.29,.41,12,3);
    for(let j=0;j<4;j++){
      const a=PI*.164+j*PI/2;
      const p=(r,b)=>[x+r*cos(a)-b*sin(a),19.55+r*sin(a)+b*cos(a),-15.66+.15*b];
      // 14 的轉軸與中間銅銷同心，四片帆與桁架一同轉向。
      beam(brown,p(.27,0),p(4.34,0),.14,.19,14);
      beam(wood,p(1.35,.56),p(4.31,1.19),.098,.098,14);
      for(let k=0;k<8;k++){
        const r=1.35+k*.42,f=.56+.09*k;
        beam(wood,p(r,-.18),p(r,f+.13),.081,.081,14);
        if(k>0&&k<7)face(k===1||k===6?mint:ivory,[p(r,0),p(r+.42,0),p(r+.42,f+.09),p(r,f)],14);
      }
    }
    ball(gold,x,19.55,-15.11,.42,.42,.21,3);
  }
  // 四柱貨梯和雙索捲揚輪。兩個輪緣朝向報時塔，下方露出半層高差的載貨台。
  function hoist(){
    const x=25.54,z=-13.24;
    for(const d of pair)for(const u of pair){
      const a=x+d*1.81,b=z+u*2.17;
      box(ash,a,1.08,b,.73,2.24,.74,2);
      box(steel,a,9.5,b,.32,16.9,.33,3);
      for(const y of [2.3,6.41,10.52,14.63,17.16]){
        box(navy,a,y,b,.52,.51,.56,3);
        box(gold,a,y+.19,b,.55,.11,.61,3);
      }
    }
    for(const d of pair){
      const a=x+d*1.81,b=z+d*2.17;
      for(let j=0;j<4;j++){
        const low=2.3+j*4.11,hi=Math.min(17.16,low+4.11);
        box(steel,a,hi,z,.29,.31,4.4,3);
        box(steel,x,hi,b,3.72,.31,.29,3);
        for(const u of pair){
          iron(navy,[x+u*1.81,low,b],[x-u*1.81,hi,b],.147);
          if(j!==1)iron(mint,[a,low,z+u*2.17],[a,hi,z-u*2.17],.137);
        }
      }
      box(steel,x,9,z+d*1.82,.35,17.9,.16,3);
      const p=(j,r,b=0)=>[x+d*1.16+b,18.53+sin(j*PI/10)*r,z+cos(j*PI/10)*r];
      for(let j=0;j<20;j++){
        iron(navy,p(j,1.88),p(j+1,1.88),.37,.24);
        iron(gold,p(j,1.9,d*.19),p(j+1,1.9,d*.19),.079,.115);
        if(!(j%2))beam(bronze,p(j,.26),p(j,1.83),.135,.135,18);
      }
      // 載台與配重相向運行，繩頭留在捲輪外緣。
      const line=x+d*1.16;
      tube(navy,[line,6.4,z+1.92],[line,18.56,z+1.92],.039,.039,6,20);
      box(gold,line,6.48,z+1.82,.196,.235,.35,20);
      tube(navy,[line,10.37,z-1.92],[line,18.56,z-1.92],.039,.039,6,21);
      for(let i=0;i<4;i++)box(i%2?steel:gold,line,10.28-i*.228,z-1.92,.693,.222,.119,21);
      iron(steel,[a,17.15,z-1.32],[a,18.56,z],.29);
      iron(steel,[a,17.15,z+1.32],[a,18.56,z],.29);
    }
    tube(bronze,[23.26,18.53,z],[27.72,18.53,z],.32,.32,12,3);
    tube(gold,[23.23,18.53,z],[23.55,18.53,z],.49,.49,12,3);
    box(brown,x,6.48,z,3.3,.28,3.57,19);
    for(let i=0;i<3;i++){
      const b=z+(i-1)*1.04;
      for(let j=0;j<1+(i%2);j++){
        const y=7.14+j*1.05;
        box(wood,x,y,b,2.79,.99,1,19);
        for(const d of pair){
          box(brown,x+d*.89,y,b,.124,1.04,1.029,19);
          beam(ivory,[x-1.42,y-.467*d,b-.47],[x-1.42,y+.467*d,b+.47],.095,.088,19);
        }
      }
    }
    pennant(25.58,17.28,z+2.17);
  }
  // 拱頂裝卸棚。西側以藍玻璃採光，內側保留實體屋梁與提貨門。
  function depot(){
    const x=25.52,z=-5.58;
    box(plaster,x,4.8,z,4.37,9.75,9.66,2);
    for(let j=0;j<4;j++){
      const u=z+(j-1.5)*2.39;
      for(let k=0;k<3;k++){
        const y=1.48+3.12*k;
        box(navy,x-2.19,y,u,.16,2.44,1.8,3);
        box(k?pane:wood,x-2.29,y,u,.066,2.17,1.56,k?shine:1);
        box(ivory,x-2.34,y,u,.08,2.24,.085);
        box(gold,x-2.35,y+.46,u,.09,.11,1.6,3);
      }
    }
    for(const y of [3.03,6.15,9.37])box(steel,x,y,z,4.93,.22,10.18,3);
    for(let j=0;j<9;j++){
      const a=z-4.95+j*1.236;
      const p=(i,b)=>[x+2.31*cos(i*PI/12),9.72+2.17*sin(i*PI/12),b];
      for(let i=0;i<12;i++){
        iron(navy,p(i,a),p(i+1,a),.102);
        if(j<8)face(i<7?cap:"#8dbeca",[p(i,a),p(i+1,a),p(i+1,a+1.236),p(i,a+1.236)],i<7?6:7);
        if(!j||j===8)face(pane,[[x,9.72,a],p(i,a),p(i+1,a)],shine);
        if(!j&&i%2===0)iron(gold,p(i,a),p(i,a+9.89),.104);
      }
    }
    box(steel,x,10.52,-10.83,3.5,.28,1.22,3);
    for(const a of [-1,1]){
      box(gold,x+1.49*a,11.12,-10.83,.12,1.12,.12,3);
      box(steel,x+1.49*a,11.64,-10.83,.13,.15,1.19,3);
    }
  }
  // 東端轉運站的雙斜雨棚與裝車月台。
  function landing(){
    for(const u of pair){
      const a=17.72+u*3.49;
      for(const b of [-15.56,-17.62,-19.61]){
        box(navy,a,13.99,b,.31,4.67,.33,3);
        box(gold,a,12.12,b,.42,.21,.47,3);
        iron(steel,[a,14.1,b],[a-u*1.58,16.2,b],.148);
        iron(navy,[a,16.18,b],[17.72,17.98,b],.244);
      }
      beam(cap,[17.72,18.09,-17.44],[17.72+3.96*u,16.08,-17.44],5.23,.16,6);
      iron(gold,[17.72,18.12,-14.79],[17.72+3.97*u,16.09,-14.79],.189);
      for(let i=0;i<6;i++){
        const z=-14.88-i*1.018;
        iron(steel,[17.72,18.21,z],[17.72+3.96*u,16.19,z],.092);
      }
      for(let j=0;j<3;j++){
        const x=17.74+u*1.95;
        box(wood,x,11.99+j*.495,-16.33,1.2,.46,1.28,1);
        for(const d of pair)box(brown,x+d*.41,11.99+j*.495,-16.33,.095,.49,1.34,1);
      }
    }
    box(navy,17.72,16.23,-15.5,7.11,.31,.31,3);
    for(let j=0;j<4;j++){
      const x=15.35+j*1.58;
      box(bronze,x,15.89,-15.47,.113,.74,.121,3);
      tube(ivory,[x,15.14,-15.47],[x,15.65,-15.47],.2,.254,8,4);
      tube(steel,[x,15.66,-15.47],[x,15.83,-15.47],.337,.111,8,3);
    }
    pennant(17.72,18.1,-16.13);
  }
  mill();
  landing();
  depot();
  hoist();
};
