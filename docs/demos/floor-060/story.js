"use strict";
const traces = ["最上層還黏著新杉木屑。這是今年才搭的工坊。","第二道磨得發亮。門邊的刻痕一年比一年高。","底下的青石沾著苔，一截石階朝西北伸出去。"];
// P032。讀本、圖冊的過往和日後字幕共用原句。動作獨立，不併入台詞或預設秒數。
const firstMeeting=Object.freeze([
  {speaker:"玩家",text:"那是妳家的窗戶嗎？"},
  {speaker:"小琉璃",text:"嗯，很漂亮吧？"},
  {speaker:"玩家",text:"妳要搬家了嗎？"},
  {action:"她低頭看了一眼懷裡的薄荷，輕輕笑了。"},
  {speaker:"小琉璃",text:"我還沒想好要住哪裡呢。"},
  {speaker:"小琉璃",text:"可是，我家已經先出發了。"}
].map(line=>Object.freeze(line)));
const firstMeetingText=firstMeeting.map((line,i)=>{
  if(line.action)return '<span class="gesture">'+line.action+'</span>';
  const repeat=firstMeeting[i-1]?.speaker===line.speaker;
  return '<span class="utterance" data-speaker="'+line.speaker+'"><b'+(repeat?' class="continued"':'')+'>'+line.speaker+'</b><span>「'+line.text+'」</span></span>';
}).join("");
function opening(){return {at:"plaza",marks:0,light:0}}
function chapter(s){
  const go = at=>()=>{s.at=at};
  const view=(scene,place,title,text,quote,choices,step)=>({scene,place,title,text,quote,choices,step:step||1});
  const fixed=s.shop==="fixed",local=s.keeper==="local",side=["西","東"];
  const yard=(...a)=>view("yard","雲帆材料場",...a,2);
  const house=(...a)=>view("house","背風坪",...a,3);
  const tower=(...a)=>view("tower","北塔棧道",...a,4);
  const home=(...a)=>view("final","背風坪新街",...a,5);
  const journey=(fixed?"木匠留在鎮上教徒弟，車隊得等備件送來。":"木匠跟車搶修，學徒只好等車回鎮。");
  const crew=local?"街坊輪值，散客也能借工具。":"公會先排訂單，散客還得等。";
  const bridge=()=>{
    Object.assign(s,{at:"supply",bridge:0,shadow:0,cargo:1,relay:local,fast:!local,boss:false,cut:false,delivery:"ready"});
  };
  const later=()=>{s.shadow=1-s.shadow};
  const fail=()=>{s.at="retry";return "鳥后翻身捲起側風，大家退回塔下。修好的路還在。"};
  switch(s.at){
  case "plaza":return view("plaza","轉移廣場","往北走的圓窗","剛踏出轉移門，你就看見一扇藍色圓窗沿著大街往北走。屋子已經拆光了。小琉璃抱著薄荷，目送那扇藍色圓窗逐漸遠去。",firstMeetingText,[
    ["陪小琉璃去西北舊街",go("street")],["追上搬窗的車伕",()=> "「北塔急著搭前哨呢。等那邊忙完，我把窗給妳送回來。」"]]);
  case "street":return view("street","西北舊街","空地上有三道門檻","公會每向北推進一段，就拆幾間借給街坊的房子。等第 061 層一開，整條臨時街都要撤走。","「圖上明明只有一間工坊。你看地上。」",
    s.marks===7?[["翻開圖冊，疊合三張圖",go("atlas")]]:["杉木門檻","磨亮的舊門檻","青石門檻"].flatMap((name,i)=>s.marks&(1<<i)?[]:[["查看"+name,()=>{s.marks|=1<<i;return traces[i]}]]));
  case "atlas":return view("street","舊街圖冊","三張圖，同一塊地","三次搭屋、三次搬家。你把門檻對齊，最早那張圖上多了一條西北向的石階。盡頭畫了鎮民共有地的界樁。","「分頭找。誰先到，就朝對方閃兩下燈。」",[
    ["沿東邊車轍找路",()=> "只找到運木料的車隊。青石上的苔痕往另一頭延伸。"],["循西北石階上坡",go("hill")]]);
  case "hill":return view("hill","背風坪","風在這裡停了","石階盡頭，一根刻著鎮徽的界樁半埋在草裡。對面坡頂，薄荷葉從小琉璃懷裡探出頭。",s.light?"亮了一下。還差一下。":"「誰先找到，就閃兩下。」",[
    ["舉燈閃光　"+s.light+" / 2",()=>{if(++s.light===2)s.at="reply";return s.light===1?"第一下。燈罩發出輕輕一響。":"兩點金光從對面亮起。"}]]);
  case "reply":return view("hill","背風坪","她也回了兩下","小琉璃趕上來，在圖紙空白處描下第一扇窗。你用手指按住紙角，讓她把那一圈畫完。","「如果有一間房子，能留到我們都走了以後，你想蓋在哪裡？」",[["在這裡。去東倉找木料",go("yard")]]);
  case "yard":return yard("最後一車木料","來自第 022 層的針葉木，配上第 048 至 055 層商路送來的五金。雲帆車伕把韁繩遞給你。","「最後一車，換日後路上有個地方修車。成嗎？」",[
    ["答應修車，卸下木料",go("frame")],
    ["翻看第 049 層公開帳冊的見聞",()=>{s.ledger=true;return "無燈搬運者親自議價。修車工錢折成一副備用車軸。"}],
    ["回想第 055 層商路的熟客",()=>{s.route=true;return "車伕認出你，在車邊留了一壺熱茶。"}]]);
  case "frame":return yard("先替誰留一扇門","你們在背風坪搭起兩副屋架。一副給小琉璃，一副用來收公用的木料。"+(s.ledger?"備用車軸入了庫。":"")+(s.route?"熱茶還冒著煙。":""),"「不管以後誰來借工具，都別叫她半夜起來開門。」",[
    ["安上兩扇各自上鎖的門",go("plan")],["讓借料的人穿過客廳",()=> "小琉璃收起私宅圖。把庫門移到街邊，夜班也能取料。"]]);
  case "plan":return yard("只夠一座工坊","還剩最後一束木料。木匠想留在鎮上教徒弟，車伕卻記得那些一整夜等不到人來的車。","「墨斗在你手上。第一條線，要彈在哪裡？」",
    [["固定工坊・留鎮教徒，預製橋板",()=>{s.shop="fixed";s.at="key"}],["移動工坊・隨車搶修，就地裁料",()=>{s.shop="mobile";s.at="key"}]]);
  case "key":return house("誰有第二把鑰匙",journey+"第 057 層的疑雲傳來，鏡湖商人先問庫房誰管。小琉璃只收起自己的家門鑰匙。","「這一把，開的是街邊那扇門。」",[
    ["找街坊輪值・多一條接力線",()=>{s.keeper="local";s.at="rota"}],
    ["交給公會・第一車提早出發",()=>{s.keeper="guild";s.at="north"}]]);
  case "rota":return house("日班有人了","木匠願意開早班，夜裡還少一個人。你在門邊留了盞燈。","「我娘睡得早。等她睡熟，我就過來。」",[
    ["請賣茶的鄰居接夜班",go("north")]]);
  case "north":return tower("北塔起風",crew+"風從第 059 層上方的鋼肋穿過。棧道斷成三截，銜梁鳥后正叼著木料築巢。",
    local?"「我跟夜班的街坊守在小徑。哪一趟缺人，喊一聲就好。」":"「早班車趕得上頭一趟。要是自己出車，這班就先走了。」",
    [[fixed?"帶上預製板，出發":"推篷車到橋邊",bridge]]);
  case "supply":case "repair":return crossing(s,tower);
  case "climb":case "retry":return tower(s.at==="retry"?"再聽一次風聲":"最後一階","三段棧道都通了。鳥后守在塔頂，她每次都從翼影一側撲下，第二次會換邊。","「你牽住牠的目光，我護著過橋的人。」",[[s.at==="retry"?"重新登塔":"登塔迎戰",()=>{s.at="boss";s.boss=true;s.beat=0;s.shadow=1}]]);
  case "boss":return tower("銜梁鳥后　"+(s.beat+1)+" / 3",s.beat===2?"兩次撲空，鳥后收翼喘息。趁現在合力逼退牠！":"翼影在【"+side[s.shadow]+"】。人群還在過橋，先避到沒有翼影的一邊。",s.beat===2?"「最後一個人過橋了。一起！」":"「我在你身後。看地上！」",[
    ...side.map((d,i)=>["躲到"+d+"側",()=>{if(i===s.shadow||s.beat===2)return fail();s.beat++;later();return "風從另一側刮過。"}]),
    ["合力反擊",()=>{if(s.beat!==2)return fail();s.boss=false;s.at="won";s.light=0;return "鳥后敗退，塔頂的鐘響了。"}]]);
  case "won":return home("鐘聲越過屋脊","第 060 層守層戰勝利。第 061 層的入口開通，渡船與退路由當地決定。回到鎮上，臨時街已經拆空了。","「走，陪我去看看留下來的那一間。」",[["帶一包備件交給車伕，回鎮",go("window")]]);
  case "window":return home("留給後來的人",(fixed?"巷裡傳來學徒鋸木的聲音。":"學徒坐在門廊下等篷車回來。")+crew+"背風坪立起第二戶屋架。車伕送回了那扇窗。","「圖冊放在舊址。最後一頁，就留給下一戶吧。」",[["把藍色圓窗安回家",()=>{s.installed=true;s.at="signal";delete s.showTicket}],
    [s.showTicket?"把舊貨籤夾進圖冊":"翻看窗框上的舊貨籤",()=>{s.showTicket=!s.showTicket;return s.showTicket?"車伕把棉繩鬆開了一點。":"小琉璃把龜裂的火漆也一塊收好。"}]]);
  case "signal":return home("到街對面去","玻璃照著你的影子。這一次，燈在你手上，窗裡住著那個和你分頭找路的人。","「還記得嗎？」",[["朝藍窗閃光　"+s.light+" / 2",()=>{if(++s.light===2)s.at="end";return s.light===1?"一下。":"等了一會兒，窗裡也回了兩下。"}]]);
  case "end":return home("根留在這裡","小琉璃把薄荷放回窗台。車伕問她這趟要帶什麼上去。她掐下一枝，插進他腰間的小水壺。","「一枝就夠了。根留在這裡。」",[["翻看放樣的那一頁",()=>journey+crew]]);
  }
}

