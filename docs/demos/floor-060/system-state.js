"use strict";
// 六頁只讀同一份狀態。初訪、偏好、過往和書籤分開，讀取選單不建立住宅或公會。
const TownMenuModel=(()=>{
  const tabs=Object.freeze({
    profile:["角色","PROFILE"],storage:["裝備","EQUIPMENT"],skills:["技能","SKILLS"],
    journal:["日誌","JOURNAL"],map:["地圖","MAP"],settings:["設定","SYSTEM"]
  });
  const defaults=Object.freeze({
    quality:"auto",show:false,skip:false,quiet:false,radar:true,muted:true,effects:75,ambient:55
  });
  const levels=["effects","ambient"],qualities=["auto","detail","smooth"];
  function normalize(old){
    const out={...defaults};
    if(!old||typeof old!=="object"||Array.isArray(old))return out;
    for(const k of Object.keys(out)){
      if(!Object.hasOwn(old,k))continue;
      const v=old[k];
      if(k==="quality"){if(qualities.includes(v))out.quality=v}
      else if(levels.includes(k)){if(Number.isFinite(v))out[k]=Math.max(0,Math.min(100,Math.round(v)))}
      else if(typeof v==="boolean")out[k]=v;
    }
    return out;
  }
  function scale(quality,w,h,dpr){
    // 一般畫質保留既有解析度。流暢下調內部解析度，精細模式只在視窗和顯示卡負荷容許時加密。
    if(![w,h,dpr].every(v=>Number.isFinite(v)&&v>0))return 1;
    if(quality==="smooth")return Math.min(1.12,Math.max(.74,dpr*.8),1856/w,1080/h);
    if(quality==="detail")return Math.min(2.5,Math.max(1.3,dpr*1.25),3072/w,1920/h);
    return Math.max(1,Math.min(dpr,2304/w,1440/h,2));
  }
  function landing({mode,at,saved,blocked,started,seen,outer,skip,quiet}){
    if(mode!=="live"||at!=="plaza"||saved||blocked||started||seen)return "return";
    if(outer||skip)return "direct";
    return quiet?"calm":"link";
  }
  // 同一份路網供小地圖和系統選單使用，僅將場景數值投影到圖幅。
  function chart(area,cam,sites,goal){
    const [x0,x1,z0,z1]=area.bounds;
    const k=96/Math.max(x1-x0,z1-z0);
    const px=x=>+(64+(x-(x0+x1)/2)*k).toFixed(1);
    const pz=z=>+(68+(z-(z0+z1)/2)*k).toFixed(1);
    const base=area.roads.map(points=>'<polyline points="'+points.map(([x,z])=>px(x)+","+pz(z)).join(" ")+'" fill="none" stroke="#fbebc1" stroke-linecap="round" stroke-linejoin="round" stroke-width="5" opacity=".61"/>').join("");
    const pin=sites.filter(v=>!v.fork).map(t=>'<circle cx="'+px(t.x)+'" cy="'+pz(t.z)+'" r="'+(t.id===goal.id?5.166:3.9)+'" fill="'+(t.id===goal.id?"#ffcc62":"#92d9c9")+'" stroke="#173957" stroke-width="1.1"/>').join("");
    const line=goal.fork?"":'<path d="M'+px(cam.x)+' '+pz(cam.z)+' L'+px(goal.x)+' '+pz(goal.z)+'" stroke="#fff1b9" stroke-dasharray="2 2"/>';
    const marker='<path transform="translate('+px(cam.x)+' '+pz(cam.z)+') rotate('+Math.round(cam.yaw*180/Math.PI)+')" d="M0 -8 L5 5 L0 3 L-5 5 Z" fill="#fffaec" stroke="#184451" stroke-width="1.5"/>';
    const repr=[px(cam.x),pz(cam.z),Math.round(cam.yaw*180/Math.PI),goal.id].join(",");
    return {base,marks:line+pin+marker,repr};
  }
  function entries({player,view,orders=[],house=null,era="",place="",privateSlot="",route=""}){
    const p=player,s=p.s,now=p.mode==="now",marks=[1,2,4].filter(v=>s.marks&v).length;
    const placeName=place||view.place;
    const mode=era||(now?"當前城鎮":p.mode==="past"?"圖冊過往":"拆城那天");
    const title=now?"今天的築夢鎮":view.title;
    const done=orders.filter(o=>p.orders?.[o.id]?.step==="done");
    const profile=[
      [p.name,mode],["所在地",placeName],
      ["同行",p.guild?"已加入公會":"獨自行動"],
      ["旅途",now?"已回到共建城鎮":"《拆城那天》　"+view.step+"／5"],
      ["個人書籤",privateSlot||"未留書籤"]
    ];
    const storage=[["隨身材料","木材　"+p.wood],["錢袋",String(p.coin)+" 枚"]];
    if(!now){
      if(s.at==="hill"||s.at==="signal")storage.push(["手燈","已閃 "+s.light+"／2 下"]);
      if(s.at==="street"||s.at==="atlas")storage.push(["舊街圖冊",marks+"／3 道門檻"]);
      if(s.at==="supply"||s.at==="repair"){
        const item=s.shop==="fixed"?"預製板":s.cut?"裁好的橋板":"整木";
        if(s.at==="repair")storage.push(["已抵達對岸",item]);
        else storage.push(["本趟補給",s.cargo?item:"空車，尚待補運"]);
      }
      if(s.at==="window")storage.push(["窗框","待安裝的藍色圓窗"]);
      if(s.keeper)storage.push(["第二把鑰匙",s.keeper==="local"?"由街坊輪值保管":"由公會保管"]);
    }
    if(done.length)storage.push(...done.map(o=>["已收圖樣",o.title]));
    storage.push(["穿戴裝備","目前沒有可穿戴的物品"]);
    const skills=now?[
      ["住宅設計",house?"自宅　"+house.h+" 層，可預覽、剖切和調整":"尚未取得自宅資料"],
      ["共建紀錄",((p.city?.work||0)+(p.wild?.work||0))+" 次"],
      ["街坊製作",done.length?"已學會 "+done.length+" 份圖樣":"尚未收到街坊圖樣"]
    ]:[
      ["舊街踏查","已辨認 "+marks+"／3 道門檻"],
      ["工坊",s.shop==="fixed"?"固定工坊":s.shop==="mobile"?"移動工坊":"尚未決定"],
      ["橋板安裝",Number.isInteger(s.bridge)?"已接通 "+s.bridge+"／3 段":"尚未送達北塔"],
      ["住宅設計","回到現城後可用"]
    ];
    const journal=[["當前一頁",title],["接下來",route||placeName]];
    if(now)for(const o of orders){
      const step=p.orders?.[o.id]?.step;
      journal.push([o.title,(step==="done"?"已收圖樣":step&&step!=="start"?"進行中":"可選")+"　·　"+o.site]);
    }
    if(p.mode==="past")journal.push(["圖冊","只重走你的故事，不更改當前城鎮。"]);
    return {profile,storage,skills,journal};
  }
  return Object.freeze({tabs,defaults,normalize,scale,landing,chart,entries});
})();
if(typeof module==="object"&&module.exports)module.exports=TownMenuModel;
