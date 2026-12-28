// Injected before page scripts by scripts/ab_gate.py. Needs no hook in the floor.
// Takes over the frame clock so two versions can be stepped through identical
// frames one at a time, and measures at WebGL level so every pass is counted.
(() => {
  const STEP = 17;
  const native = window.requestAnimationFrame.bind(window);
  const nativeCancel = window.cancelAnimationFrame.bind(window);
  let queue = new Map(), nextId = 1, clock = 1000, mode = 'load', scheduled = false;
  let longest = 0, waiting = null;
  const gpu = { gl: null, ext: null, pending: [] };
  let sample = null, count = { calls: 0, triangles: 0 };
  const events = new Map();

  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) longest = Math.max(longest, e.duration);
    }).observe({ type: 'longtask', buffered: true });
  } catch { /* Not supported: longest stays 0 and is not judged. */ }

  // Page animation frames only run in load mode (clock held still) or while stepping.
  window.requestAnimationFrame = (cb) => {
    const id = nextId++;
    queue.set(id, cb);
    pump();
    return id;
  };
  window.cancelAnimationFrame = (id) => (queue.delete(id) ? undefined : nativeCancel(id));
  function pump() {
    if (scheduled || mode === 'hold' || !queue.size) return;
    scheduled = true;
    native(frame);
  }
  function frame(real) {
    scheduled = false;
    if (mode === 'hold') return;
    if (mode === 'step') clock += STEP;
    const run = queue;
    queue = new Map();
    count = { calls: 0, triangles: 0 };
    let query = null;
    if (sample && gpu.ext) {
      query = gpu.gl.createQuery();
      gpu.gl.beginQuery(gpu.ext.TIME_ELAPSED_EXT, query);
    }
    const t = performance.now();
    for (const cb of run.values()) {
      try { cb(clock); } catch (e) { reportError(e); }
    }
    const cpu = performance.now() - t;
    if (query) {
      gpu.gl.endQuery(gpu.ext.TIME_ELAPSED_EXT);
      gpu.pending.push(query);
    }
    api.frames++;
    api.last = count;
    if (sample) {
      sample.cpu.push(cpu);
      sample.real.push(real);
      sample.calls = Math.max(sample.calls, count.calls);
      sample.triangles = Math.max(sample.triangles, count.triangles);
    }
    if (mode === 'step' && --waiting.left <= 0) {
      mode = 'hold';
      waiting.done();
      return;
    }
    pump();
  }

  // --- WebGL accounting ---
  const P = WebGL2RenderingContext.prototype;
  const wrap = (name, before) => {
    const f = P[name];
    P[name] = function (...a) { before.call(this, a); return f.apply(this, a); };
  };
  const tally = (glMode, n, instances) => {
    count.calls++;
    if (glMode === 4) count.triangles += (n / 3) * instances;
    else if (glMode === 5 || glMode === 6) count.triangles += Math.max(0, n - 2) * instances;
  };
  wrap('drawArrays', (a) => tally(a[0], a[2], 1));
  wrap('drawElements', (a) => tally(a[0], a[1], 1));
  wrap('drawRangeElements', (a) => tally(a[0], a[3], 1));
  wrap('drawArraysInstanced', (a) => tally(a[0], a[2], a[3]));
  wrap('drawElementsInstanced', (a) => tally(a[0], a[1], a[4]));

  // Estimated texture memory, render targets included.
  const bytes = new Map(), bound = new Map();
  let unit = 0;
  const slot = (target) => unit + ':' + (target >= 0x8515 && target <= 0x851a ? 0x8513 : target);
  const BPP = { 0x8229: 1, 0x822b: 2, 0x822d: 2, 0x822f: 4, 0x822e: 4, 0x8230: 8, 0x881a: 8, 0x8814: 16,
    0x8c3a: 4, 0x81a5: 2, 0x8056: 2, 0x8d62: 2 };
  wrap('activeTexture', (a) => { unit = a[0]; });
  wrap('bindTexture', (a) => bound.set(slot(a[0]), a[1]));
  wrap('deleteTexture', (a) => bytes.delete(a[0]));
  const store = (target, levels, format, w, h, d) => {
    const tex = bound.get(slot(target));
    if (!tex) return;
    const faces = target === 0x8513 ? 6 : 1;
    bytes.set(tex, w * h * (d || 1) * faces * (BPP[format] || 4) * (levels > 1 ? 4 / 3 : 1));
  };
  wrap('texStorage2D', (a) => store(a[0], a[1], a[2], a[3], a[4]));
  wrap('texStorage3D', (a) => store(a[0], a[1], a[2], a[3], a[4], a[5]));
  wrap('texImage2D', (a) => {
    if (a[1] !== 0) return;
    const src = a.length < 9 ? a[5] : null;
    const w = src ? src.width : a[3], h = src ? src.height : a[4];
    if (w && h) store(a[0], 1, a[2], w, h);
  });

  const getContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...a) {
    const c = getContext.call(this, type, ...a);
    if (type === 'webgl2' && c && !gpu.gl) {
      gpu.gl = c;
      gpu.ext = c.getExtension('EXT_disjoint_timer_query_webgl2');
    }
    return c;
  };

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  // Interference only ever adds time, so the quicker frames show the real cost.
  const typical = (list) => {
    if (!list.length) return null;
    const s = [...list].sort((a, b) => a - b);
    return s[Math.floor((s.length - 1) * 0.25)];
  };
  async function drain() {
    const { gl, ext, pending } = gpu, out = [];
    const limit = performance.now() + 15000;
    for (const q of pending) {
      while (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE) && performance.now() < limit) await sleep(4);
      if (gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) out.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6);
      gl.deleteQuery(q);
    }
    pending.length = 0;
    // The driver reset its clock: every result in this slice is unusable.
    return ext && gl.getParameter(ext.GPU_DISJOINT_EXT) ? [] : out;
  }
  const api = (window.__ab = {
    frames: 0,
    last: count,
    listen(name) { window.addEventListener(name, () => events.set(name, (events.get(name) || 0) + 1)); },
    heard: (name) => events.get(name) || 0,
    hold() { mode = 'hold'; },
    // Run exactly n frames of page time, then stop again.
    step(n) {
      return new Promise((done) => { waiting = { left: n, done }; mode = 'step'; pump(); });
    },
    async slice(n) {
      // An idle GPU drops its clock. Warm it up before timing.
      await api.step(3);
      await drain();
      sample = { cpu: [], real: [], calls: 0, triangles: 0 };
      await api.step(n);
      const s = sample;
      sample = null;
      const times = await drain();
      const gaps = s.real.slice(1).map((t, i) => t - s.real[i]);
      return { gpu: typical(times), cpu: typical(s.cpu), frame: typical(gaps), worst: Math.max(...s.cpu),
        calls: s.calls, triangles: Math.round(s.triangles) };
    },
    key(type, key) {
      const c = document.querySelector('canvas');
      if (document.activeElement !== c) c.focus({ preventScroll: true });
      c.dispatchEvent(new KeyboardEvent(type, { key, bubbles: true }));
    },
    status() {
      let mb = 0;
      for (const b of bytes.values()) mb += b;
      const e = gpu.gl?.getExtension('WEBGL_debug_renderer_info');
      return { longest_block_s: longest / 1000, texture_mb: mb / 1048576, gpu_timer: !!gpu.ext,
        gpu: e ? gpu.gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown' };
    },
  });
})();
