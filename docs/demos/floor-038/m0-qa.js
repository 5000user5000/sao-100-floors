// AI-assisted（Claude Code）· 第 38 層 M0 自動初驗／覆驗，由 m0.html?qa=1 載入。
// 固定 6/21 日本時間正午、舊霧、動畫凍結；四個視點各量 基礎直出 → 共用光影，
// 每組暖機與有效幀數沿用 m0.js 的固定樣本。結果寫進 #qa-out 純文字與 window.__m0qa。
// 判定只看計數（主視圖三角面、整幀繪製呼叫、計數核對），幀時間只列出不判定。
// 視窗被切到背景、改大小或被節流時，該視點作廢重測，不記成超出預算。
const M = (n) => (n / 1e6).toFixed(3);
const MAX_TRIES = 3;

export function runQa(api) {
  const box = document.getElementById('qa-out');
  box.hidden = false;
  const { vps, budget } = api;
  const rows = [], data = [];
  let i = 0, tries = 0, retests = 0, waiting = false, head = '', verdict = 'running';

  function paint(status) {
    const title = { running: '進行中', pass: '通過', fail: '未通過', incomplete: '未完成' }[verdict];
    box.dataset.state = verdict;
    box.textContent = [
      `M0 自動初驗：${title}${status ? `｜${status}` : ''}`,
      head,
      `門檻：主視圖三角面 < ${M(budget.tris)} M、整幀繪製呼叫 < ${budget.calls}、計數核對一致。整幀三角面 < ${M(budget.tris)} M 只列參考。`,
      `每組暖機 ${api.warm} 幀、有效 ${api.frames} 幀；三角面（單位 M）與 calls 取有效幀最大值。中斷重測 ${retests} 次。`,
      ...rows,
    ].filter(Boolean).join('\n');
    window.__m0qa = { state: verdict, retests, budget, batch: api.batchInfo, groups: data };
  }

  function record(out) {
    const c = out.condition, dv = out.device;
    head = `條件：${c.date}・${c.fog}・${api.batchInfo}・緩衝 ${dv.drawingBuffer.join('×')}・${dv.gpu}`;
    for (const r of out.results) {
      const t = r.tri;
      const ok = t.main.max < budget.tris && r.drawCalls.max < budget.calls && r.inconsistentFrames === 0;
      const frameOk = r.triangles.max < budget.tris;
      rows.push(
        `${c.viewpointName}｜${r.mode}｜P95 ${r.frameMs.p95} 最長 ${r.frameMs.max} ms・${r.fps} FPS｜calls ${r.drawCalls.max}`
        + `｜主 ${M(t.main.max)} 影 ${M(t.shadow.max)} 他 ${M(t.other.max)} 總 ${M(r.triangles.max)}`
        + `｜地形 主 ${M(t.terrainMain.max)} 影 ${M(t.terrainShadow.max)}｜樹木 主 ${M(t.treeMain.max)} 影 ${M(t.treeShadow.max)}`
        + `｜核對 ${r.inconsistentFrames ? `不一致 ${r.inconsistentFrames} 幀` : '一致'}｜${ok ? '預算內' : '超出預算'}・整幀 ${frameOk ? '<' : '≥'} ${M(budget.tris)}`,
      );
      data.push({ viewpoint: c.viewpoint, mode: r.mode, ok, frameUnderBudget: frameOk, result: r });
    }
  }

  function finish() {
    verdict = data.some((d) => d.incomplete) ? 'incomplete' : data.every((d) => d.ok) ? 'pass' : 'fail';
    paint(`結束於 ${new Date().toLocaleTimeString()}`);
  }

  function next() {
    if (i >= vps.length) { finish(); return; }
    if (document.hidden) { waiting = true; paint('分頁在背景，回到前景後自動續測'); return; }
    api.setVp(i);
    const started = api.startSample([false, true], {
      onDone(out) { record(out); i++; tries = 0; next(); },
      onAbort(why) {
        retests++;
        if (!document.hidden && ++tries >= MAX_TRIES) { // 切到背景不算次數，回前景後照常重測
          rows.push(`${vps[i].name}｜未完成：連續 ${MAX_TRIES} 次中斷（${why}）`);
          data.push({ viewpoint: vps[i].id, incomplete: true, ok: false, why });
          i++; tries = 0;
        }
        paint(`${why}，稍後重測`);
        setTimeout(next, 600);
      },
    });
    if (!started) { setTimeout(next, 600); return; } // 手動取樣進行中，等它結束
    paint(`視點 ${i + 1}／${vps.length}：${vps[i].name}${tries ? `（第 ${tries + 1} 次）` : ''}`);
  }

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && waiting) { waiting = false; setTimeout(next, 600); }
  });
  next();
}
