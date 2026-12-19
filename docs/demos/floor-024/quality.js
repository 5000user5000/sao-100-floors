export function initialQuality(coarse, override) {
  return ['phone','laptop','low'].includes(override) ? override : coarse ? 'phone' : 'laptop';
}

export function sampleQuality(level, slow, ms, settled) {
  slow = settled && ms > (level === 'laptop' ? 22 : 40) ? slow+Math.min(ms,250) : 0;
  if (slow < 4000 || level === 'low') return {level,slow};
  return {level:level === 'laptop' ? 'phone' : 'low',slow:0};
}
