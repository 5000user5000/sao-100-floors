"use strict";
// 夜班借一趟來回試燈。以貨筏抵達第一盞燈時的位置量方向。這裡的水道與燈號只在築夢鎮使用。
(function(S){
  const {stop,pick}=S;
  const steps=["far","line","choose","mount","turn","sail","sign","done"];
  const titles={cap:"銅簷與一對短窗",reed:"雙葉與細長燈窗"};
  const dock=stop("棧橋靠街的一端",5.744,11.943,[6.139,1.502,10.817],.573);
  const quay=stop("繩盤旁的缺口",3.618,12.017,[2.735,1.909,14.282],.494);
  const post=stop("向河的第一根柱",3.841,13.221,[2.735,1.909,14.282],.421);
  const ruler=stop("檢料臺的刻度",7.033,11.687,[8.268,.841,12.437],.482);
  const mount=stop("兩道銅邊之間",5.453,12.685,[5.489,1.223,14.067],.43);
  const turn=stop("引路燈的銅環",6.429,13.214,[5.489,1.412,14.067],.484);
  const bow=stop("看船入彎的角落",3.833,13.29,[5.489,1.385,14.067],.481);
  const again=stop("阿澤身旁的引路燈",dock.x,dock.z,[5.489,1.416,14.067],.735);
  const row=(goal,heading,line,action,...choices)=>({goal,heading,line,action,choices});
  const task=(tool,goal,title,action,code,why,next)=>({...row(goal,title,"",action,pick(code,action,next,{need:why,effect:"tap"})),tool});
  function event(p){
    const held=p.publicWork;
    switch(p.step){
      case "start":return row(dock,"「繩樁上有幾盞燈？」",
        "「一盞。」你說。阿澤笑了。「筏上說有兩盞。昨晚我去看了一次，還真有一盞會游泳。」",
        "問阿澤",pick("watch",held?"陪他再走一趟":"替他走一趟夜班","far"));
      case "far":return task("find",quay,"哪盞一直守在原處？","借筏看","locate","upright","line");
      case "line":return row(post,"把第二盞留在轉角",
        "「把水裡那盞算進去，就會早一個彎。」望過繩盤，舊燈只有一道窄窗。從岸燈到檢料臺，還缺一處能認的記號。",
        "比一比",pick("nick","照著燈柱拓下第一個記號","choose",{effect:"paper"}));
      case "choose":return row(ruler,"兩道光，停一拍",
        (p.conflict?"街坊剛在河邊安好了另一款。":held?"橋頭已經有一盞了。":"")+
        "尺上有兩道挨得很近的刻痕。「水裡的也會跟著亮。開兩道窗，隔一下再亮。這回總認得出了吧。」",
        "選燈罩",...(held?[held.plan]:Object.keys(titles)).map(plan=>pick(plan,titles[plan],"mount",{plan,effect:"paper"})));
      case "mount":return row(mount,"缺口對缺口",
        (p.plan==="cap"?"銅片向外折，屋簷底下兩道窄窗。":"兩片長葉抱住燈罩，葉間留著兩道細縫。")+
        "木座已經就位，正好把銅環扣進去。",
        "安底座",pick("fasten","扣上燈罩，先別鎖緊","turn",{effect:"tap"}));
      case "turn":return task("aim",turn,"從筏上對準燈口","試燈","fix","tested","sail");
      case "sail":return task("sail",bow,"隨第一趟貨筏靠岸","跟筏走","land","unloaded","sign");
      case "sign":return row(dock,"他等到板子落了地",
        "阿澤等了兩拍才說。「明晚我就不站在這裡喊了。有人問路，我還是站這裡吧。」",
        "交班",pick("record","留燈，把圖樣夾回手帳","done",{effect:"paper"}));
      case "done":return {...row(again,"再看一次回航","","看回航"),tool:"sail"};
    }
  }
  const head=[5.489,1.416,14.067],angles=[-.822,0,.822];
  const lanes=["朝來路","正對河心","朝檢料臺"];
  const stations=["報時塔","岸燈","水裡的光"];
  const keyTimes=[.323,1.413,2.143,3.961,6.567,10.978,13.526,15.428];
  const seconds=t=>38-2.242+t;
  function correct(point,tick){
    if(!point?.every(Number.isFinite)||!Number.isInteger(tick)||tick<0||tick>=angles.length)return false;
    const x=point[0]-head[0],z=point[2]-head[2],distance=Math.hypot(x,z);
    return distance>.15&&(x*Math.sin(angles[tick])+z*Math.cos(angles[tick]))/distance>Math.cos(.267);
  }
  function test(boat,tried,tick){
    if(!Number.isInteger(tick)||tick<0||tick>2)throw Error("沒有這道刻痕");
    tried|=1<<tick;
    const lit=correct(boat,tick);
    return {lit,tried,ready:lit&&!!(tried&(tried-1))};
  }
  // 成對的遮光片經過燈口，先後兩次亮。平常也可以從河岸等到貨筏進彎。
  function glow(t){
    const a=((t%38)+38)%38;
    if(a>4.223&&a<33.777)return .23;
    const b=a>19?38-a:a;
    const flare=q=>Math.max(0,1-Math.abs(q)/.284);
    return .23+.77*Math.min(1,1.85*Math.max(flare(b-.679),flare(b-1.413),flare(b-2.993),flare(b-3.727)));
  }
  function lightState(data,id){
    const p=S.read(data,"beacon"),active=id==="beacon";
    if(!active&&!p.publicWork)return null;
    const step=active?p.step:"done",plan=active?p.plan:p.publicWork.plan;
    const n=steps.indexOf(step);
    return {active,step,plan,base:n>=3,glass:n>=4,locked:n>=5,installed:step==="done",
      angle:n>=5?angles[0]:angles[2],demo:null,light:null};
  }
  S.register({id:"beacon",title:"渡口的夜班",owner:"阿澤",client:3,site:"運材棧橋",intro:"去筏上看看，哪一盞燈會游泳？",
    steps,choose:"choose",plans:Object.keys(titles),titles,event,time:3,head,angles,stations,lanes,keyTimes,
    seconds,correct,test,glow,lightState});
})(typeof window==="undefined"?require("./street-work.js"):window.StreetWork);
