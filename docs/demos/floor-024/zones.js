// Which place a point belongs to, and whether fighting is allowed there. No DOM and no Three.js here.
import { inside, distanceToLine } from './map-state.js';

const slack = 1; // metres past the border before a place is left
const wild = {id:null,name:'',safe:false,consentDuel:false,training:false,label:'非安全區'};

// `places` comes from mapData, so a place without an outline counts as a 110 m circle. Roads belong to none.
export function createZones(world, places) {
  const zones = world.zones.map(({id,name_zh,safe_zone = false,consent_duel = false,training_area}) => ({
    outline:places.find(p => p.id === id).outline, yard:training_area,
    view:{id,name:name_zh,safe:safe_zone,consentDuel:consent_duel,training:false,
      label:safe_zone ? '安全區' : consent_duel ? '非安全區，僅合意決鬥' : '非安全區'}
  })).sort((a,b) => b.view.safe-a.view.safe);
  return {
    // The quest goal stays a pointer on the way and in the towns; inside a wild ground the lake's far shore is not a target.
    pointer(point, goal, current = null) {
      const here = this.at(point,current);
      return goal && here.id && !here.safe && this.at(goal).id !== here.id ? null : goal;
    },
    // Pass the id of the zone a walker is in to keep the border from flickering.
    at(point, current = null) {
      const held = z => z.view.id === current && distanceToLine(point,[...z.outline,z.outline[0]]) <= slack;
      const found = zones.find(z => inside(point,z.outline) || held(z));
      if (!found) return wild;
      const {yard,view} = found;
      const training = Boolean(yard) && Math.abs(point[0]-yard.x) <= yard.width/2 && Math.abs(point[1]-yard.y) <= yard.depth/2;
      return training ? {...view,training} : view;
    }
  };
}
