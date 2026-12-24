// AI-assisted · one isolated trial per origin. No network or shared identity writes.
import { emptyTrial, preview } from './portable.js';
import { reloadPosition, validWriteId } from './reload.js';

export const dbName = 'vale032.market';
export const legacyKey = 'vale032.market.v1';
const browserDB = () => globalThis.indexedDB;
const readLegacy = () => globalThis.localStorage.getItem(legacyKey);
const table = 'slots';
const key = 'trial';

function connect(factory) {
  return new Promise((resolve, reject) => {
    const request = factory.open(dbName, 1);
    let abandoned = false;
    function fail(code) {
      abandoned = true;
      clearTimeout(timer);
      reject(Error(code));
    }
    const timer = setTimeout(() => fail('blocked'), 5000);
    request.onblocked = () => fail('blocked');
    request.onupgradeneeded = () => {
      if (abandoned) return request.transaction.abort();
      request.result.createObjectStore(table);
    };
    request.onerror = () => fail('unavailable');
    request.onsuccess = () => {
      clearTimeout(timer);
      if (abandoned) request.result.close();
      else resolve(request.result);
    };
  });
}

// All record fields are primitive. Check backups too: a second tab may have
// changed a recovery point since the player confirmed which one to discard.
function sameRecord(a, b) {
  return (
    a === b ||
    !!(
      a &&
      b &&
      Object.keys(a).length === Object.keys(b).length &&
      Object.keys(a).every((k) => Object.hasOwn(b, k) && a[k] === b[k])
    )
  );
}

// The revision test, backup, write and read-back all run in one IDB transaction.
// A successful put alone does not imply a successful commit.
function transact(db, current, next) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(table, next ? 'readwrite' : 'readonly');
    const store = tx.objectStore(table);
    const read = store.get(key);
    let issue;
    const abort = (code) => {
      issue = Error(code);
      tx.abort();
    };
    tx.onabort = () => reject(issue ?? tx.error ?? Error('abort'));
    tx.oncomplete = () => resolve(next ?? read.result);
    if (!next) return;
    read.onsuccess = () => {
      const old = read.result;
      if (!sameRecord(old, current)) return abort('conflict');
      try {
        store.put(next, key);
        const verify = store.get(key);
        verify.onsuccess = () => {
          const saved = verify.result;
          if (!sameRecord(saved, next)) abort('verify');
        };
      } catch {
        abort('write');
      }
    };
  });
}

// The rolling autosave becomes a third candidate only when the active record
// is unreadable. Keep two distinct, usable entries reachable in the menu.
function restorePoints(row, corrupt) {
  const all = new Set();
  function add(raw) {
    if (typeof raw !== 'string') return null;
    try {
      const file = preview(raw, 'database').exportJSON();
      if (all.has(file)) return null;
      all.add(file);
      return file;
    } catch {
      return null; // Unsupported or malformed snapshots are not playable.
    }
  }
  const before = add(row?.beforeImport);
  const rolling = corrupt ? add(row?.previous) : null;
  const other = add(row?.rescue);
  return {
    all,
    previous: before ?? (rolling ? other : null),
    recovery: rolling ?? other,
  };
}

