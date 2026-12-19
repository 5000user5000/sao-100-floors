// boot-marks.js — 開場標記（performance.mark 時間線）
// 只做量測標記，不改載入流程：compileAsync 預熱與大廳延遲建構為既有實作，不在此重做。
export function createBootMarks(t0 = performance.now()) {
  const marks = {};
  return {
    t0,
    marks,
    mark(name) {
      try { performance.mark('f007:' + name); } catch {}
      marks[name] = Math.round(performance.now() - t0);
      return marks[name];
    },
    timeline() { return { ...marks }; },
  };
}
