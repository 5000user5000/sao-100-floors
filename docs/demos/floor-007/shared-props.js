// shared-props.js — 延後載入已實查存在的共用 .glb（floor-001 模型庫，相對路徑零複製）
// 授權：repo 雙授權，程式 MIT、創作資產 CC BY-SA 4.0（見 repo LICENSE）；本檔自寫。
// eco 跳過、idle 延後、逐件失敗靜默降級。外部建議的 docs/shared/models/* 路徑實查不存在，不引用。
// 快取在 env-model-loader 的 _rawCache（單次下載＋clone）；本檔不重複快取，避免骨骼模型 clone 失真。
const ENV = [
  { id: 'labyrinthTower', file: 'env_labyrinth_tower.glb', opts: { targetHeight: 42, sinkY: 0, preset: 'prop' }, pos: [-120, 0, -150], rotY: 0.4 },
  { id: 'spiceStall', file: 'env_blacksmith_stall.glb', opts: { targetHeight: 3.2, sinkY: 0.04, preset: 'prop' }, pos: [18, 0.04, 24], rotY: -0.8 },
];
export function initSharedProps(scene, { eco = false } = {}) {
  const loaded = {};
  let ally = null, allyTimer = 0;
  if (eco) return { loaded, triggerSwitchAlly: () => false };
  const defer = window.requestIdleCallback || ((fn) => setTimeout(fn, 600));
  defer(async () => {
    try {
      const { loadEnvGlb } = await import('../floor-001/env-model-loader.js');
      for (const item of ENV) {
        try {
          const res = await loadEnvGlb(item.file, item.opts);
          if (!res?.group) continue;
          res.group.position.set(...item.pos);
          res.group.rotation.y = item.rotY;
          scene.add(res.group);
          loaded[item.id] = res.group;
        } catch (err) { console.warn('[floor-007] shared-prop 載入失敗', item.id, err); }
      }
    } catch (err) { console.warn('[floor-007] env-model-loader 載入失敗，共用模型缺席', err); }
    try {
      const { loadSmartGlb } = await import('../floor-001/glb-rig-loader.js');
      const res = await loadSmartGlb('ally_rapier_fencer.glb', { targetHeight: 1.64, role: 'ally' });
      if (res?.group) { res.group.visible = false; scene.add(res.group); ally = res; loaded.switchAlly = res.group; }
    } catch (err) { console.warn('[floor-007] Switch 隊友模型載入失敗，維持文字呈現', err); }
  });
  return {
    loaded,
    triggerSwitchAlly(playerPos, bossPos) {
      if (!ally?.group) return false;
      ally.group.position.set(playerPos.x + 2.2, playerPos.y, playerPos.z - 1.5);
      ally.group.lookAt(bossPos.x, ally.group.position.y, bossPos.z);
      ally.group.visible = true;
      clearTimeout(allyTimer);
      allyTimer = setTimeout(() => { ally.group.visible = false; }, 3500);
      return true;
    },
  };
}