export async function openMarket({
  factory = browserDB,
  legacy = readLegacy,
  // An injected reader must never pull a real player's previous save.
  legacyPrevious = legacy === readLegacy
    ? () => globalThis.localStorage.getItem(legacyKey + '.previous')
    : () => null,
  initialLanguage = 'zh',
  confirmLegacy = () => false,
  onClosed = () => {},
} = {}) {
  let db, current, writing, departure, issue, legacyRaw;
  const reload = factory === browserDB && legacy === readLegacy &&
    globalThis.navigation?.currentEntry?.key && globalThis.crypto?.randomUUID
    ? reloadPosition() : null;
  let game = emptyTrial();
  // A returning player's saved language takes precedence over the site link.
  if (initialLanguage === 'en') game.state.local032.prefs.language = 'en';
  let locked = false;
  let queue = Promise.resolve();

  function disconnect() {
    db?.close();
    db = null;
    issue = 'closed';
    onClosed();
  }

  let pointCache;
  function points() {
    if (!pointCache) pointCache = restorePoints(current, issue === 'corrupt');
    return pointCache;
  }

  function stageLegacyPoint() {
    try {
      const raw = legacyPrevious();
      if (raw == null) return;
      // Without a confirmed primary, require the strict M5 file layout.
      // Never adopt an unrelated carrier or a tagged newer save as M5.
      const old = preview(raw, legacyRaw == null ? 'file' : 'legacy');
      if (old.isolated || Object.hasOwn(old.state, 'vale032_market')) return;
      const previous = old.exportJSON();
      pointCache = { all: new Set([previous]), previous, recovery: null };
      if (legacyRaw == null) issue ??= 'legacy';
    } catch {
      // Optional backup is unreadable. Keep the original key untouched.
    }
  }

  async function commit(raw, backup, discardOldest) {
    if (!db || issue === 'conflict') throw Error(issue || 'unavailable');
    const unchanged = current?.raw === raw && !backup;
    if (unchanged && (!reload || validWriteId(current.reloadId))) return;
    // Never create a revision that the reader below would reject.
    if (current?.revision >= Number.MAX_SAFE_INTEGER - 1) {
      if (unchanged) return;
      throw Error('write');
    }
    // Keep the staged download available until the first transaction commits.
    // A direct import has its own outgoing snapshot and keeps both via points().
    if (!current) backup ??= pointCache?.previous;
    const next = {
      ...current,
      revision: (current?.revision ?? 0) + 1,
      raw,
      // Upgrading an older record with a write ID must not rotate its backup.
      previous: unchanged ? current.previous : current?.raw ?? null,
    };
    if (legacyRaw != null && !current) next.legacy = legacyRaw;
    if (backup || issue === 'corrupt') {
      // Autosave never rotates these two slots. An explicit restore swaps
      // the selected entry with the outgoing game, preserving the other.
      // A corrupt game displays a disposable scene, never a backup source.
      const keep = points().all;
      const ordered = new Set(backup ? [backup, ...keep] : keep);
      ordered.delete(raw);
      const [first, second, oldest] = ordered;
      if (oldest !== undefined) {
        if (issue === 'corrupt') throw Error('recoverFirst');
        if (discardOldest !== oldest) throw Object.assign(Error('capacity'), { oldest });
      }
      if (issue === 'corrupt') next.damaged = current.raw;
      next.previous = null;
      next.beforeImport = first ?? null;
      next.rescue = second ?? null;
    }
    if (reload) next.reloadId = crypto.randomUUID();
    writing = next;
    // If previously queued snapshots start before teardown, follow the actual
    // pair of possible commits. Never accept another tab's next revision.
    if (departure && !locked && !issue) reload.remember(departure, current, writing);
    try {
      current = await transact(db, current, next);
      if (backup || issue === 'corrupt') pointCache = undefined;
    } catch (error) {
      if (error.message === 'conflict') issue = 'conflict';
      throw error;
    } finally {
      writing = undefined;
    }
  }

  try {
    db = await connect(factory());
    db.onversionchange = db.onclose = disconnect;
    current = await transact(db);
    if (
      current !== undefined &&
      (!Number.isSafeInteger(current?.revision) ||
        current.revision < 1 ||
        current.revision >= Number.MAX_SAFE_INTEGER ||
        Object.getPrototypeOf(current) !== Object.prototype ||
        Object.values(current).some((v) => (v !== null && typeof v === 'object') || Number.isNaN(v)))
    )
      throw Error('record');
  } catch (error) {
    db?.close();
    db = null;
    issue = error.message === 'blocked' ? 'blocked' : 'unavailable';
  }

  if (current !== undefined) {
    // A damaged record envelope is read-only. Do not fall back to a stale
    // localStorage identity or let structured-cloned fields mimic a conflict.
    if (issue === 'unavailable') {
      pointCache = restorePoints(current, false);
      if (pointCache.all.size < 2) pointCache = restorePoints(current, true);
    }
    try {
      // Restoration backs up the active game. A record without room to
      // export cannot serve as that backup, even if its schema is valid.
      const loaded = preview(current.raw, 'database');
      loaded.exportJSON();
      game = loaded;
    } catch {
      // Do not replace a bad save with the fresh scene on startup.
      issue ??= 'corrupt';
      if (issue === 'unavailable' && pointCache.all.size === 2) {
        // Keep both protected downloads accessible. A third distinct, valid
        // autosave can be exported as the active session without writing it.
        const snapshots = restorePoints(current, true);
        if (snapshots.all.size === 3) game = preview(snapshots.recovery, 'database');
      }
    }
  } else {
    let declined = false;
    try {
      const raw = legacy();
      if (raw != null) {
        const old = preview(raw, 'legacy');
        // Validate the full migration, including export headroom, before asking for consent.
        old.exportJSON();
        if (confirmLegacy(old)) {
          game = old;
          legacyRaw = raw;
        } else {
          declined = true;
          issue ??= 'declined';
        }
      }
    } catch {
      issue ??= 'legacy';
    }
    if (!declined) stageLegacyPoint();
    if (db && legacyRaw != null) {
      try {
        await commit(game.exportJSON());
      } catch (error) {
        issue = error.message === 'conflict' ? 'conflict' : 'write';
      }
    }
  }

  const position = !issue && reload?.read(current);
  if (position) {
    // Keep the hint until the transaction finishes. Another reload may
    // interrupt startup before the scene has even mounted.
    Object.assign(game.state.local032, position);
    try {
      await commit(game.exportJSON());
    } catch (error) {
      issue = error.message === 'conflict' ? 'conflict' : 'write';
      game = preview(current.raw, 'database');
    }
  }
  reload?.clear();

  // Capture each snapshot before queuing it. An import takes an exclusive lock
  // through reload, so a late blur/pagehide cannot write the outgoing scene.
  function enqueue(work) {
    const pending = queue.then(work);
    queue = pending.catch(() => {});
    return pending;
  }

  return {
    ...game,
    get issue() {
      return issue;
    },
    get previous() {
      return points().previous;
    },
    get recovery() {
      return points().recovery;
    },
    get canWrite() {
      return !!db && !locked && issue !== 'conflict';
    },
    async save({ verify = false, leaving = false } = {}) {
      if (locked) return;
      if (issue && issue !== 'write') throw Error(issue);
      const raw = game.exportJSON();
      // A closing document cannot wait for the IndexedDB read/compare/write.
      if (leaving && reload && !issue) {
        const { x, y, yaw } = game.state.local032;
        departure = { x, y, yaw };
        reload.remember(departure, current, writing);
      }
      await enqueue(async () => {
        // An unchanged autosave can skip I/O. Explicit saves must first check
        // whether another tab has changed the slot, even if this one is idle.
        if (verify && current?.raw === raw && db && !sameRecord(await transact(db), current)) {
          issue = 'conflict';
          throw Error(issue);
        }
        await commit(raw);
      });
      if (issue === 'write') issue = undefined;
    },
    async replace(next, { discardOldest } = {}) {
      if (locked || !db) throw Error(issue || 'locked');
      locked = true;
      departure = undefined;
      reload?.clear();
      try {
        const raw = next.exportJSON();
        const backup = issue === 'corrupt' ? null : game.exportJSON();
        await enqueue(() => commit(raw, backup, discardOldest));
      } catch (error) {
        locked = false;
        throw error;
      }
    },
    close() {
      db?.close();
      db = null;
    },
  };
}
