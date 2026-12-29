// The save a floor keeps for itself in localStorage: one object with a version, under one key, holding texts by name.
// It is not the shared save of save.js (#386); a floor uses this one until it moves there. No DOM and no Three.js here.
// Written for floor 24 (docs/demos/floor-024/save.js), whose stored format is the one below.

const plain = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const fail = (code, text) => Object.assign(new Error(text),{code});
// A short mark of a text: enough to tell whether an old key still holds what was taken in.
const mark = text => { let h = 2166136261; for (let i = 0; i < text.length; i++) h = Math.imul(h^text.charCodeAt(i),16777619); return text.length+'-'+(h>>>0).toString(36); };
const blocked = () => { throw fail('blocked','瀏覽器擋住了本機儲存'); };
const browser = () => { try { return globalThis.localStorage ?? {getItem:blocked,setItem:blocked,removeItem:blocked}; } catch { return {getItem:blocked,setItem:blocked,removeItem:blocked}; } };

/**
 * floor: its number. prefix: what every name in the save begins with; bare keys with it are from the days before the save.
 * except: names with the prefix that others use too: never moved, removed or written here.
 * keep: the names a reset leaves alone.
 * oneTab: a tab stops writing once another tab has saved. Without it the last tab to write wins.
 * adoptOnce: bare keys are taken in only while there is no save yet. Without it they replace what the save holds, unless the save
 * notes (`taken`) that this very text was taken in before: then it is a leftover that could not be removed, and only its removal is tried again.
 */
