// ai_assisted: true · human_reviewed: false
// Additive posing in parent space. The clip player alone owns phase, hits and root travel.
import { Bone, Euler, MathUtils, Quaternion } from 'three';

const smooth = (t, a, b) => MathUtils.smoothstep(t, a, b);
const pulse = (t, a, b, c) => smooth(t, a, b) * (1 - smooth(t, b, c));
const controls = ['Spine','Chest','Neck','ClavicleR','ClavicleL','ArmL','ForearmR','ForearmL','HandR','HandL','ThighR','ThighL'];

export function createYorinMotion(bone, still) {
  // Translate once to the original pivot. Only Root and Pelvis have translation tracks.
  // The 126 skin indices, inverse binds, sockets and animated names stay intact.
  const joints = {};
  for (const name of controls) {
    const child = bone(name), driver = new Bone();
    driver.name = 'YorinDrive_' + name;
    driver.position.copy(child.position);
    child.position.set(0, 0, 0);
    child.parent.add(driver);
    driver.add(child);
    joints[name] = driver;
  }
  const contacts = Object.entries({
    Head: .192, Neck: .115, Chest: .15, Spine: .14, Pelvis: .13,
    ArmL: .094, ArmR: .094, ForearmL: .059, ForearmR: .059,
    HandL: .048, HandR: .048, CalfL: .078, CalfR: .078,
    FootL: .083, FootR: .083, ToeL: .036, ToeR: .036
  }).map(([name, r]) => ({ joint: bone(name), r }));
  const e = new Euler(0, 0, 0, 'YXZ'), desired = new Quaternion();
  let clock = 0, gain = 0, roll = 0;
  function drive(name, x, y, z) {
    joints[name].quaternion.slerp(desired.setFromEuler(e.set(x, y, z)), gain);
  }
  function pose(dt, playing, state, action) {
    if (dt <= 0) return;
    clock += dt;
    const part = playing?.part, name = part?.[0] || state.activeAction || '';
    const k = (state.activeActionTime || 0) / (state.activeActionDuration || 1);
    const start = part?.[1] ?? 0, end = part?.[2] ?? 1;
    const u = MathUtils.clamp((k - start) / (end - start), 0, 1);
    const tumbling = name === 'DodgeRoll';
    roll = tumbling ? smooth(u,.09,.29) * (1 - smooth(u,.77,.94)) : 0;
    // Damping also carries the previous stroke through clip changes and interrupts.
    gain = 1 - Math.exp(-dt * (name ? 54 : 23));
    let pitch = 0, twist = 0, bank = 0, chin = 0, aim = 0, reach = 0, lift = 0;
    let open = 0, elbow = 0, wrist = 0, guard = 0, tuck = 0, split = 0;
    if (tumbling) {
      const coil = pulse(u,0,.26,.54), land = pulse(u,.54,.77,1);
      tuck = pulse(u,.11,.43,.81);
      split = .13 * (coil - land);
      pitch = .19*coil + .24*tuck + .26*land;
      twist = .17*coil - .18*land;
      bank = -.21*tuck + .09*land;
      chin = .36*tuck - .14*land;
      reach = -.23*tuck;
      guard = .32*coil - .28*land;
      elbow = .29*tuck;
      wrist = -.18*tuck;
    } else if (/^Dodge/.test(name)) {
      const side = name === 'DodgeLeft' ? 1 : name === 'DodgeRight' ? -1 : 0;
      const load = pulse(u,0,.16,.35), glide = pulse(u,.1,.41,.79), catchStep = pulse(u,.48,.76,1);
      pitch = .16*load - (side ? .04 : .17)*glide + .19*catchStep;
      bank = side*(.08*load - .21*glide + .13*catchStep);
      twist = (side || 1)*(.18*glide - .1*catchStep);
      guard = .23*glide;
      aim = -twist;
      lift = .14*(glide - catchStep);
      wrist = .13*(load - glide);
    } else if (name === 'SkillCharge') {
      // The charge can be held for several seconds. Set the shoulder once
      // then follow the breath without restarting the wind-up each cycle.
      const brace = smooth(state.activeActionTime,0,.27);
      const breathe = still ? 0 : Math.sin(clock*4.2);
      bank = -.10*brace;
      pitch = (.10+.019*breathe)*brace;
      twist = -.14*brace;
      aim = .12*brace;
      lift = (.115+.031*breathe)*brace;
      elbow = .16*brace;
      wrist = -.09*brace;
      guard = -.13*brace;
    } else if (/Slash|Skill(Slant|Horizontal|Vertical|Thrust)|Cleave|Flurry/.test(name)) {
      const vertical = /Vertical|Cleave/.test(name), thrust = /Thrust|Flurry/.test(name);
      const side = name === 'Slash2' ? -1 : 1;
      // Each contact has its own wind-up, extension and wrist release, including
      // multiple stabs inside one clip. All times are fractions of this clip.
      const hits = playing?.move.hits;
      let load = 0, cut = 0, flick = 0, recoil = 0, count = 0;
      for (let i = 0; i < (hits?.length || 1); i++) {
        const at = hits ? (hits[i][0]-start)/(end-start) : .48;
        if (at < 0 || at > 1) continue;
        count++;
        const w = /Flurry/.test(name) ? .46 : 1;
        load += pulse(u, Math.max(0,at-.53*w), at-.21*w, at);
        cut += pulse(u, at-.24*w, at+.03*w, at+.38*w);
        flick += pulse(u, at-.08*w, at+.12*w, at+.42*w);
        recoil += pulse(u, at+.06*w, at+.27*w, at+.54*w);
      }
      const power = (playing?.move.heavy ? 1.2 : 1) * (count > 1 ? .74 : 1)
        * smooth(u,0,.11) * (1 - smooth(u,.85,1));
      const arc = (cut - .82*load - .38*recoil)*power;
      twist = side*(vertical ? .07 : thrust ? .1 : .19)*arc;
      pitch = (vertical ? .21 : thrust ? .14 : .08)*arc;
      bank = side*(vertical ? .045 : .10)*(load - flick)*power;
      aim = -.74*twist + .09*side*load*power;
      chin = -.51*pitch;
      reach = (thrust ? .24 : .15)*arc;
      lift = (vertical ? .22 : .105)*(load - flick)*power;
      elbow = (.18*load - .095*cut + .1*recoil)*power;
      wrist = (thrust ? .07 : .23)*side*(flick - .6*load - .39*recoil)*power;
      guard = (.21*cut - .16*load - .12*recoil)*power;
      if (name === 'SkillVertical') {
        // The shared overhead stroke raises both hands. Fan the free arm
        // out from the shoulder to balance the one-handed overhead cut.
        open = .96*load*power;
        bank -= .095*open;
        reach -= .13*open;
        aim += .075*open;
      }
    } else if (/Guard|Parry|LandHard|StopBrake/.test(name)) {
      const brace = pulse(u,0,.22,.78) - .32*pulse(u,.5,.74,1);
      pitch = (/Land|Stop/.test(name) ? .19 : -.1)*brace;
      elbow = .22*brace;
      chin = -.4*pitch;
      guard = .17*brace;
    } else if (!name && !still && state.grounded) {
      // Phase-lock shoulder swing to the actual stride as playback speed
      // changes. A second time source would drift out of sync with the feet.
      const stride = action ? 2*Math.PI*action.time/action.getClip().duration : 0;
      const run = smooth(state.speed,.08,.96);
      const swing = run*Math.sin(stride);
      const breath = Math.sin(clock*2.65) * (1 - smooth(state.speed,.03,.62));
      pitch = -.024*breath + run*(.047+.019*Math.sin(2*stride));
      lift = .021*breath + .041*swing;
      twist = -.069*swing;
      aim = -.81*twist;
      reach = .044*swing;
      guard = .032*swing;
      elbow = run*(.043+.029*Math.sin(stride-.43));
      bank = .018*Math.sin(clock*1.72) + .048*swing;
      chin = .019*Math.sin(clock*2.65-.6) - .036*run;
      wrist = .034*Math.sin(clock*2.65-.83);
    }
    drive('Spine',pitch*.46,twist*.42,bank*.5);
    drive('Chest',pitch*.54,twist*.58,bank*.5);
    drive('Neck',chin,aim,-bank*.47);
    drive('ClavicleR',0,reach,-lift);
    drive('ClavicleL',0,guard,lift+.1*tuck);
    drive('ArmL',-.95*open,.63*open,0);
    drive('ForearmR',-elbow,.37*wrist,.23*elbow);
    drive('ForearmL',-.64*guard-.27*tuck-.22*open,.3*guard,-.31*guard);
    drive('HandR',-.38*wrist,wrist,.56*wrist);
    drive('HandL',.3*guard,-.28*guard,.54*guard);
    drive('ThighR',-.21*tuck+split,0,-.07*tuck);
    drive('ThighL',-.21*tuck-split,0,.07*tuck);
  }
  return {
    pose,
    get rolling() { return roll > 0; },
    // Match the support point as it moves from shoulder to back to boots.
    // Never displace the collision body or pin airborne feet to the ground.
    settle(pivot, floor) {
      let low = Infinity;
      for (const c of contacts) low = Math.min(low, c.joint.matrixWorld.elements[13] - c.r);
      pivot.position.y += MathUtils.clamp(floor-low,-.54,.34)*roll;
      pivot.updateMatrixWorld(true);
    }
  };
}
