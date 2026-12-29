// F040 co-creation | AI assisted. JSON is a strict subset of YAML 1.2.
import {writeFileSync} from 'node:fs';
import {places,city,prison,furniture,cliffs,trails,gate,join,door} from '../../../docs/demos/floor-040/jaileum.mjs';
import {spawn,respawn} from '../../../docs/demos/floor-040/hunt.mjs';
import {goods} from '../../../docs/demos/floor-040/shop.mjs';
import {arts,attacks,pillars,landings,costs} from '../../../docs/demos/floor-040/encounter.mjs';
import {stages} from '../../../docs/demos/floor-040/practice.mjs';
import {rota} from '../../../docs/demos/floor-040/plaza.mjs';
export const atlas={floor:40,ai_assisted:true,units:'m, s = -z, west positive',gate,join,door,
  places:places.map(([name,s,x=0,yaw=0,pitch=.19])=>typeof s==='number'?{name,x,s,yaw,pitch}:{name,practice:s}),
  boxes:'[minX,maxX,minS,maxS]',city,prison,furniture,cliffs,trails,landings,pillars,rota,
  spawn:spawn().map(({name,x,s,level,max,power,base,col})=>({name,x,s,level,max,power,base,col})),
  respawn,goods,arts,attacks,costs,quest:{id:'f040-release',world_flags:stages}};
if(process.argv[1]?.endsWith('export-map.mjs')&&!process.env.NODE_TEST_CONTEXT){
  writeFileSync(new URL('../map.yaml',import.meta.url),JSON.stringify(atlas,null,2)+'\n');
}
