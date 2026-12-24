// AI 協作。純函式，輸入僅為字串。無讀寫、無自動匯入。原封保留來源。
import {preview} from '../../../../docs/demos/floor-032/portable.js';
import {canTraverse,relocate} from '../../../../docs/demos/floor-032/state.js';
export const projectPoint=(x,n)=>({x:x+6.97,z:961.82-n});
export const unprojectPoint=(x,z)=>({x:x-6.97,y:961.82-z});
export function proposeMigration(raw,ground,source='file'){
 if(!['legacy','file','database','portable'].includes(source))throw Error('source');
 const game=preview(raw,source);
 const local=game.state.local032;
 const doc=JSON.parse(raw);
 const old=(game.isolated?doc.vale032_market?.trial:doc)?.local032;
 if(old&&(old.x!==local.x||old.y!==local.y||old.yaw!==local.yaw))
  throw Error('invalid old pose: review recovery separately');
 const spawn={x:local.x,y:local.y};
 const moved=relocate(spawn);
 if(!canTraverse(spawn.x,spawn.y))throw Error('blocked');
 const position=projectPoint(spawn.x,spawn.y);
 const y=ground(position.x,position.z);
 if(!Number.isFinite(y))throw Error('ground not ready');
 const {x,z}=position;
 const drift=Math.hypot(spawn.x-local.x,spawn.y-local.y);
 const projectedPins=local.pins.map(point=>({...projectPoint(point.x,point.y),note:point.note}));
 const trial=game.exportJSON();
 // Recheck before handing any data to an independent slot writer.
 preview(trial,'database');
 return {version:1,surface:'local032:market',position:{x,y,z},yaw:local.yaw,
  moved,drift,requiresReview:drift>0.5,projectedPins,isolated:game.isolated,trial,original:raw};
}
