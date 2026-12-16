"use strict";
// 全鎮只一份名單。繪製預算和私人交談不進名單，跨視角不會再申請入鎮。
(() => {
  const LIMIT=100, NEAR=12, MID=28, KEEP=5;
  const roles=["居民","訪客","路人"];
  const names=["小琉璃","若棠","阿澤","青岑","岳叔","梨花","燕南","小浦","鹿禾","林間","小秀","嘉音","洛川","圓石","羽青","山雨"];
  const areas=["藍窗私宅","市集","棧橋","工坊街","街口","北巷","候車廊","室內","高架","地下","東倉","南岸"];
  const verbs=["休息","散步","整理樣板","收拾燈具","看潮","等車","交接"];
  const number=(n,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
  const validId=id=>number(id,1e8)&&id>0;
  const row=(id,kind=0)=>({id,kind,area:null,event:0});
  const title=r=>names[r.id-1]||((r.id<=100?"街坊":"旅人")+" "+String(r.id).padStart(3,"0"));
  const has=(t,id)=>t.here.find(r=>r.id===id);
  const find=(t,id)=>has(t,id)||t.wait.find(r=>r.id===id);
  function create(homes=16){
    const t={v:1,rev:0,homes:0,here:[],wait:[],next:101};
    settle(t,homes);return t;
  }
  function fill(t){
    const free=LIMIT-t.here.length;
    if(free>0&&t.wait.length)t.here.push(...t.wait.splice(0,free));
  }
  function settle(t,homes){
    if(!number(homes)||homes<KEEP)throw RangeError("入住量");
    if(homes===t.homes)return;
    const count=Math.min(homes,LIMIT);
    if(homes<t.homes){
      // 房屋縮編只撤回新增的入住需求。自有編號的訪客不受影響。
      for(const key of ["here","wait"])t[key]=t[key].filter(r=>r.id>LIMIT||r.id<=count);
    }
    for(let i=t.homes+1;i<=count;i++)t.wait.push(row(i));
    fill(t);t.homes=homes;t.rev++;
  }
  function panel(t){
    const counts=[0,0,0];
    for(const r of t.here)counts[r.kind]++;
    return {total:t.here.length,counts,waiting:t.wait.length,excess:Math.max(0,t.homes-LIMIT)};
  }
  function valid(t){
    if(!t||t.v!==1||!number(t.rev)||!number(t.homes)||t.homes<KEEP||
      !validId(t.next)||t.next<=LIMIT||!Array.isArray(t.here)||t.here.length>LIMIT||
      !Array.isArray(t.wait)||t.wait.length>LIMIT||t.wait.length&&t.here.length!==LIMIT)return false;
    const seen=new Set();
    for(const r of t.here.concat(t.wait)){
      if(!r||!validId(r.id)||r.id>=t.next||seen.has(r.id)||!number(r.kind,2)||
         (r.area!==null&&!number(r.area,areas.length-1))||!number(r.event)||
         r.id<=LIMIT&&r.id>t.homes||r.id<=KEEP&&(r.kind!==0||!has(t,r.id))||
         r.id===1&&r.area!==null||r.area===0)return false;
      seen.add(r.id);
    }
    for(let i=1;i<=Math.min(LIMIT,t.homes);i++)if(!seen.has(i))return false;
    return true;
  }
  // 同一批按抵達順序處理，先檢查版本。可重送相同 ID，不能重生或插隊。
  function dispatch(t,expected,events){
    if(expected!==t.rev)return {ok:false,reason:"名單已有更新，請讀回後重試。"};
    if(!Array.isArray(events)||!events.length||!valid(t))return {ok:false,reason:"名單不符"};
    const q=structuredClone(t),results=[];
    for(const e of events){
      if(!e||e.type==="player"){if(e)results.push("真人另計");else return {ok:false};continue}
      let actor=find(q,e.id);
      if(e.type==="arrive"){
        if(actor){results.push(has(q,e.id)?"已入鎮":"仍候位");continue}
        if(e.id!==undefined&&e.id!==q.next||![1,2].includes(e.kind))return {ok:false,reason:"過期或未知的來客"};
        if(q.here.length+q.wait.length>=LIMIT+Math.min(LIMIT,q.homes)){results.push("稍後再來");continue}
        const r=row(q.next++,e.kind);q.wait.push(r);fill(q);
        results.push(has(q,r.id)?"入鎮":"候位");
      }else if(e.type==="leave"){
        if(!actor||actor.id<=LIMIT)return {ok:false,reason:"既有街坊保留名額"};
        for(const key of ["here","wait"])q[key]=q[key].filter(r=>r.id!==actor.id);
        fill(q);results.push("離鎮");
      }else if(e.type==="move"||e.type==="change"||e.type==="event"){
        if(!actor||!has(q,e.id)||actor.id===1)return {ok:false};
        if(e.type==="move")actor.area=e.area;
        if(e.type==="change")actor.kind=e.kind;
        if(e.type==="event")actor.event++;
        results.push("更新");
      }else return {ok:false,reason:"未知事件"};
    }
    if(!valid(q))return {ok:false,reason:"調整後名單不符"};
    if(results.some(n=>["入鎮","候位","離鎮","更新"].includes(n)))Object.assign(t,q,{rev:t.rev+1});
    return {ok:true,results,rev:t.rev};
  }
  function forWorld(w){
    const demand=window.City?.demand(w.city)??16;
    const t=w.townfolk??=create(demand);
    settle(t,demand);return t;
  }
  // 共用時段由城鎮提供。純預覽的日夜和攝影機位置都不改當下的作息。
  function where(r,period){
    if(r.id===1)return {area:0,verb:0};
    const night=period===3,anchor=r.id<=KEEP;
    const area=r.area??(anchor?[0,1,2,3,4][r.id-1]:
      night&&r.kind===0?7:1+(r.id*7+[1,0,5,9][period]+r.event)%11);
    const verb=area===7?0:area===2?4:area===6?5:area===1?2:period===2?3:area===3?6:1;
    return {area,verb};
  }
  function lod(t,items,talking=0,priority=[]){
    const present=new Set(t.here.map(r=>r.id)),used=new Set(),live=[];
    const tasks=new Set(priority);
    for(const a of items){
      if(!a.visible||!present.has(a.id)||used.has(a.id)||!Number.isFinite(a.distance)||a.distance<0)continue;
      used.add(a.id);live.push(a);
    }
    const rank=a=>a.id===talking?0:tasks.has(a.id)?1:2;
    live.sort((a,b)=>rank(a)-rank(b)||a.distance-b.distance||a.id-b.id);
    const near=[],mid=[];
    for(const a of live){
      if(near.length<NEAR&&(a.distance<=8||rank(a)<2))near.push(a);
      else if(mid.length<MID&&a.distance<=42)mid.push(a);
    }
    const active=new Set(near.concat(mid).map(a=>a.id));
    return {near,mid,asleep:t.here.filter(r=>!active.has(r.id)).map(r=>r.id)};
  }
  function validSave(w,players){
    // 撤街前的舊城也可能客滿。只讀既有名單，不提前開放城市操作或私人交談。
    if(w.townfolk!==undefined&&(!valid(w.townfolk)||!w.history&&w.townfolk.homes!==16))return false;
    for(const p of Object.values(players)){
      const notes=p.neighbors;
      if(notes===undefined)continue;
      if(!w.history||!notes||typeof notes!=="object"||Array.isArray(notes))return false;
      if(Object.entries(notes).some(([id,n])=>!validId(+id)||String(+id)!==id||+id<=1||!number(n,2)))return false;
    }
    return true;
  }
  // 地點提示為本層既有結果，無新任務、職業或發獎。
  function dialogue(r,n,history){
    const routes=[
      ["你瞧，兩面藍一樣嗎？","在棚下看，左邊的玻璃像河水。轉到日頭下，右邊才像那扇窗。","記得你上回站的地方嗎？光一轉，樣板又變了一個顏色。"],
      ["聽見那一聲輕響了嗎？","筏子碰到木樁，才輪到吊架接手。你從岸上看，會看清整趟。","又來等下一筏？看那隻鳥，回光兩下牠就會抬頭。"],
      ["你想找那間工坊？",history?(history.shop==="fixed"?"還在鎮上。沿著藍窗這排，過了旅人的家就到。":"跟車隊走了。這一排還留著能借用的工作桌。"):"先沿著屋簷走，看到木輪就到了。","上回你問過路。回去時看路上的銅線，雙波紋那條通河岸。"],
      ["別急著推門。先看門旁那盆綠。","薄荷旁是小琉璃的家。借材料要走隔壁那扇門。",history?(history.keeper==="local"?"今天輪到街坊照看庫門。":"庫門的鑰匙在公會那邊。"):"你沿著石階往北走，可以回到街坊的巷子。"]
    ];
    if(r.id<=5)return routes[r.id-2][n];
    const clues=[
      ["你也來看河？","我喜歡挑舊窗旁邊坐。兩下燈光，比喊話傳得遠。","上回說的燈，從河岸也看得見。"],
      ["今天的風從哪裡來？","抬起頭，看看高架橋下那排旗子。","又碰面了。你聽，藍窗下的風小多了。"],
      ["要問路嗎？","看腳邊就好。波紋通往河岸，銅線帶人回街上。","記得那條路嗎？過了自家門前，再往南走。"],
      ["廣場那邊聽得見水聲。","水池後頭是報時塔，轉過去才看得到鐘面。","每次聽見鐘聲，我都會先看街角。"]
    ];
    return clues[(r.id-6)%4][n];
  }
  window.Townfolk={LIMIT,NEAR,MID,roles,areas,verbs,title,create,settle,panel,has,valid,dispatch,forWorld,where,lod,validSave,dialogue};
})();
