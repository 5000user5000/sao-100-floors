// 內容模組橋接：直接靜態匯入 docs/demos/floor-010/js/content/index.js（不使用目錄探測，完全相容 GitHub Pages）
import {
  initFloor10Content,
  updateFloor10Content,
  onSave as contentOnSave,
  onLoad as contentOnLoad,
  i18n,
  t,
} from '../content/index.js';
import { createGroundWarn } from '../../../../shared/ground-warn/ground-warn.js';

export function mountContent(ctx) {
  const fullCtx = {
    ...ctx,
    createGroundWarn,
  };
  const handle = initFloor10Content(fullCtx);
  const bridge = {
    loaded: true,
    handle,
    i18n,
    t,
    update(dt, state) {
      return updateFloor10Content(dt, state);
    },
    onSave() {
      return contentOnSave();
    },
    onLoad(data) {
      return contentOnLoad(data);
    },
  };
  window.__floor010Content = bridge;
  return bridge;
}
