"use strict";
// 街坊委託之二。封口永遠不開，拿來試雨的是若棠額外給的一張空白紙。
(function(S){
  const {stop,pick}=S;
  const steps=["lane","eaves","paper","choose","fit","handles","send","done"];
  const titles={drawer:"桐木收信抽屜",hood:"青銅擋雨片與木匣"};
  const market=stop("若棠的玻璃攤",-15.561,4.503,[-15.762,1.158,2.312],.68);
  const junction=stop("西巷雙葉磚",-10.582,-5.672,[-7.122,.428,-5.998],.76);
  const gutter=stop("曬紙窗下的水線",-.946,-8.363,[2.102,1.889,-10.08],.803);
  const sill=stop("曬紙窗正中",.544,-9.966,[2.003,1.278,-10.005],.449);
  const low=stop("窗臺下的橫木",1.061,-10.776,[1.973,.839,-10.005],.415);
  const use=stop("兩個把手",.312,-9.479,[1.928,1.105,-10.005],.453);
  const result=stop("曬紙窗的收信匣",.551,-10.818,[1.872,1.187,-10.005],.433);
  const row=(goal,heading,line,action,...choices)=>({goal,heading,line,action,choices});
  function event(p){
    const held=p.publicWork,cover=p.plan==="hood";
    switch(p.step){
      case "start":return row(market,"信封角上起了皺",
        "「紙是他自己抄的。窗下等人來拿，沒等到人，倒等來兩場雨。」若棠說。「這張白紙借你試。信可別拆呀。」",
        "問若棠",pick("borrow",held?"借張紙，看看舊方法":"借張白紙去試雨","lane",{effect:"paper"}));
      case "lane":return row(junction,"沿著屋簷找一條窄巷",
        "若棠說信是在北邊沾濕的。腳邊兩片銅葉指向石階。轉進去，左側是盆栽，右側晾著紙。",
        "認路",pick("turn","順著銅葉去曬紙窗","eaves"));
      case "eaves":return row(gutter,"屋簷底下也會濕",
        "正上方沒有漏水。看兩頭的銅管，一股水往巷口斜，下一陣又往石階裡頭飄。哪兒能把紙留到晚一點？",
        "看簷口",pick("clip","用木夾夾好空白紙","paper",{effect:"tap"}));
      case "paper":return {...row(sill,"同一張白紙，試兩面風","把木夾挪到合適的位置，看看兩邊的雨。",
        "試紙",pick("bring","收下乾紙","choose",{need:"dry",effect:"paper"})),tool:"rain"};
      case "choose":return row(sill,"紙乾了，下一步呢？",
        (p.conflict?"你試紙時，街坊已經把匣子裝上去了。":held?"這格是街坊先前留下的。":"")+
        (held?"試著裝回同一式，公用的這一格留在原位。":"正中間放得下一格。向裡收，手不必淋雨。上面加一片銅簷，伸出來也能擋一下。"),
        held?"看舊樣":"選收信匣",...(held?[held.plan]:Object.keys(titles)).map(plan=>
          pick(plan,titles[plan],"fit",{plan,effect:"paper"})));
      case "fit":return row(low,cover?"收住簷角的水":"把槽留在窗檻裡",
        (cover?"青銅片向外垂一點。雨水沿著兩邊的摺線走，避開紙角。":"舊匣能往裡退一截。抽開時，木蓋仍留在窗檻內。")+
        "有人站著來拿，也有人坐著來拿。兩道把手連著同一格。","裝把手",
        pick("join",cover?"扣好擋雨片，接上兩道銅環":"推進內槽，接上兩道銅環","handles",{effect:"tap"}));
      case "handles":return {...row(use,"兩個把手都要試","換個高度拉拉看，白紙還乾嗎？",
        "試拉",pick("return","還給若棠","send",{need:"tested",effect:"tap"})),tool:"pull"};
      case "send":return row(result,"一角也沒濕",
        "若棠把白紙對著光翻了一面，笑了。她把那封信遞過來。窗裡的人手上還沾著紙漿，可以慢慢洗了。",
        "留信",pick("seal",held?"把空白紙取下，留下圖樣":"留下封好的信，把圖樣收好","done",
          {effect:"paper",msg:held?"試紙收好了。街坊的匣子仍是原來那一個。":"留有朱印的一角，剛好看得出有人來過。"}));
      case "done":return {...row(result,titles[p.plan],"匣子在這裡，信還封著。","看看怎麼用"),tool:"pull"};
    }
  }
  // 以雨棚兩端為邊界反推來雨的方向。只處理遊戲單位，與本機時鐘或真正的天氣無關。
  const slots=[-1.061,0,1.061],run=.868,edge=1.706,half=.259;
  const site=i=>slots[i];
  const wind=(index,dir)=>{
    if(!Number.isInteger(index)||index<0||index>=slots.length||Math.abs(dir)!==1||!Number.isFinite(dir))
      throw Error("試紙位置或風向有誤");
    const at=site(index)-dir*run;
    return {dir,wet:Math.abs(at)+half>edge,lead:Math.max(0,Math.abs(at)+half-edge)};
  };
  const sample=()=>({place:0,dir:1,wet:false,checked:0});
  function measure(state){
    const {dir,place}=state;
    const touch=wind(place,dir);
    return {...state,wet:touch.wet,checked:touch.wet?0:state.checked|(dir===1?1:2),dir:-dir};
  }
  const travel=plan=>plan==="drawer"?.287:.367;
  const windowState=(data,id)=>{
    const p=S.read(data,"letter"),active=id==="letter";
    if(!active&&!p.publicWork)return null;
    const step=active?p.step:"done",plan=active?p.plan:p.publicWork.plan;
    const stage=steps.indexOf(step);
    return {active,step,plan,sample:active&&step==="paper",cabinet:stage>=steps.indexOf("fit"),
      fitted:stage>=steps.indexOf("handles"),letter:step==="done",slide:0,slot:0,wet:0,gust:0};
  };
  S.register({id:"letter",title:"雨棚下的回信",owner:"若棠",client:2,site:"雲帆市集",intro:"替一封回信找個能等人的地方。借一張白紙，不必拆信。",
    steps,choose:"choose",plans:Object.keys(titles),titles,event,weather:"rain",time:2,
    siteOffset:site,wind,measure,sample,travel,windowState});
})(typeof window==="undefined"?require("./street-work.js"):window.StreetWork);
