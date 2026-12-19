"use strict";
// 公共設施只記首次採用圖樣和承作旅人。練習步驟、領過的圖樣留在每人的旅程內。
(function(root){
  const jobs=new Map();
  const fields=(obj,names)=>obj&&Object.getPrototypeOf(obj)!==null&&typeof obj==="object"&&
    !Array.isArray(obj)&&Object.keys(obj).every(k=>names.includes(k));
  const owns=(obj,k)=>Object.hasOwn(obj,k);
  const stop=(name,x,z,focus,radius=.87)=>({name,x,z,focus,radius});
  const pick=(code,label,to,options={})=>({code,label,to,...options});
  const retry=(code,label,reason)=>pick(code,label,null,{reason});
  const register=job=>{
    if(!/^[a-z]+$/.test(job.id)||jobs.has(job.id)||!job.plans?.length)throw Error("街坊委託重複或缺圖");
    jobs.set(job.id,job);
  };
  const open=data=>!!data?.world.history&&data.players[data.id]?.mode==="now";
  const installed=(world,id)=>world.street?.[id]||null;
  const get=id=>jobs.get(id);
  const list=()=>Array.from(jobs.values());
  function read(data,id){
    const project=get(id),publicWork=installed(data.world,id);
    const progress=data.players[data.id].orders?.[id]||{step:"start",plan:null};
    // 先前試作期間由別人交件。回到選圖處再對照新案，絕不代改另一位的手冊。
    if(publicWork&&progress.plan&&progress.plan!==publicWork.plan&&progress.step!=="done")
      return {step:project.choose,plan:null,publicWork,conflict:true};
    return {...progress,publicWork};
  }
  function validSave(world,players){
    if(!owns(world,"street")&&Object.values(players).every(p=>!owns(p,"orders")))return true;
    if(!world.history)return false;
    const ids=[...jobs.keys()];
    if(owns(world,"street")&&!fields(world.street,ids))return false;
    for(const [id,c] of Object.entries(world.street||{})){
      if(!fields(c,["plan","by"])||!get(id).plans.includes(c.plan)||typeof c.by!=="string"||!owns(players,c.by))return false;
      const author=players[c.by].orders?.[id];
      if(!author||author.step!=="done"||author.plan!==c.plan)return false;
    }
    for(const p of Object.values(players)){
      if(!owns(p,"orders"))continue;
      if(!fields(p.orders,ids))return false;
      for(const [id,r] of Object.entries(p.orders)){
        const project=get(id),shared=installed(world,id);
        if(!fields(r,["step","plan"])||!project.steps.includes(r.step))return false;
        const needs=project.steps.indexOf(r.step)>project.steps.indexOf(project.choose);
        if(needs?!project.plans.includes(r.plan):r.plan!==null)return false;
        if(r.step==="done"&&r.plan!==shared?.plan)return false;
      }
    }
    return true;
  }
  function scene(data,id){
    if(!open(data)||!get(id))return null;
    const p=read(data,id),proj=get(id);
    const row=proj.event(p,data.world.history);
    return {...p,...row,project:proj};
  }
  function nearby(cam,site){
    return !!cam&&!!site&&!cam.floor&&Number.isFinite(cam.x)&&Number.isFinite(cam.z)&&
      Math.hypot(cam.x-site.x,cam.z-site.z)<=site.radius;
  }
  function prepare(data,id,cmd,cam,witness=""){
    const v=scene(data,id),rule=v?.choices.find(o=>o.code===cmd);
    if(!v||!rule||v.step==="done")return {ok:false,msg:"手帳沒有這一步。"};
    if(!nearby(cam,v.goal))return {ok:false,msg:"請先走到「"+v.goal.name+"」。"};
    if(rule.reason)return {ok:false,msg:rule.reason};
    if(rule.need&&rule.need!==witness)return {ok:false,msg:"先在這裡看看使用情形。"};
    const plan=rule.plan||v.plan;
    if(plan&&v.publicWork&&v.publicWork.plan!==plan)return {ok:false,msg:"街坊已採用另一張圖，請再看手帳。"};
    const next=structuredClone(data),player=next.players[next.id];
    const order={step:rule.to,plan};
    (player.orders??={})[id]=order;
    if(order.step==="done"&&!v.publicWork)(next.world.street??={})[id]={plan,by:next.id};
    if(!validSave(next.world,next.players))return {ok:false,msg:"這一步沒有合用的圖樣，保留原進度。"};
    return {ok:true,next,effect:rule.effect||"",msg:rule.msg||"",done:order.step==="done"};
  }
  const api={register,get,list,open,read,validSave,scene,prepare,nearby,stop,retry,pick,installed};
  root.StreetWork=api;
  if(typeof module==="object")module.exports=api;
})(typeof window!=="undefined"?window:globalThis);
