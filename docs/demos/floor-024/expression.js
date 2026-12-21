// The face of the hero beyond blinking: Hurt for a hit, Smile for good news. The hero models name them in mesh extras.expressions.
// No Three.js here. `time` is the clock of updatePose, so a request waits for the next frame to start.
export const hurtFor = .4, smileFor = 1.6, rise = .08;

export function createExpression() {
  let hurtAt = null, smileAt = null, smileLong = smileFor, last = 0;
  const wave = (time, start, length) => {
    if (start === null) return 0;
    const t = time-start;
    if (t < 0 || t > length) return 0;
    return Math.min(1,t/rise,(length-t)/(length*.4));
  };
  return {
    hurt() { hurtAt = -1; },
    smile(seconds = smileFor) { smileAt = -1; smileLong = seconds; },
    // Weights of hurt and smile at `time`; a hit shows over a smile.
    weights(time) {
      if (hurtAt === -1) hurtAt = time;
      if (smileAt === -1) smileAt = time;
      last = time;
      const hurt = wave(time,hurtAt,hurtFor), smile = wave(time,smileAt,smileLong)*(1-hurt);
      return {hurt,smile};
    },
    get pending() { return hurtAt === -1 || smileAt === -1; }
  };
}

// Writes the weights into the face mesh. Blink gives way to a hurt or smile that is showing.
export function paint(face, blink, {hurt = 0, smile = 0} = {}) {
  const dict = face.morphTargetDictionary, open = face.morphTargetInfluences;
  if (dict.Hurt !== undefined) open[dict.Hurt] = hurt;
  if (dict.Smile !== undefined) open[dict.Smile] = smile;
  if (dict.Blink !== undefined) open[dict.Blink] = blink*(1-Math.max(hurt,smile));
}
