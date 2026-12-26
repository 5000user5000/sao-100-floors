// Builds the city off the main thread while the sign-in plays · MIT · AI-assisted · @5000user5000
import { city } from './index.js';
import { build } from './mason.js';
import { bake } from './bake.js';

self.onmessage = ({ data }) => {
  try {
    if (data.job === 'stone') {
      const t = performance.now(), chunks = build(city.parts, { cell: 18 }), room = new Set();
      for (const c of chunks) for (const k of ['pos', 'nor', 'uv', 'col', 'surf', 'idx']) room.add(c[k].buffer);
      self.postMessage({ chunks, ms: performance.now() - t }, [...room]);
    } else {
      const t = performance.now(), glow = bake(city, done => self.postMessage({ done }));
      self.postMessage({ glow, ms: performance.now() - t }, [glow.light.buffer, glow.aim.buffer]);
    }
  } catch (error) { self.postMessage({ error: String(error?.stack ?? error) }); }
};
