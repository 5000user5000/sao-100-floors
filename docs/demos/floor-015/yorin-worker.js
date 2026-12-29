// ai_assisted: true · human_reviewed: false
import { simplifySurface } from './yorin-surface.js';

self.onmessage = ({data}) => {
  const result = simplifySurface(data);
  self.postMessage(result, Object.values(result).map(a => a.buffer));
};
