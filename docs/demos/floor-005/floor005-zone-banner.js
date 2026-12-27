// SAO 100 Floors — Floor 005 Shared Zone Banner Controller (MIT)
// Reused by both index.html (world.js) and labyrinth.html (labyrinth.js).
// Handles SAO-style top-center zone transitions, fade-in/hold/fade-out timing,
// and spatial hysteresis + cooldown anti-spam so back-and-forth movement never floods.

export function createZoneBanner({
  zones = {},
  elementId = 'f005-zone-banner',
  titleId = 'f005-zb-title',
  subtitleId = 'f005-zb-sub',
  holdMs = 2400,
  fadeOutMs = 560,
  minRetriggerMs = 4500,
  cooldownMs = 20000,
  rearmDistance = 16,
  onShow = null,
} = {}) {
  const rootEl = document.getElementById(elementId);
  const titleEl = document.getElementById(titleId);
  const subEl = document.getElementById(subtitleId);

  let currentZoneId = null;
  let activeBannerZoneId = null;
  let visible = false;
  let holdRaf = 0;
  let holdTimer = 0;
  let leaveTimer = 0;
  let triggerCount = 0;
  const history = [];

  // Anti-spam tracking:
  // - lastShownAt: zoneId -> ms timestamp of last banner display
  // - exitedOrigin: zoneId -> { x, z } where player left that zone
  // - rearmedZones: zones the player has moved >= rearmDistance away from since leaving
  const lastShownAt = new Map();
  const exitedOrigin = new Map();
  const rearmedZones = new Set();

  function clearTimers() {
    if (holdRaf) {
      cancelAnimationFrame(holdRaf);
      holdRaf = 0;
    }
    if (holdTimer) {
      clearTimeout(holdTimer);
      holdTimer = 0;
    }
    if (leaveTimer) {
      clearTimeout(leaveTimer);
      leaveTimer = 0;
    }
  }

  function hideImmediate() {
    clearTimers();
    visible = false;
    activeBannerZoneId = null;
    if (!rootEl) return;
    rootEl.classList.remove('on', 'leaving');
    rootEl.setAttribute('aria-hidden', 'true');
  }

  function showZone(zoneId, nowMs = performance.now()) {
    const info = zones[zoneId];
    if (!info || !rootEl || !titleEl || !subEl) return false;

    clearTimers();
    titleEl.textContent = info.title || '';
    subEl.textContent = info.subtitle || '';
    if (info.tone) {
      rootEl.setAttribute('data-tone', info.tone);
    } else {
      rootEl.removeAttribute('data-tone');
    }

    rootEl.classList.remove('leaving');
    rootEl.classList.remove('on');
    // Force reflow so rapid zone-to-zone switches replay the entrance cleanly
    void rootEl.offsetWidth;
    rootEl.setAttribute('aria-hidden', 'false');
    rootEl.classList.add('on');

    visible = true;
    activeBannerZoneId = zoneId;
    lastShownAt.set(zoneId, nowMs);
    rearmedZones.delete(zoneId);
    exitedOrigin.delete(zoneId);
    triggerCount += 1;
    history.push({
      zoneId,
      title: info.title || '',
      subtitle: info.subtitle || '',
      at: Math.round(nowMs),
    });
    if (history.length > 24) history.shift();

    if (typeof onShow === 'function') {
      try {
        onShow(zoneId, info);
      } catch {
        // Ignore callback errors
      }
    }

    // Start fade-in + 2.4s hold timer after the entrance frame paints so heavy load spikes never swallow the banner
    holdRaf = requestAnimationFrame(() => {
      holdRaf = 0;
      holdTimer = setTimeout(() => {
        holdTimer = 0;
        if (!rootEl) return;
        rootEl.classList.remove('on');
        rootEl.classList.add('leaving');
        leaveTimer = setTimeout(() => {
          leaveTimer = 0;
          visible = false;
          activeBannerZoneId = null;
          if (rootEl) {
            rootEl.classList.remove('leaving');
            rootEl.setAttribute('aria-hidden', 'true');
          }
        }, fadeOutMs);
      }, holdMs + 420);
    });

    return true;
  }

  function updateRearmProgress(x, z) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    for (const [zId, origin] of exitedOrigin.entries()) {
      if (zId === currentZoneId) continue;
      if (Math.hypot(x - origin.x, z - origin.z) >= rearmDistance) {
        rearmedZones.add(zId);
        exitedOrigin.delete(zId);
      }
    }
  }

  function recordExit(zoneId, x, z) {
    if (!zoneId) return;
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    if (!exitedOrigin.has(zoneId)) {
      exitedOrigin.set(zoneId, { x, z });
      rearmedZones.delete(zoneId);
    }
  }

  function canTrigger(zoneId, nowMs) {
    if (!zoneId || !zones[zoneId]) return false;
    if (!lastShownAt.has(zoneId)) return true;
    const elapsed = nowMs - lastShownAt.get(zoneId);
    if (elapsed < minRetriggerMs) return false;
    return rearmedZones.has(zoneId) || elapsed >= cooldownMs;
  }

  // Silently initializes current zone (e.g., on teleport arrival when an arrival overlay already announced it)
  function seedCurrent(zoneId, x, z, nowMs = performance.now()) {
    currentZoneId = zoneId && zones[zoneId] ? zoneId : null;
    if (currentZoneId) {
      lastShownAt.set(currentZoneId, nowMs);
      rearmedZones.delete(currentZoneId);
      exitedOrigin.delete(currentZoneId);
    }
    updateRearmProgress(x, z);
  }

  // Called per frame (or on movement) with current resolved banner zone ID (or null for neutral corridors)
  function update(zoneId, x, z, nowMs = performance.now()) {
    const normalized = zoneId && zones[zoneId] ? zoneId : null;

    if (normalized !== currentZoneId) {
      if (currentZoneId) {
        recordExit(currentZoneId, x, z);
      }
      currentZoneId = normalized;
      updateRearmProgress(x, z);

      let triggered = false;
      if (normalized && canTrigger(normalized, nowMs)) {
        triggered = showZone(normalized, nowMs);
      }
      if (normalized) {
        exitedOrigin.delete(normalized);
        rearmedZones.delete(normalized);
      }
      return triggered;
    }

    updateRearmProgress(x, z);
    return false;
  }

  function getState() {
    return {
      visible,
      currentZoneId,
      activeBannerZoneId,
      triggerCount,
      title: titleEl ? titleEl.textContent : '',
      subtitle: subEl ? subEl.textContent : '',
      history: history.slice(),
      rearmedZones: Array.from(rearmedZones),
    };
  }

  return {
    update,
    seedCurrent,
    hideImmediate,
    getState,
  };
}
