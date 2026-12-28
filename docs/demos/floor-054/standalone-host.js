// MIT · ai_assisted: true · human_reviewed: true
// Standalone host for the desktop document. Match the shell's S40 service
// wiring. No global overrides, subscriptions, timers or extra storage.
import {createAlmanacService} from '../../shared/shell/services/almanac.js';
import {composeSnapshot,forecast,checkConfig} from '../../shared/almanac/compose.js';
import {lightningBetween} from '../../shared/almanac/weather.js';

let clockMs, last;
const almanac=createAlmanacService({
  compose:composeSnapshot,forecast,checkConfig,lightning:lightningBetween,
  clock:()=>clockMs
}).forMount({floor:54});

export function localSnapshot(ms){
  // Each outdoor frame asks for the current climate. Reuse only within
  // a single second and never across a weather change or a clock rewind.
  if(!last||ms<clockMs||Math.floor(ms/1000)!==Math.floor(clockMs/1000)||
      (last.weather.untilMs!=null&&ms>=last.weather.untilMs)){
    clockMs=ms;
    last=almanac.now();
  }
  return last;
}
