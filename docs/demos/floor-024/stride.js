// A plain walk and rest for the floor's own heroes until the fight's poses come with a later change: the legs and arms swing
// about the figure's side axis (x), the knees bend on the forward swing and the arms hang from the shoulders.
import * as T from 'three';

const side = new T.Vector3(1,0,0), turn = new T.Quaternion();
// Bone, how far it swings (radians at full stride), which half of the step, and whether it only bends one way.
const parts = [['ThighL',.42,0],['ThighR',.42,Math.PI],['CalfL',.55,0,true],['CalfR',.55,Math.PI,true],['ArmL',.30,Math.PI],['ArmR',.30,0]];

export function createStride(model) {
  model.updateMatrixWorld(true);
  const root = model.getWorldQuaternion(new T.Quaternion()).invert();
  const bones = parts.map(([name,reach,phase,bend]) => {
    const bone = model.getObjectByName(name);
    if (!bone) return null;
    // The parent's turn within the figure, so the swing is about the figure's own side axis.
    const parent = root.clone().multiply(bone.parent.getWorldQuaternion(new T.Quaternion()));
    return {bone,reach,phase,bend,rest:bone.quaternion.clone(),axis:side.clone().applyQuaternion(parent.invert())};
  }).filter(Boolean);
  let amount = 0;
  return ({speed = 0, walkPhase = 0, time = 0}, dt = 1/60) => {
    amount += (T.MathUtils.smoothstep(speed,0,1.2)-amount)*Math.min(1,dt*8);
    const breath = .03*Math.sin(time*1.6);
    for (const {bone,reach,phase,bend,rest,axis} of bones) {
      const wave = Math.sin(walkPhase+phase);
      const angle = bend ? -reach*amount*Math.max(0,wave) : reach*amount*wave+(bone.name.startsWith('Arm') ? breath : 0);
      bone.quaternion.copy(rest).premultiply(turn.setFromAxisAngle(axis,angle));
    }
  };
}
