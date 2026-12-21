// 第 7 層最小圖鑑 registry：只借 floor-041 showcase 的機制（資料表＋預覽快取＋量測），
// 自寫實作，署名 @michaelthwan。THREE 由 gallery.js 注入，本檔不 import three，
// 量測邏輯可在 Node 用 stub 測試。大廳／NPC 建造函式動態載入，路徑對齊上游
// docs/demos/floor-007/js/ 佈局；本地快照沒有這兩檔時，圖鑑會顯示載入失敗訊息。

export const catalogue = [
  { id: 'hall', name: '賭場大廳', en: 'Casino hall', category: '場景', forms: ['一般', 'eco'] },
  ...Array.from({ length: 9 }, (_, i) => ({
    id: `npc-${i + 1}`, name: `NPC ${i + 1}`, en: `NPC ${i + 1}`, category: 'NPC', forms: ['一般'],
  })),
];

// 預設建造器：動態 import 上游模組。回傳 { group, update? }。
export async function defaultBuild(THREE, entry, form) {
  if (entry.id === 'hall') {
    const mod = await import('../js/world/casino-hall.js');
    const hall = mod.createCasinoHall(THREE, {
      casino: { openPanel() {}, buyInfo: () => ({ msg: '' }) },
      onStatus() {},
      eco: form === 1,
    });
    return { group: hall.group, update: typeof hall.update === 'function' ? (t) => hall.update(t) : null };
  }
  const index = Number(entry.id.slice(4)) - 1;
  const mod = await import('../js/characters/casino-npcs.js');
  const cast = mod.createCasinoNpcs(THREE);
  const npc = cast.npcs?.[index];
  if (!npc?.group) throw new Error(`找不到 ${entry.id}（npcs 陣列長度 ${cast.npcs?.length ?? 0}）`);
  // 只留目標 NPC：依賴 npc.group 是 cast.group 的直接子物件（未逐行驗證，失敗時整組顯示）。
  if (npc.group.parent === cast.group) {
    for (const other of [...cast.group.children]) if (other !== npc.group) cast.group.remove(other);
  }
  return {
    group: cast.group,
    label: npc.name ?? npc.mood ?? entry.name,
    update: typeof cast.update === 'function' ? (t) => cast.update(t) : null,
  };
}

// 量測：mesh 數、三角形、shadow caster、光源數、包圍盒尺寸。模型置中並貼地。
export function measureModel(THREE, group) {
  const model = new THREE.Group();
  model.add(group);
  let meshes = 0, triangles = 0, casters = 0, lights = 0;
  model.traverse((o) => {
    if (o.isLight) lights++;
    if (!o.isMesh) return;
    meshes++;
    if (o.castShadow) casters++;
    const g = o.geometry;
    const count = (g.index ?? g.attributes.position).count;
    triangles += (count / 3) * (o.isInstancedMesh ? o.count : 1);
  });
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  model.position.set(-center.x, -box.min.y, -center.z);
  return { model, size, meshes, triangles: Math.round(triangles), casters, lights };
}

// 預覽快取：以 id/form 為鍵，同一素材只建一次。build 可注入（測試用）。
export function previewLibrary(THREE, build = defaultBuild) {
  const cache = new Map();
  return async (id, form = 0) => {
    const key = `${id}/${form}`;
    if (!cache.has(key)) {
      const entry = catalogue.find((e) => e.id === id) ?? catalogue[0];
      const built = await build(THREE, entry, form);
      cache.set(key, { entry, form, label: built.label ?? entry.name, update: built.update ?? null, ...measureModel(THREE, built.group) });
    }
    return cache.get(key);
  };
}
