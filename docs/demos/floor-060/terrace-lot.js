/* P006 背風坪住宅。只產生候選存檔，切換旅人與跨頁持久化由介面處理。 */
(() => {
  'use strict';
  const city = window.City;
  const fail = msg => ({ok:false, msg});
  const outside = '請回到現城，再確認自己的住宅。';
  const changed = '住宅已變更，請重新預覽。';
  const invalid = '住宅或地籍資料不完整，請重新讀取。';

  function current(data) {
    return data?.world?.history && data.players && typeof data.id==='string' &&
      Object.hasOwn(data.players,data.id) && data.players[data.id]?.mode==='now';
  }

  function snapshot(data) {
    const next = structuredClone(data);
    const {id,players,world} = next;
    if (!city.valid(world,players)) return null;
    const ctx = {id,players,world,player:players[id]};
    // 舊版旅人可能從未開過地籍。沿用 City 的基本住宅與初始街區。
    if (!ctx.player.city) city.modes(ctx);
    return {next,ctx};
  }

  function inspect(data) {
    if (!current(data)) return null;
    try {
      return snapshot(data)?.ctx.player.city.house ?? null;
    } catch {
      return null;
    }
  }

  // 原屋及容量都必須相同。鍵值順序不影響比較，也不接受只傳樓高。
  function matches(house,base) {
    if (!base || typeof base!=='object' || Array.isArray(base) ||
        Object.keys(house).length!==Object.keys(base).length) return false;
    return Object.keys(house).every(k => {
      if (!Object.hasOwn(base,k)) return false;
      if (k!=='svc') return house[k]===base[k];
      return Array.isArray(base.svc) && house.svc.length===base.svc.length &&
        house.svc.every((n,i)=>n===base.svc[i]);
    });
  }

  function prepare(data,base,levels) {
    if (!current(data)) return fail(outside);
    try {
      const draft = snapshot(data);
      if (!draft) return fail(invalid);
      const {next,ctx} = draft;
      const {player,world,players} = ctx;
      const {city:parcel,wood} = player;
      const {house,work} = parcel;
      if (!matches(house,base)) return fail(changed);
      if (!Number.isSafeInteger(levels) || levels!==house.h+1) return fail('一次只能加建一層。');
      const limit = city.PLAN.zones[0].limit;
      if (levels>limit) return fail('西街住宅限高 '+limit+' 層，請保留原屋。');
      if (!Number.isSafeInteger(wood) || wood<0) return fail(invalid);

      // 暫借西街自宅的設計桌，不挪動原先的地籍選取、交通、草圖或共享街區。
      const workbench = structuredClone(ctx);
      Object.assign(workbench.player.city,{z:0,x:0});
      const act = (action,value) => city.act(workbench,action,value);
      act('design');
      act('preset','1');
      for (const key of ['shape','material','hue']) act('pick',key+'.'+house[key]);
      for (let h=1;h<levels;h++) act('tune','h.1');
      act('aid');
      const preview = workbench.player.city.draft;
      if (preview.h!==levels || preview.kind!==0 || preview.mode!==1 ||
          ['shape','material','hue'].some(k=>preview[k]!==house[k])) return fail(changed);

      const msg = act('build');
      const built = workbench.player.city;
      // City.act 成功與拒絕都回傳文字。以成屋、貢獻及實際扣料驗證。
      if (built.work!==work+1 || !matches(built.house,preview) ||
          workbench.player.wood!==wood-levels) return fail(msg || invalid);
      player.wood = workbench.player.wood;
      parcel.work = built.work;
      parcel.house = built.house;
      if (!city.valid(world,players)) return fail(invalid);
      return {ok:true,next,msg};
    } catch {
      return fail(invalid);
    }
  }

  window.TerraceLot = {inspect,prepare};
})();