export function createFloorSave({floor, prefix, except = [], keep:kept = [], oneTab = false, adoptOnce = false}) {
  const id = String(floor).padStart(3,'0'), saveKey = `floor-${id}:save`, format = `floor-${id}-save`, version = 1;
  // Why a value is not a save of this floor, or '' when it is one.
  function problem(value) {
    if (!plain(value) || value.format !== format) return `這不是第 ${floor} 層的存檔`;
    if (!Number.isInteger(value.version) || value.version < 1) return '存檔沒有版本號';
    if (value.version > version) return '存檔來自較新的版本';
    if (!plain(value.data)) return '存檔內容缺失';
    for (const [key, text] of Object.entries(value.data)) {
      if (!key.startsWith(prefix) || key === saveKey) return '存檔含有不屬於本層的鍵：'+key;
      if (typeof text !== 'string') return '存檔的值必須是文字：'+key;
    }
    return '';
  }

  // A wrong name is a mistake in the game: refused at once, since the save holding it would count as damaged when opened again.
  const own = key => { if (!String(key).startsWith(prefix) || key === saveKey || except.includes(key)) throw fail('name','不屬於本層的鍵：'+key); };

  // `floor` is only checked, `storage` is the browser's by default. Never fails: a save that cannot be read is kept as it is, and
  // the game plays on in memory (writes then throw, so that each module says it is not saved) until the player resets or imports.
  // What a write throws has a `code`: 'blocked', 'unread', 'damaged', 'tab', 'unsure' or 'name'; anything else comes from the storage itself (it is full).
  async function openSave({floor:asked = floor, storage = browser(), now = () => new Date()} = {}) {
    if (asked !== floor) throw new Error(`這是第 ${floor} 層的存檔`);
    let data = {}, savedAt = null, damaged = '', newer = false, moved = 0, lost = '', loose = [], taken = {};
    // `lost`: stored progress could not be read, so nothing is written until the page is loaded again.
    // 'blocked': the save itself, or the whole storage; every read and write says so, as the bare storage did. 'unread': an old key.
    const missed = new Set();
    const raw = (() => { try { return storage.getItem(saveKey); } catch { lost = 'blocked'; return null; } })();
    let seen = raw; // the text this tab last read or wrote
    if (raw !== null) {
      let parsed;
      try { parsed = JSON.parse(raw); } catch { damaged = '存檔無法讀取'; }
      const why = damaged ? damaged : problem(parsed);
      if (why) {
        damaged = why;
        newer = plain(parsed) && parsed.format === format && parsed.version > version;
        // The text itself stays; a copy is kept once so that it can be rescued by hand.
        try { if (storage.getItem(saveKey+'.damaged') === null) storage.setItem(saveKey+'.damaged',raw); } catch {}
      } else { data = {...parsed.data}; savedAt = parsed.savedAt ?? null; if (plain(parsed.taken)) taken = parsed.taken; }
    }
    const snapshot = () => ({format,version,floor,savedAt,data});
    // '' when the stored save is the one this tab knows, 'tab' when another tab has saved since, 'unsure' when it cannot be read just now.
    const elsewhere = () => { if (lost) return ''; try { const text = storage.getItem(saveKey); return text !== null && text !== seen ? 'tab' : ''; } catch { return 'unsure'; } };
    // `force`: the player chose to replace whatever is there.
    function write(force = false) {
      if (damaged) throw fail('damaged','存檔毀損（'+damaged+'），本次進度不會保存');
      const other = oneTab && !force ? elsewhere() : '';
      if (other === 'tab') throw fail('tab','另一個分頁已保存較新的進度');
      if (other) throw fail('unsure','暫時無法確認有沒有較新的進度');
      const before = savedAt;
      savedAt = now().toISOString();
      const text = JSON.stringify(loose.length ? {...snapshot(),taken:Object.fromEntries(loose.map(([key, was]) => [key,mark(was)]))} : snapshot());
      try { storage.setItem(saveKey,text); } catch (error) { savedAt = before; throw error; }
      seen = text;
      if (loose.length) letGo();
    }
    // Removes the bare keys once the save holds them. One that another tab has changed since is left alone.
    // One that cannot be read or removed just now is tried again at the next save.
    function letGo() {
      let stored;
      try { stored = JSON.parse(storage.getItem(saveKey)).data; } catch { return; }
      loose = loose.filter(([key, was]) => {
        if (stored[key] !== data[key]) return true;
        try { if (storage.getItem(key) === was) { storage.removeItem(key); moved++; } return false; } catch { return true; }
      });
    }
    const refuse = () => { if (lost === 'blocked') blocked(); throw fail('unread','暫時讀不到舊進度，請重新整理頁面再試'); };
    // Changes the data and saves it, or leaves both as they were.
    function change(next, force) {
      if (lost) refuse();
      const before = data;
      data = next;
      try { write(force); } catch (error) { data = before; throw error; }
    }
    // The keys of the days before the save: moved in once, and let go only when the new text has been read back.
    // All of them are read first. One that fails, or is gone by now, stops the move: a save without it would hide it for good.
    if (!damaged && !lost && !(adoptOnce && raw !== null)) {
      const found = [], texts = {};
      try { for (let i = 0; i < storage.length; i++) { const k = storage.key(i); if (k.startsWith(prefix) && k !== saveKey && k !== saveKey+'.damaged' && !except.includes(k)) found.push(k); } } catch { lost = 'unread'; }
      for (const key of found) {
        let text = null;
        try { text = storage.getItem(key); } catch {}
        if (text === null) { lost = 'unread'; missed.add(key); } else texts[key] = text;
      }
      const fresh = Object.keys(texts).filter(key => !Object.hasOwn(taken,key) || taken[key] !== mark(texts[key]));
      for (const key of fresh) data[key] = texts[key];
      if (found.length && !lost) {
        loose = Object.entries(texts);
        if (fresh.length) try { write(); } catch {} // no room: the next save carries them and lets them go
        else letGo();
      }
    }
    return {
      getItem:key => { if (lost === 'blocked' || missed.has(key)) refuse(); return data[key] ?? null; },
      own,
      setItem(key, value) { own(key); change({...data,[key]:String(value)}); },
      // Several names in one write: all of them are saved or none.
      setItems(entries) { Object.keys(entries).forEach(own); change({...data,...Object.fromEntries(Object.entries(entries).map(([k,v]) => [k,String(v)]))}); },
      removeItem(key) { if (lost) refuse(); if (key in data) { const next = {...data}; delete next[key]; change(next); } },
      // Whether another tab has saved since this one last read or wrote: '', 'tab', or 'unsure' when that cannot be told just now.
      elsewhere,
      // What the menu shows: when it was saved, and whether the stored text was left alone.
      // `newer`: it comes from a newer version of the page, so starting again would throw away good progress.
      // `lost`: '' or why stored progress could not be read; an export is then incomplete.
      info:() => ({savedAt,damaged,newer,lost,moved,keys:Object.keys(data).length,version}),
      // `unsaved`: changes that could not be written, carried along so that the player can take them away.
      exportText:(unsaved = {}) => JSON.stringify({...snapshot(),data:{...data,...unsaved}}),
      // Replaces everything by a text from exportText(). Nothing changes when the text is wrong.
      importText(text) {
        let parsed;
        try { parsed = JSON.parse(text); } catch { return {ok:false,reason:'文字不是有效的 JSON'}; }
        const why = problem(parsed), was = damaged;
        if (why) return {ok:false,reason:why};
        if (lost === 'unread') return {ok:false,reason:'暫時讀不到舊進度，請重新整理頁面再試'};
        damaged = '';
        try { change({...parsed.data},true); } catch { damaged = was; return {ok:false,reason:'瀏覽器拒絕保存'}; }
        return {ok:true};
      },
      // The progress of the floor starts again; the settings stay, they belong to the player and not to the run.
      reset(keep = kept) {
        const was = damaged;
        damaged = '';
        try { change(Object.fromEntries(keep.filter(k => k in data).map(k => [k,data[k]])),true); } catch (error) { damaged = was; throw error; }
      }
    };
  }
  return {saveKey,format,version,problem,openSave};
}

