// Bridge to the content module js/content/index.js (NPCs, quests, breath, combat, boss).
// The content directory belongs to another worker. When the module is absent the core
// runs standalone with its built-in placeholder content.
//
// Supported entry points (first match wins):
//   initContent(ctx)            -> api
//   initFloor27Content(ctx)     -> Floor27Content controller (updateFloor27Content(dt, state))
//   init(ctx) / default(ctx)
const CONTENT_URL = new URL('../content/index.js', import.meta.url).href;

async function contentExists() {
  const res = await fetch(CONTENT_URL, { method: 'HEAD', cache: 'no-cache' });
  if (res.status === 404) return false;
  if (!res.ok) throw new Error('content module HTTP ' + res.status);
  const type = res.headers.get('content-type') || '';
  // Some static servers answer missing files with an HTML fallback (200).
  if (/text\/html/i.test(type)) return false;
  return true;
}

export async function loadContent(ctx) {
  const present = await contentExists();
  if (!present) return { present: false, module: null, api: null, controller: null };
  const mod = await import(CONTENT_URL);
  if (typeof mod.initContent === 'function') {
    const api = (await mod.initContent(ctx)) ?? {};
    return { present: true, module: mod, api, controller: api };
  }
  if (typeof mod.initFloor27Content === 'function') {
    const controller = await mod.initFloor27Content(ctx);
    return { present: true, module: mod, api: null, controller, kind: 'floor27' };
  }
  const init = mod.init ?? mod.default;
  if (typeof init !== 'function') throw new Error('js/content/index.js must export initContent(ctx) or initFloor27Content(ctx)');
  const api = (await init(ctx)) ?? {};
  return { present: true, module: mod, api, controller: api };
}

/** Per-frame content update for either entry style. */
export function updateContent(content, dt, ctx, frameState) {
  if (!content?.present) return null;
  if (content.kind === 'floor27') {
    if (typeof content.module.updateFloor27Content === 'function') return content.module.updateFloor27Content(dt, frameState);
    return content.controller?.update?.(dt, frameState) ?? null;
  }
  return content.api?.update?.(dt, ctx) ?? content.module?.updateContent?.(dt, ctx) ?? null;
}

// Optional visuals module js/visuals/index.js (PBR snow cobble, warm light pool, hero rim, VFX, SAO HUD).
const VISUALS_URL = new URL('../visuals/index.js', import.meta.url).href;

export async function loadVisuals(ctx) {
  const res = await fetch(VISUALS_URL, { method: 'HEAD', cache: 'no-cache' });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error('visuals module HTTP ' + res.status);
  if (/text\/html/i.test(res.headers.get('content-type') || '')) return null;
  const mod = await import(VISUALS_URL);
  if (typeof mod.initFloor27Visuals !== 'function') throw new Error('js/visuals/index.js must export initFloor27Visuals(ctx)');
  return mod.initFloor27Visuals(ctx);
}