// 以實際出車狀態判斷支援。舊書籤可能仍把 fast 留在第二段。
function crossingInfo(s){
  const local=s.keeper==="local",fixed=s.shop==="fixed";
  const atStart=s.at==="north";
  const supply=s.at==="supply",repair=s.at==="repair";
  const shadow=atStart?0:s.shadow;
  const lost=supply&&s.cargo===0;
  const fast=!local&&(atStart||(supply&&s.fast===true&&s.bridge===0&&s.cargo===1&&shadow===0&&(!s.delivery||s.delivery==="ready")));
  const relay=local&&(atStart||s.relay===true);
  const names=["西臺","東臺"];
  const item=fixed?"預製板":s.cut?"裁好的橋板":"整木";
  const arrived=s.delivery==="relay"?"街坊小徑":s.delivery==="fast"?"公會早班車":names[shadow];
  return {fixed,local,fast,relay,shadow,lost,supply,repair,item,arrived,
    danger:names[shadow],safe:names[1-shadow],names,
    support:local?(s.bridge===3||repair&&s.bridge===2?"已收隊":relay?"接力一次":"接力已用"):(fast?"早班待發":"早班已過")};
}
function crossing(s,tower){
  const {fixed,local,fast,relay,shadow,lost,repair,item,arrived,danger,safe,names}=crossingInfo(s);
  const send=via=>()=>{
    s.fast=false;
    s.cargo=0;
    s.shadow=1-shadow;
    if(via===shadow){
      s.delivery="lost";
      return "車伕攥著半截空繩回來了。";
    }
    s.at="repair";
    if(via==="relay"){
      s.relay=false;s.delivery="relay";
      return "賣茶的鄰居接過最後一棒，連圍裙都沒來得及解。";
    }
    if(via==="fast"){
      s.delivery="fast";
      return "晨鐘還沒敲完，公會的車已經卸了貨。";
    }
    s.delivery="cart";
    return names[via]+"收到了！對岸舉起一面小旗。";
  };
  if(repair){
    const needsCut=!fixed&&!s.cut;
    const receipt=arrived+(s.delivery==="relay"?"接力送到。":s.delivery==="fast"?"搶先抵達。":"已卸貨。");
    return tower("第 "+(s.bridge+1)+" 段，接回來",receipt+
      (fixed?"學徒在鎮裡預製的橋板，正合這道缺口。":needsCut?"篷車停在缺口旁。木匠等你指認要裁的那一頭。":"裁好的橋板已送到缺口，短料收在車底。"),
      needsCut?"「就照你手指的地方。我在這兒，不必再跑一趟。」":"「繩子拉穩了。等你放下最後一塊板。」",
      needsCut?[["在篷車邊就地裁料",()=>{s.cut=true;return "一聲脆響，墨線消失在木屑裡。"}]]:
        [[fixed?"鋪上預製板":"接上裁好的橋板",()=>{
          s.cut=false;s.bridge++;s.cargo=1;s.at=s.bridge===3?"climb":"supply";s.delivery="next";
          return "第 "+s.bridge+" 段接通。"+(s.bridge===3?"大家踩著新板過來了。":"下一車在橋頭等你。");
        }]]);
  }
  if(lost)return tower("空車回來了","剛才，鳥后在"+safe+"叼走了"+item+"。牠已轉向"+danger+"，補料後可再走"+safe+"。",
    relay?"「走吧，我陪你扛。還能請街坊幫一趟。」":"「車留在這兒。你抬那頭，我抬這頭。」",
    [["徒步補運一捆",()=>{s.cargo=1;s.delivery="refill";return "兩個人抬回了"+item+"，棧道進度保留。"}]]);
  const line=relay?(s.bridge===2?"最後一趟了，街坊還能從小徑接力。":"街坊能從小徑接力一次，留到下一段也行。"):fast?"公會早班只等這一趟。自己送，車就先走了。":
    local?"街坊的那一棒已用過。":"公會早班已過。";
  const choices=names.map((name,i)=>["送往"+name+(shadow===i?"　翼影下":"　可通行"),send(i)]);
  if(relay)choices.push(["街坊人力接力・走小徑",send("relay")]);
  if(fast)choices.push(["公會早班車・趁風未起",send("fast")]);
  return tower("棧道　"+s.bridge+" / 3","翼影罩住【"+danger+"】。"+(s.delivery==="refill"?"剛補回的":"這趟的")+item+"可送"+safe+"。",
    "「"+line+"」",choices);
}
function validStory(s){
  if(!s||!chapter(s)||!Number.isInteger(s.marks)||s.marks<0||s.marks>7||!Number.isInteger(s.light))return false;
  if(s.showTicket!==undefined&&(s.at!=="window"||typeof s.showTicket!=="boolean"))return false;
  if(s.at==="plaza"&&s.marks!==0)return false;
  if(!["plaza","street"].includes(s.at)&&s.marks!==7)return false;
  const stage=chapter(s).step;
  if(stage===5&&(s.bridge!==3||s.beat!==2||s.boss!==false||s.shadow!==1||s.cargo!==1))return false;
  if(stage>=3&&!["fixed","mobile"].includes(s.shop))return false;
  if((stage>=4||s.at==="rota")&&!["local","guild"].includes(s.keeper))return false;
  if(["signal","end"].includes(s.at)&&s.installed!==true)return false;
  if(["hill","signal"].includes(s.at))return s.light===0||s.light===1;
  if(s.light!==(["plaza","street","atlas","won","window"].includes(s.at)?0:2))return false;
  if(["supply","repair","boss","retry","climb"].includes(s.at)){
    if(![0,1].includes(s.shadow)||![0,1,2,3].includes(s.bridge)||![0,1].includes(s.cargo))return false;
    if((s.bridge===3)!==["climb","boss","retry"].includes(s.at))return false;
    if(s.bridge===3&&s.cargo!==1)return false;
    if(s.at==="repair"&&s.cargo!==0)return false;
    if(["boss","retry"].includes(s.at)&&(![0,1,2].includes(s.beat)||s.shadow!==1-s.beat%2||s.boss!==true))return false;
  }
  return true;
}
