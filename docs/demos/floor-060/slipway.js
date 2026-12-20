/* 背風坪河務試走。貨筏在橋下接送同一綑樣板，送到檢料臺量過再吊回去。
   這裡的秒數只供場景演出，不代替商路、載貨或世界計時。 */
(() => {
  "use strict";
  const blue="#28556b",deep="#214052",green="#278687",mint="#77bfad",light="#ffefc9";
  const pine="#74462e",wood="#b87345",oak="#d79e63",iron="#314653",gold="#eab859",rope="#eace97";
  const X=9.112,ship=16.341,landing=12.437,rail=3.492;
  const pin=[X-1.08,.492,landing];
  const tints=[oak,"#c48e5e","#dca56f","#bd8752","#d79b62"];
  function quay(g){
    const {box,tube,beam,ball,face,lantern}=g;
    // 住宅下方的木棧橋由窄轉寬，街面的銅線通到人行側。兩排樁頭對準欄杆。
    for(const x of [2.722,3.947,5.122,6.884,8.175,9.315]){
      box(pine,x,-.024,12.026,.144,.209,3.758,1);
      for(const z of [10.422,12.145,13.963]){
        tube(pine,[x,-1.28,z],[x,.058,z],.121,.106,9,1);
        tube(iron,[x,-.272,z],[x,-.166,z],.129,.129,9,3);
      }
    }
    for(let j=0;j<19;j++){
      const z=10.327+j*.2;
      box(tints[(j*3)%5],6.074,.087,z,6.838,.126,.191,1);
      for(const x of [2.846,5.347,7.797])box(iron,x,.151,z,.032,.004,.031,3);
    }
    // 斜坡連上人行門，保留可見的排水縫。
    for(let j=0;j<6;j++){
      const f=i=>[9.461+i*.13,.15*i/6+.004],a=f(j),b=f(j+1);
      face(j%2?oak:"#c08a57",[[6.154,a[1],a[0]],[7.846,a[1],a[0]],[7.846,b[1],b[0]],[6.154,b[1],b[0]]],1);
      for(const x of [6.236,7.764])beam(gold,[x,a[1],a[0]],[x,b[1],b[0]],.038,.016,3);
    }
    for(const x of [2.742,8.078]){
      const elbow=x>8?11.534:12.044;
      for(const z of [10.384,elbow,13.939]){
        box(blue,x,.516,z,.151,.79,.15,1);
        box(gold,x,.861,z,.171,.058,.172,3);
        tube(green,[x,.892,z],[x,.997,z],.14,.058,8,3);
      }
      for(const z of [10.384,elbow]){
        const end=z<elbow?elbow:13.939;
        for(const y of [.516,.803]){
          const point=j=>[x,y-.096*Math.sin(j*Math.PI/7),z+(end-z)*j/7];
          for(let j=0;j<7;j++)beam(y>.6?light:rope,point(j),point(j+1),.032,.032,1);
        }
      }
    }
    for(const x of [2.987,7.769]){
      box(deep,x,.198,13.826,.265,.083,.311,3);
      tube(green,[x,.225,13.826],[x,.436,13.826],.082,.106,10,3);
      tube(gold,[x,.408,13.826],[x,.489,13.826],.142,.144,10,3);
      for(let j=0;j<4;j++)tube(rope,[x,.246+j*.034,13.826],[x,.277+j*.034,13.826],.137,.134,10,1);
    }
    box(pine,6.074,.181,14.018,6.845,.077,.108,1);
    box(gold,6.657,.19,14.018,1.527,.082,.117,3);
    for(let j=0;j<8;j++){
      const c=j%2?mint:blue;
      box(c,6.317+j*.188,.153,11.945,.168,.006,.217,3);
      beam(gold,[6.31+j*.188,.158,11.848],[6.375+j*.188,.158,12.03],.02,.009,3);
    }
    // 岸邊小燈、繩盤與刻度。視線從棧橋前端越過低矮的繩欄。
    const px=2.735,pz=13.925;
    tube(blue,[px,.891,pz],[px,2.282,pz],.048,.031,9,3);
    beam(green,[px,2.245,pz],[px,2.245,pz+.419],.084);
    beam(blue,[px,1.945,pz],[px,2.248,pz+.292],.039);
    lantern(px,1.908,pz+.357,2.229);
    for(let r=.116;r<.32;r+=.046)for(let i=0;i<15;i++){
      const knot=k=>[3.12+r*Math.cos(k*.419),.181,13.213+r*Math.sin(k*.419)];
      beam(rope,knot(i),knot(i+1),.041,.047,1);
    }
    // 兩條 I 形吊軌由靠岸三角架懸挑，尾端設手輪與配重箱。
    for(const s of [-1,1]){
      const x=X+s*.942;
      for(const z of [10.642,13.373]){
        if(s<0&&z>13){
          // 西側視線穿過吊臂。三角挑架上緣留給滑車通過。
          beam(blue,[x,3.676,z],[X+.942,3.676,z],.113,.113,3);
          beam(wood,[X+.944,3.686,z],[X+.224,4.047,z],.092,.104,1);
          continue;
        }
        box(pine,x,1.783,z,.155,3.238,.151,1);
        for(const y of [.291,.527,2.597,3.161])box(blue,x,y,z,.189,.104,.195,3);
        for(const dir of [-1,1]){
          const amt=z<12&&dir<0?.45:.708;
          beam(wood,[x,2.621,z],[x,3.302,z+amt*dir],.127,.124,1);
          tube(gold,[x-.107,2.636,z],[x+.107,2.636,z],.03,.03,8,3);
        }
      }
      box(green,x,3.466,13.53,.091,.197,6.808,3);
      for(const y of [3.355,3.577])box(blue,x,y,13.53,.174,.044,6.872,3);
      for(const z of [10.18,11.37,13.373,16.888]){
        box(gold,x,3.459,z,.2,.283,.064,3);
        if(s<0)beam(blue,[x,3.636,z],[X+.942,3.636,z],.075,.107,3);
      }
      beam(blue,[x,3.576,12.362],[x,4.213,13.373],.076,.083,3);
      beam(blue,[x,4.213,13.373],[x,3.581,14.388],.076,.083,3);
      for(const z of [10.271,16.775])tube(rope,[x,4.197,13.373],[x,3.584,z],.018,.016,6,3);
      ball(gold,x,4.205,13.373,.083,.091,.082,3);
    }
    beam(green,[X-1.003,4.182,13.371],[X+1.003,4.182,13.371],.074,.099,3);
    lantern(X-.939,2.947,16.791,3.364);
    // 回光由岸上兩片銅罩映回船。只有現城或沙盤能看到，不發獎也不改世界。
    for(const d of [-1,1]){
      const bx=X-.931,v=14.263+d*.539;
      box(blue,bx,3.637,v,.171,.125,.167,3);
      tube(green,[bx,3.656,v],[bx,3.863,v],.061,.077,9,3);
      tube(gold,[bx,3.81,v],[bx,3.894,v],.178,.194,12,3);
      g.onSky(({signal})=>{
        const on=signal>=(d===1?2:1);
        tube(on?"#fff391":"#357280",[bx,3.887,v],[bx,4.133,v],.148,.139,12,on?4:3);
      });
      tube(blue,[bx,4.133,v],[bx,4.237,v],.221,.047,12,3);
    }
    // 低平台上固定量尺與滾輪，吊車的量料循環在中心停靠。
    for(const x of [X-.69,X+.69]){
      for(const z of [landing-.372,landing+.388])box(pine,x,.419,z,.11,.583,.112,1);
      box(wood,x,.658,landing+.017,.223,.158,1.051,1);
      box(blue,x,.754,landing+.017,.172,.073,1.069,3);
    }
    for(let j=-2;j<=2;j++){
      const z=landing+.172*j;
      tube(j%2?gold:iron,[X-.786,.826,z],[X+.786,.826,z],.059,.059,10,3);
    }
    box(blue,X-.803,.808,landing,.074,.18,1.023,3);
    for(let j=0;j<=20;j++)if(j!==10)box(light,X-.842,.843,landing-.46+j*.046,.008,j%5?.038:.089,.014,3);
    // 夜班在尺上認的那對短窗。銅記號夾住中線，兩道光由這裡量距。
    for(const s of [-1,1])box(gold,X-.844,.841,landing+s*.013,.01,.091,.014,3);
    // 量尺下的小圓盤對著等候區。針在自己的銅軸上走，承料後回彈再穩住。
    const [mx,my,mz]=pin;
    box(blue,mx+.066,my,mz,.113,.438,.442,3);
    tube(iron,[mx+.074,my,mz],[mx-.006,my,mz],.284,.268,28,3);
    tube(gold,[mx-.006,my,mz],[mx-.04,my,mz],.267,.267,28,3);
    tube(light,[mx-.04,my,mz],[mx-.047,my,mz],.236,.236,28,2);
    for(let i=-6;i<=6;i++){
      const theta=i*.19;
      const start=i%3===0?.145:.188;
      const at=r=>[mx-.053,my+r*Math.cos(theta),mz+r*Math.sin(theta)];
      beam(i===5||i===6?green:deep,at(start),at(.222),.012,i%3===0?.029:.012,3);
    }
    const timber=["#aa663f","#be7945","#855138"];
    for(const side of [-1,1]){
      let leg=landing+side*.478;
      box(iron,X-.639,.224,leg,.201,.146,.183,3);
      beam(timber[side+1],[X-.692,.32,leg],[X+.539,.579,landing-.391*side],.087,.09,1);
      tube(gold,[mx+.063,.736,leg],[mx+.136,.736,leg],.047,.047,10,3);
      beam(blue,[X-.719,.33,leg],[X-.795,.568,landing+.144*side],.061,.068,3);
    }
    // 上方簷邊的燈口向下，順著繩軌找到落點。
    box(green,X-.916,2.936,landing-.705,.148,.077,.304,3);
    beam(iron,[X-.92,2.987,landing-.656],[X-.92,3.371,landing-.371],.043,.044,3);
    lantern(X-.917,2.733,landing-.709,2.923);
    for(let j=0;j<6;j++)box(j%2?gold:deep,8.123,.16,12.891+.146*j,.171,.014,.14,3);
  }
  function rig(create){
    const parts={};
    function mesh(name,fn){const g=create();fn(g);parts[name]=g}
    mesh("sling",({box,tube,beam})=>{
      box(blue,0,.317,0,1.364,.065,.101,3);
      for(const s of [-1,1]){
        beam(rope,[s*.622,.327,0],[s*.104,.666,0],.027,.03);
        for(const d of [-1,1])beam(green,[s*.586,.319,0],[s*.586,.025,d*.323],.044,.053,3);
        box(gold,s*.596,.318,0,.125,.074,.122,3);
      }
      tube(iron,[0,.633,-.056],[0,.633,.056],.103,.103,12,3);
      tube(gold,[0,.633,-.061],[0,.633,.061],.062,.062,12,3);
    });
    mesh("load",({box})=>{
      for(let i=0;i<3;i++)for(let k=-1;k<=1;k++)box(tints[i+1],.006*(i+k),.042+.085*i,k*.189,1.531-.019*i,.082,.18,1);
      for(const s of [-1,1]){
        box(green,s*.598,.255,0,.071,.022,.576,3);
        for(const d of [-1,1])box(green,s*.598,.13,d*.281,.071,.261,.018,3);
      }
      // 木筏和檢料臺的前後方向相反，兩端都露出同一張青邊封樣籤。
      for(const d of [-1,1]){
        box(green,d*.784,.128,0,.021,.232,.463,3);
        box(light,d*.798,.131,0,.011,.145,.349,1);
        box("#ad482f",d*.808,.131,0,.016,.113,.123,1);
        for(const k of [-1,1])box(gold,d*.79,.128,k*.231,.028,.239,.016,3);
      }
      box(light,0,.13,.287,.272,.149,.009,1);
      box("#ae513b",0,.13,.294,.085,.087,.008,1);
    });
    mesh("indicator",({box,tube})=>{
      box("#b63725",-.063,.068,0,.012,.241,.031,3);
      box(blue,-.064,-.071,0,.021,.064,.057,3);
      tube(gold,[-.087,0,0],[-.044,0,0],.038,.041,12,3);
    });
    mesh("trolley",({box,tube})=>{
      box(deep,0,-.201,0,2.068,.134,.416,3);
      for(const s of [-1,1]){
        for(const d of [-1,1])tube(gold,[s*1.032,-.033,d*.137],[s*1.115,-.033,d*.137],.106,.106,12,3);
        box(green,s*1.072,-.114,0,.084,.219,.439,3);
      }
      tube(pine,[-.273,-.306,0],[.273,-.306,0],.096,.096,12,1);
      for(const s of [-1,1])tube(rope,[s*.039,-.306,0],[s*.208,-.306,0],.114,.114,12,1);
    });
    mesh("line",({tube})=>{
      for(const s of [-1,1])tube(rope,[s*.079,0,0],[s*.079,1,0],.013,.013,6,1);
    });
    // 棧橋上的原創小水鳥，收翅停棲，啟飛後兩翼分開繞肩轉動。
    mesh("bird",({tube,ball,beam,face})=>{
      const wing="#2b6b76",neck="#399b98",chest="#e79756",belly="#ffd693";
      ball(wing,.012,.152,0,.177,.119,.101);
      ball(chest,-.079,.146,0,.122,.109,.103);
      ball(belly,-.039,.091,0,.113,.061,.087);
      ball(neck,-.131,.267,0,.115,.111,.102);
      for(const d of [-1,1]){
        ball("#fee7cb",-.111,.245,d*.072,.087,.043,.038);
        ball("#222838",-.184,.282,d*.079,.027,.029,.022,3);
        ball(light,-.196,.296,d*.094,.008,.009,.008);
        tube(pine,[.024,.084,d*.046],[.019,.015,d*.046],.012,.008,6,1);
        for(const k of [-1,1])beam(oak,[.021,.012,d*.046],[-.043,.012,d*.046+k*.017],.012,.013,1);
        beam(blue,[.121,.146,0],[.28,.148,d*.047],.054,.021,3);
        const state=d<0?30:31;
        const wingPoint=(a,b,c)=>[a,b,d*c];
        for(let j=0;j<4;j++){
          const start=-.091+j*.046;
          const reach=.389-.038*j;
          const end=.047+.058*j;
          const shade=[green,neck,blue,deep][j];
          face(shade,[wingPoint(start,.194,.049),wingPoint(start+.091,.188,.046),wingPoint(end+.056,.152,reach-.024),wingPoint(end,.163,reach)],state);
          face(j%2?light:mint,[wingPoint(end-.026,.185,reach-.075),wingPoint(end+.029,.171,reach-.093),wingPoint(end+.054,.157,reach-.024),wingPoint(end,.168,reach)],state);
        }
      }
      tube("#3f4646",[-.206,.259,0],[-.372,.242,0],.042,.003,8,3);
      tube("#ea9d41",[-.221,.24,0],[-.366,.242,0],.021,.002,7);
    });
    return parts;
  }
  function progress(t,a,b){const q=Math.min(1,Math.max(0,(t-a)/(b-a)));return q*q*(3-2*q)}
  function cycle(seconds){
    const t=(seconds+2.242)%38,half=t<19?t:38-t;
    const approach=progress(half,0,3.1),travel=progress(half,6.65,11.02);
    const sway=Math.sin(seconds*2.11)*.025*(1-approach);
    const sx=X-2.378*(1-approach)-13.411*progress(Math.abs(t-19),16.78,19);
    // 同一處入彎，貨筏轉正後停在吊臂底下。樣板跟著筏上墊木，以船底為搖擺軸。
    const sz=ship-.451*(1-approach),roll=.021*Math.sin(seconds*1.77)*(1-approach);
    const z=ship+(landing-ship)*travel;
    const high=1.991,bed=.885,aboard=-.353+sway+1.318*Math.cos(roll);
    const y=aboard+(high-aboard)*progress(half,4.32,6.62)-(high-bed)*progress(half,11.041,13.313);
    const hook=y+.846*(1-progress(half,1.76,4.207))+.857*progress(half,13.534,15.211);
    const stage=half<3.12?"沿河":half<4.32?"扣料":half<6.65?"吊料":half<11.02?"移送":half<13.53?"落臺":"檢料";
    const resting=y<=bed+.00001&&Math.abs(z-landing)<.001;
    // 滾輪帶動指針。落底之後才過秤，回程離臺前指針先卸力。
    const elapsed=Math.max(0,half-13.313);
    const press=resting?progress(elapsed,0,.218)*(1+.113*Math.exp(-elapsed*2.246)*Math.sin(elapsed*13.47)):0;
    const meter={pos:pin,angle:-1.08+press*2.051,resting};
    return {stage,meter,boat:[sx,-.353+sway,sz],roll,car:[X,rail,z],hook:[X,hook,z],
      load:[half<4.32?sx:X,y,half<4.32?sz+1.318*Math.sin(roll):z],rope:[X,hook+.641,z],height:rail-.305-hook-.641};
  }
  function riverBird(t,signal){
    const q=(t+12.847)%16.7,k=Math.min(1,q/6.744);
    const travel=Math.sin(k*Math.PI),a=2*Math.PI*k;
    const x=7.769-3.859*travel+.867*Math.sin(2*a),z=13.826+1.363*travel+1.912*travel*Math.sin(a);
    const flutter=Math.min(1,travel*7.47);
    const y=.491+travel*(1.327+.346*Math.cos(a))+.061*Math.sin(15.71*t)*flutter;
    const bearing=Math.atan2(1.363*Math.cos(k*Math.PI)+1.912*(Math.sin(a)*Math.cos(k*Math.PI)+2.*travel*Math.cos(a)),3.859*Math.cos(k*Math.PI)-3.468*Math.cos(2*a));
    return {pos:[x,y,z],sweep:1.468*(1-flutter),yaw:(signal===2?-1.078:.214)*(1-flutter)+bearing*flutter,flap:flutter*(.21+.985*Math.sin(15.71*t)),nod:.066*Math.sin(t*4.3)*(1-flutter)};
  }
  window.Slipway={quay,rig,cycle,riverBird};
})();
