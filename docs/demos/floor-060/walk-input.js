"use strict";
// 點放的最短步幅只在放手時補足。長按第一步與每一幀都依實際時間前進。
// 時間單位，dom / raf 的時間戳為毫秒，move 收到的是秒。
(function(root){
  const reverse={left:"right",right:"left",up:"down",down:"up",a:"d",d:"a"};
  function create(move){
    const held=new Map(),duration=new Map();
    let last=0;
    function advance(now,finish=null){
      if(!held.size)return;
      const actions=new Set(held.values());
      const dt=Math.min(.075,Math.max(0,now-last)*.001);
      last=Math.max(last,now);
      // 同向鍵和手指只算一股力量。相反鍵同時壓住的時候，不留待補的短步。
      for(const k of actions){
        duration.set(k,actions.has(reverse[k])?.06:Math.min(.06,duration.get(k)+dt));
      }
      const rest=finish?Math.max(0,.06-duration.get(finish)):0;
      if(actions.size===1){
        if(dt+rest>0)move(dt+rest,actions);
      }else{
        if(dt)move(dt,actions);
        if(rest>1.e-9)move(rest,new Set([finish]));
      }
    }
    function begin(token,key,now){
      if(held.get(token)===key)return;
      if(held.has(token))end(token,now,false);
      if(held.size)advance(now);
      else last=now;
      held.set(token,key);
      if(!duration.has(key))duration.set(key,0);
    }
    function end(token,now,released=true){
      const key=held.get(token);
      if(!key)return false;
      let shared=false;
      for(const [p,k] of held)if(p!==token&&k===key)shared=true;
      // 取消手勢、失去焦點和滑出按鍵都不是點按。只結算真實放手。
      if(released)advance(now,shared?null:key);
      held.delete(token);
      if(!shared)duration.delete(key);
      return true;
    }
    function clear(){held.clear();duration.clear();last=0}
    return {get size(){return held.size},begin,end,advance,clear};
  }
  // 往返相同轉角時去掉毫無視覺意義的計算殘差，避免把負零寫回方向書籤。
  function turn(radians,delta){
    const next=radians+delta;
    return Math.abs(next)<1e-12?0:next;
  }
  root.WalkInput={create,turn};
})(typeof window==="undefined"?module.exports:window);
