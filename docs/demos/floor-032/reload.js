// AI-assisted · a one-use location, never a second save or a copy of the visiting player.
import { canTraverse } from './state.js';

const key = 'vale032.market.reload';
const lifetime = 30_000;

export function validWriteId(id) {
  return typeof id === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
}

function validPosition(x, y, yaw) {
  return canTraverse(x, y) && Number.isFinite(yaw) && Math.abs(yaw) < 1e6;
}

export function reloadPosition(page = globalThis) {
  function clear() {
    try {
      page.sessionStorage.removeItem(key);
    } catch {
      // Access can be denied independently of IndexedDB.
    }
  }

  function remember({ x, y, yaw }, current, pending) {
    // A transaction in progress when pagehide fires may or may not finish.
    // Match the exact writer, not just a revision another tab could also reach.
    try {
      const versions = [current, pending]
        .filter((row) => validWriteId(row?.reloadId))
        .map(({ revision, reloadId }) => [revision, reloadId]);
      if (!versions.length || !validPosition(x, y, yaw)) return clear();
      const entry = page.navigation.currentEntry.key;
      const data = { entry, at: Date.now(), versions, x, y, yaw };
      page.sessionStorage.setItem(key, JSON.stringify(data));
    } catch {
      clear();
    }
  }

  function read(row) {
    try {
      const raw = page.sessionStorage.getItem(key);
      if (!raw || raw.length > 512 || !validWriteId(row?.reloadId)) return null;
      if (page.performance.getEntriesByType('navigation')[0]?.type !== 'reload') return null;
      const { entry, at, versions, x, y, yaw } = JSON.parse(raw);
      const age = Date.now() - at;
      if (!entry || entry !== page.navigation.currentEntry.key || !Number.isFinite(at) ||
          age < 0 || age > lifetime) return null;
      if (!Array.isArray(versions) || versions.length > 2 ||
          !versions.some((pair) => Array.isArray(pair) && pair.length === 2 &&
            pair[0] === row.revision && pair[1] === row.reloadId)) return null;
      if (!validPosition(x, y, yaw)) return null;
      return { x, y, yaw };
    } catch {
      return null;
    }
  }

  return { remember, read, clear };
}