/**
 * Stands between the game and an open save: reads and writes like a storage, throws only for a name that is not the floor's, and saves what changed together in one
 * write a moment later, so a trade is never half saved.
 * hold(): while it is true (a boss fight) changes wait; what was changed before is still saved. always: names that do not wait.
 * onProblem(code, text): once for each kind of trouble: 'blocked', 'unread', 'full', 'damaged', 'tab' or 'unsure'. The game plays on in memory.
 */
export function bufferSave(save, {hold = () => false, always = [], onProblem = () => {}, wait = 400, retry = 10000, timers = globalThis} = {}) {
  let ready = {}, held = {}, timer = null, trouble = '', closed = false;
  const told = new Set(), some = list => Object.keys(list).length > 0;
  const stored = key => { try { return save.getItem(key); } catch { return null; } };
  const settle = () => { if (some(held) && !hold()) { ready = {...ready,...held}; held = {}; } };
  const later = ms => { if (timer === null && !closed) timer = timers.setTimeout(() => { timer = null; flush(); },ms); };
  function report(code, text) { trouble = code; if (!told.has(code)) { told.add(code); onProblem(code,text); } }
  // Saves what may be saved now. True when nothing is left waiting.
  function flush() {
    if (closed) return true;
    settle();
    if (some(ready)) {
      try { save.setItems(ready); ready = {}; trouble = ''; told.delete('full'); told.delete('unsure'); }
      catch (error) { report(['blocked','unread','damaged','tab','unsure'].includes(error?.code) ? error.code : 'full',error?.message ?? ''); }
    }
    // A full storage may have room again, and a save that could not be read may be readable; the other kinds stay until the page is loaded again.
    if (some(ready) ? trouble === 'full' || trouble === 'unsure' : some(held)) later(some(ready) ? retry : wait);
    return !some(ready) && !some(held);
  }
  const done = result => { if (result.ok) { closed = true; ready = {}; held = {}; } return result; };
  return {
    getItem:key => held[key] ?? ready[key] ?? stored(key),
    setItem(key, value) {
      save.own(key);
      if (closed) return;
      settle();
      const text = String(value);
      if (hold() && !always.includes(key)) held[key] = text; else ready[key] = text;
      later(wait);
    },
    flush,
    // Call it when the storage changed under another tab.
    check() { if (!closed && trouble !== 'tab' && save.elsewhere() === 'tab') report('tab','另一個分頁已保存較新的進度'); },
    // Whether another tab has saved since ('tab'), or that cannot be told ('unsure'): ask the player before an import or a reset, which replace that progress too.
    elsewhere:() => save.elsewhere(),
    info:() => ({...save.info(),trouble,waiting:some(ready) || some(held)}),
    // What could not be saved is in the text all the same; what waits for the end of a boss fight is not.
    exportText() { flush(); return save.exportText(ready); },
    // After a good import or reset this page writes nothing more: load it again.
    importText:text => done(save.importText(text)),
    reset() { try { save.reset(); } catch (error) { return {ok:false,reason:error?.message ?? ''}; } return done({ok:true}); }
  };
}
