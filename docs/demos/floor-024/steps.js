// Footsteps by the material under the walker (sfx/footstep-<material>-<1..3>.json), and what the monsters and the guardian say.
// No DOM and no Three.js here.
const stride = {walk:.9,run:1.7}; // metres between two footfalls
const runAt = 3.6; // m/s above which the walker runs

// The ground under the player: a zone id (null outside every place), whether a road is under the feet, and the height.
// `snow` is the cold snap of the year-end event, which lies on the town and the harbour.
export function materialOf(zone, road, height, snow = false) {
  if (snow && (zone === 'panareze' || zone === 'dawn-harbor')) return 'snow';
  if (zone === 'dawn-harbor' || zone === 'pontoon-market') return 'wood';
  if (zone === 'reed-shore') return height > 1 ? 'wood' : 'mud';
  if (zone === 'sunken-town') return height < -.1 ? 'water' : 'stone';
  if (zone === 'old-sluice' || zone === 'bellback-arena') return 'grate';
  if (zone === 'panareze' || zone === 'exit-025' || road) return 'stone';
  return 'mud';
}

// `play(id, {pitch,gain})`. Call `update` every frame with where the player stands and whether he is on the ground and free to walk.
export function createFootsteps({play, random = Math.random}) {
  let last = null, walked = 0, variant = 0;
  return {
    update({x,z,height,zone,road,walking,snow}, dt) {
      const prev = last;
      last = [x,z];
      if (!prev || !walking || !dt) { walked = 0; return; }
      const moved = Math.hypot(x-prev[0],z-prev[1]);
      // A jump of several metres is a teleport or a ride, not a walk.
      if (moved > 2) { walked = 0; return; }
      const speed = moved/dt, running = speed > runAt;
      walked += moved;
      if (walked < stride[running ? 'run' : 'walk']) return;
      walked = 0;
      // Never the same variant twice in a row, and the pitch moves with the pace by no more than 5%.
      variant = (variant+1+Math.floor(random()*2))%3;
      play('footstep-'+materialOf(zone,road,height,snow)+'-'+(variant+1),{pitch:1+Math.max(-.05,Math.min(.05,(speed-3)*.02)),gain:running ? 1 : .8});
    }
  };
}

const lines = {
  crab:{warn:'crab-warn',attack:'crab-charge',hit:'crab-hit'},
  perch:{warn:'perch-warn',attack:'perch-leap',hit:'perch-hit'},
  wolf:{warn:'wolf-growl',attack:'wolf-leap',hit:'wolf-hit'},
  slime:{warn:'slime-warn',attack:'slime-slam',hit:'slime-hit'},
  goblin:{warn:'goblin-taunt',attack:'goblin-throw',hit:'goblin-hit'},
  guard:{warn:'guard-warn',attack:'guard-punch',hit:'guard-hit'}
};
const windups = ['drift','charge','strike','sweep','ring','flow'];
const hits = 4; // blows that may sound at once

// Watches the monsters in reach each frame and says what changed: the warning and the attack once each, every blow taken, the guardian's
// two phases and its fall, and Yue's duel. `list` is `foes.all`.
export function createFoeSound({play}) {
  const seen = new Map();
  let said = 0;
  return {
    update(list = []) {
      said = 0;
      for (const foe of list) {
        const before = seen.get(foe.id) ?? {state:foe.state,health:foe.health,phase:foe.phase};
        const guardian = foe.phase !== undefined, set = lines[foe.kind];
        // The guardian's moves with a wind-up, its phase change (state 'shift') and its fall.
        if (guardian) {
          if (foe.state !== before.state) {
            if (windups.includes(foe.state)) play('boss-warning');
            else if (foe.state === 'shift') play('boss-phase-shift');
            else if (foe.state === 'dead') play('boss-defeat');
          }
        } else if (set && foe.state !== before.state) {
          if (foe.state === 'warning') play(set.warn);
          else if (foe.state === 'attack') play(set.attack);
        }
        if (set && foe.health < before.health && foe.state !== 'dead' && said < hits) { said++; play(set.hit); }
        seen.set(foe.id,{state:foe.state,health:foe.health,phase:foe.phase});
      }
    }
  };
}
