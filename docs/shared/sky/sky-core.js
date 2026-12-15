/**
 * SAO 100 Floors — Aincrad Shared Sky · Global Core（全塔共用天空：共用底座）
 *
 * Pure logic. No three.js, no DOM (fetch is only used by loadStarCatalog).
 * Everything a floor needs to agree with every other floor lives here:
 *   - the tower clock: real time, Japan Standard Time, real seasons (RFC #305)
 *   - the sun and moon from real low-precision ephemerides (real moon phase)
 *   - the star catalog: the real Yale Bright Star Catalogue, turned by one fixed
 *     rotation + mirror so the sky is real data but not Earth's sky
 *   - constellations by catalog ID (positions shared, names left to each floor)
 *   - meteor showers (shared tower-wide events)
 *   - the edge model (what lies outside every rim)
 *   - preset defaults, merge and validation (mirrors sky-preset.schema.json)
 *
 * ── Coordinate convention (shared with every floor) ──────────────────────────
 *   map +y = north, azimuth clockwise from north (0° N, 90° E, 180° S, 270° W).
 *   three.js world: +X = east, +Y = up, −Z = north.   dir = [cosEl·sinAz, sinEl, −cosEl·cosAz]
 *   Floor origin: centre of the floor, y = 0 at the nominal ground level.
 *   Equatorial unit vectors: x → RA 0h, y → RA 6h, z → north celestial pole.
 *
 * No magic: everything is either the real sky (seen past the rim) or the artificial
 * sky dome the system projects on the underside of the floor above.
 */

export const SKY_CORE_VERSION = '0.2.0';

// ─── Constants ────────────────────────────────────────────────────────────────
/** The tower stands at this notional place on Earth (RFC #305: about 35°; 135°E = the JST meridian). */
export const OBSERVER = Object.freeze({ latDeg: 35.0, lonDeg: 135.0, tzHours: 9 });
/** 2022-11-06 13:00 JST — the day the tower opened. Day 1 of the Aincrad calendar. */
export const AINCRAD_LAUNCH_MS = Date.UTC(2022, 10, 6, 4, 0, 0);
export const SUN_ANGULAR_RADIUS_DEG = 0.27;
export const MOON_ANGULAR_RADIUS_DEG = 0.26;
const DAY_MS = 86400000;
const D2R = Math.PI / 180;
const R2D = 180 / Math.PI;
const TAU = Math.PI * 2;
const frac = (x) => x - Math.floor(x);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const mod360 = (x) => ((x % 360) + 360) % 360;

// ─── Random numbers (never Math.random: every floor must get the same sky) ────
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Stateless integer hash → [0, 1). Same input, same output, on every machine. */
export function hash01(a, b = 0) {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be5ab, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function gaussian(rng) {
  const u = Math.max(1e-12, rng());
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * rng());
}

// ─── Vectors ──────────────────────────────────────────────────────────────────
export function azElToDir(azDeg, elDeg) {
  const az = azDeg * D2R, el = elDeg * D2R;
  return [Math.cos(el) * Math.sin(az), Math.sin(el), -Math.cos(el) * Math.cos(az)];
}
export function dirToAzEl(d) {
  const el = Math.asin(clamp(d[1], -1, 1)) * R2D;
  let az = Math.atan2(d[0], -d[2]) * R2D;
  if (az < 0) az += 360;
  return { az, el };
}
export function raDecToVec(raDeg, decDeg) {
  const ra = raDeg * D2R, dec = decDeg * D2R, c = Math.cos(dec);
  return [c * Math.cos(ra), c * Math.sin(ra), Math.sin(dec)];
}
export function vecToRaDec(v) {
  return { raDeg: mod360(Math.atan2(v[1], v[0]) * R2D), decDeg: Math.asin(clamp(v[2], -1, 1)) * R2D };
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l]; };
/** Column-major 3×3 (three.js Matrix3 layout) times vector. */
export function mul3(m, v) {
  return [
    m[0] * v[0] + m[3] * v[1] + m[6] * v[2],
    m[1] * v[0] + m[4] * v[1] + m[7] * v[2],
    m[2] * v[0] + m[5] * v[1] + m[8] * v[2]
  ];
}
function matFromRows(r0, r1, r2) { return [r0[0], r1[0], r2[0], r0[1], r1[1], r2[1], r0[2], r1[2], r2[2]]; }
function matMul(a, b) { // column-major a·b
  const o = new Array(9);
  for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) o[c * 3 + r] = a[r] * b[c * 3] + a[3 + r] * b[c * 3 + 1] + a[6 + r] * b[c * 3 + 2];
  return o;
}
export function angularDistanceDeg(a, b) { return Math.acos(clamp(dot(norm(a), norm(b)), -1, 1)) * R2D; }

// ─── The tower clock: real time, JST ──────────────────────────────────────────
export function julianDay(ms) { return ms / DAY_MS + 2440587.5; }
const daysJ2000 = (ms) => julianDay(ms) - 2451545.0;

/** Calendar parts of a moment in JST, plus the Aincrad day count. */
export function describeTime(ms) {
  const j = new Date(ms + OBSERVER.tzHours * 3600000);
  const hh = j.getUTCHours(), mm = j.getUTCMinutes(), ss = j.getUTCSeconds();
  const startOfYear = Date.UTC(j.getUTCFullYear(), 0, 1);
  const moon = moonPhaseAt(ms);
  return {
    ms,
    year: j.getUTCFullYear(), month: j.getUTCMonth() + 1, day: j.getUTCDate(),
    hh, mm, ss,
    hours: hh + mm / 60 + ss / 3600,
    tod: (hh + mm / 60 + ss / 3600) / 24,                    // 0 = JST midnight
    dayOfYear: Math.floor((j.getTime() - startOfYear) / DAY_MS) + 1,
    aincradDay: Math.floor((ms - AINCRAD_LAUNCH_MS) / DAY_MS) + 1,
    iso: `${j.getUTCFullYear()}-${String(j.getUTCMonth() + 1).padStart(2, '0')}-${String(j.getUTCDate()).padStart(2, '0')} ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')} JST`,
    moonPhase: moon.phase,                                   // 0 new · 0.25 first quarter · 0.5 full
    moonIllumination: moon.illumination
  };
}

/** ms of a JST wall-clock moment. */
export function jstToMs(year, month, day, hour = 0, minute = 0) {
  return Date.UTC(year, month - 1, day, hour, minute) - OBSERVER.tzHours * 3600000;
}
/** ms of JST midnight starting the day that contains `ms`. */
export function jstMidnight(ms) {
  const off = OBSERVER.tzHours * 3600000;
  return Math.floor((ms + off) / DAY_MS) * DAY_MS - off;
}

/**
 * The one clock of the tower. By default it IS real time (every floor agrees without
 * talking to each other). Demos and dev tools may preview a moment or speed it up.
 */
export class AincradClock {
  constructor({ nowMs = Date.now } = {}) {
    this._nowMs = nowMs;
    this.speed = 1;          // preview speed multiplier
    this.following = true;   // true = real time
    this.ms = nowMs();
  }
  tick(dtSec) {
    if (this.following) this.ms = this._nowMs();
    else this.ms += dtSec * 1000 * this.speed;
    return this.ms;
  }
  sync() { this.following = true; this.speed = 1; return this.tick(0); }
  setMs(ms) { this.following = false; this.ms = ms; }
  /** Keep the JST date, set the JST hour (0–24). */
  setHours(h) { this.following = false; this.ms = jstMidnight(this.ms) + clamp(h, 0, 24) * 3600000; }
  setDate(year, month, day) { const h = describeTime(this.ms).hours; this.setMs(jstToMs(year, month, day) + h * 3600000); }
  setSpeed(mult) { this.following = false; this.speed = mult; }
  get time() { return describeTime(this.ms); }
}

// ─── Sun and moon (real, low precision: ~0.01° sun, ~0.3° moon) ───────────────
export function obliquityDeg(ms) { return 23.439 - 0.0000004 * daysJ2000(ms); }
function eclipticToEq(lonDeg, latDeg, epsDeg) {
  const l = lonDeg * D2R, b = latDeg * D2R, e = epsDeg * D2R;
  const x = Math.cos(b) * Math.cos(l), y = Math.cos(b) * Math.sin(l), z = Math.sin(b);
  return [x, y * Math.cos(e) - z * Math.sin(e), y * Math.sin(e) + z * Math.cos(e)];
}
export function sunEclipticLonDeg(ms) {
  const n = daysJ2000(ms);
  const L = 280.460 + 0.9856474 * n;
  const g = (357.528 + 0.9856003 * n) * D2R;
  return mod360(L + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g));
}
/** Moon ecliptic longitude/latitude: main terms of the lunar theory (Meeus ch. 47, truncated). */
export function moonEcliptic(ms) {
  const n = daysJ2000(ms);
  const Lp = 218.316 + 13.176396 * n;
  const Mp = (134.963 + 13.064993 * n) * D2R;
  const M = (357.529 + 0.98560028 * n) * D2R;
  const D = (297.850 + 12.190749 * n) * D2R;
  const F = (93.272 + 13.229350 * n) * D2R;
  const lon = Lp + 6.289 * Math.sin(Mp) + 1.274 * Math.sin(2 * D - Mp) + 0.658 * Math.sin(2 * D)
    + 0.214 * Math.sin(2 * Mp) - 0.186 * Math.sin(M) - 0.114 * Math.sin(2 * F);
  const lat = 5.128 * Math.sin(F) + 0.281 * Math.sin(Mp + F) + 0.278 * Math.sin(Mp - F);
  return { lonDeg: mod360(lon), latDeg: lat };
}
export function moonPhaseAt(ms) {
  const elong = mod360(moonEcliptic(ms).lonDeg - sunEclipticLonDeg(ms));
  return { phase: elong / 360, illumination: 0.5 * (1 - Math.cos(elong * D2R)) };
}
/** Greenwich mean sidereal time, degrees. */
export function gmstDeg(ms) { return mod360(280.46061837 + 360.98564736629 * daysJ2000(ms)); }
export function lstDeg(ms) { return mod360(gmstDeg(ms) + OBSERVER.lonDeg); }

/**
 * Matrix (column-major 3×3) taking an equatorial unit vector to a three.js world
 * direction at the tower, for moment `ms`. Sun, moon and stars all go through it.
 */
export function celestialMatrix(ms, latDeg = OBSERVER.latDeg) {
  const lst = lstDeg(ms) * D2R;
  const cL = Math.cos(lst), sL = Math.sin(lst);
  const p = latDeg * D2R, cp = Math.cos(p), sp = Math.sin(p);
  // rows: X(east) = [-sL, cL, 0], Y(up) = [cp·cL, cp·sL, sp], Z(south) = [sp·cL, sp·sL, -cp]
  return [-sL, cp * cL, sp * cL, cL, cp * sL, sp * sL, 0, sp, -cp];
}
export function eqToWorld(ms, eq) { return mul3(celestialMatrix(ms), eq); }

export function sunState(ms) {
  const eq = eclipticToEq(sunEclipticLonDeg(ms), 0, obliquityDeg(ms));
  const dir = eqToWorld(ms, eq);
  return { eq, dir, ...dirToAzEl(dir), ...vecToRaDec(eq) };
}
/**
 * Moon state. `forcePhase` (0..1, dome only) puts the moon at that elongation from the
 * sun (keeping its real latitude), so the lit side stays physically right.
 */
export function moonState(ms, forcePhase = null) {
  const m = moonEcliptic(ms);
  let lon = m.lonDeg, phase;
  if (forcePhase != null) { lon = sunEclipticLonDeg(ms) + 360 * frac(forcePhase); phase = frac(forcePhase); }
  else phase = moonPhaseAt(ms).phase;
  const eq = eclipticToEq(lon, m.latDeg, obliquityDeg(ms));
  const dir = eqToWorld(ms, eq);
  return { eq, dir, ...dirToAzEl(dir), phase, illumination: 0.5 * (1 - Math.cos(TAU * phase)) };
}

// ─── The star field: real catalogue, turned into "another world's sky" ────────
/**
 * Fixed tower-wide transform of the real catalogue (rotation + mirror), chosen so that:
 *   1. a bright, deep-red real star sits on the north celestial pole — Floor 80's 紅玉星
 *      (its constellation draft). Chosen: HR 6134 (Antares, V 0.96, B−V 1.83). It never moves; from the
 *      tower it stands due north at 35° elevation.
 *   2. a real four-star asterism with an empty interior culminates due south at about
 *      31° at 21:00 JST on the tower's anniversary (11-06) — Floor 80's 空白名板.
 *      Chosen: HR 8781, 8775, 15, 39 (the Great Square). Its transformed declination is
 *      −24°, i.e. 31° high at culmination from 35° N.
 *   3. a mirror, so familiar asterisms come out reversed and in unfamiliar places.
 *      With Antares at the pole, Earth's Orion lands near the hidden south pole.
 * Anchor coordinates are J2000 (BSC5); precession is ignored (≈0.36° since 2000).
 */
export const SKY_TRANSFORM_SPEC = Object.freeze({
  poleStar: { hr: 6134, raDeg: 247.3519, decDeg: -26.4320 },
  referenceAsterism: [
    { hr: 8781, raDeg: 346.1902, decDeg: 15.2053 },
    { hr: 8775, raDeg: 345.9436, decDeg: 28.0828 },
    { hr: 15, raDeg: 2.0969, decDeg: 29.0905 },
    { hr: 39, raDeg: 3.3090, decDeg: 15.1836 }
  ],
  referenceCulmination: { month: 11, day: 6, hour: 21, minute: 0, year: 2022 },
  mirror: true
});

function buildSkyTransform(spec) {
  const p = raDecToVec(spec.poleStar.raDeg, spec.poleStar.decDeg);
  const e1 = norm(cross([0, 0, 1], p));
  const e2 = cross(p, e1);
  const A = matFromRows(e1, e2, p);                         // pole star → +z
  const M = spec.mirror ? [1, 0, 0, 0, -1, 0, 0, 0, 1] : [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const MA = matMul(M, A);
  let c = [0, 0, 0];
  for (const s of spec.referenceAsterism) { const v = raDecToVec(s.raDeg, s.decDeg); c = [c[0] + v[0], c[1] + v[1], c[2] + v[2]]; }
  const cm = mul3(MA, norm(c));
  const rc = spec.referenceCulmination;
  const target = lstDeg(jstToMs(rc.year, rc.month, rc.day, rc.hour, rc.minute)) * D2R; // RA on the meridian then
  const th = target - Math.atan2(cm[1], cm[0]);
  const R = [Math.cos(th), Math.sin(th), 0, -Math.sin(th), Math.cos(th), 0, 0, 0, 1];
  return matMul(R, MA);
}
/** Real J2000 equatorial → tower equatorial. Apply to stars, the Milky Way frame and asterisms. */
export const SKY_TRANSFORM = Object.freeze(buildSkyTransform(SKY_TRANSFORM_SPEC));
export const IDENTITY3 = Object.freeze([1, 0, 0, 0, 1, 0, 0, 0, 1]);
/** 'aincrad' (default) or 'earth' (the untouched real sky, for comparison). */
export function skyTransformFor(mode = 'aincrad') { return mode === 'earth' ? IDENTITY3 : SKY_TRANSFORM; }

/** Real galactic north pole and centre (J2000), before the transform. */
export const GALACTIC_POLE = { raDeg: 192.859, decDeg: 27.128 };
export const GALACTIC_CENTER = { raDeg: 266.405, decDeg: -28.936 };

/** B−V colour index → black-body temperature (Ballesteros 2012). */
export function bvToKelvin(bv) { return 4600 * (1 / (0.92 * bv + 1.7) + 1 / (0.92 * bv + 0.62)); }
/** Kelvin → linear RGB (Tanner Helland fit, then sRGB → linear), max channel = 1. */
export function kelvinToLinearRGB(k) {
  const t = k / 100;
  let r, g, b;
  if (t <= 66) { r = 255; g = 99.4708025861 * Math.log(t) - 161.1195681661; b = t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307; }
  else { r = 329.698727446 * Math.pow(t - 60, -0.1332047592); g = 288.1221695283 * Math.pow(t - 60, -0.0755148492); b = 255; }
  const lin = (c) => { const x = clamp(c, 0, 255) / 255; return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); };
  const out = [lin(r), lin(g), lin(b)];
  const m = Math.max(...out);
  return out.map((c) => c / m);
}
/** Linear HDR brightness of a star of magnitude m (m 6.5 → 0.05, m 0 → 4.5). */
export function starLuminance(m) { return 0.05 * Math.pow(10, -0.3 * (m - 6.5)); }
/** Point size in px at 720p (never below 1.6 px: faint stars dim, they don't shrink). */
export function starSizePx(m) { return clamp(1.6 + 0.55 * (4.5 - m), 1.6, 4.8); }

/**
 * Binary star file (docs/shared/sky/data/bsc5.bin), little-endian:
 *   'BSC1' · uint32 count · count × { uint16 HR · uint16 RA·65536/360 · int16 Dec·32767/90 ·
 *                                     int16 V·100 · int16 (B−V)·1000 (−32768 = unknown) }
 * Real, untransformed J2000 data. See CREDITS.md.
 */
export function parseStarFile(buffer) {
  const dv = new DataView(buffer);
  const magic = String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3));
  if (magic !== 'BSC1') throw new Error(`star file: bad magic "${magic}"`);
  const n = dv.getUint32(4, true);
  const hr = new Uint16Array(n), ra = new Float32Array(n), dec = new Float32Array(n), mag = new Float32Array(n), bv = new Float32Array(n);
  for (let i = 0, o = 8; i < n; i++, o += 10) {
    hr[i] = dv.getUint16(o, true);
    ra[i] = (dv.getUint16(o + 2, true) * 360) / 65536;
    dec[i] = (dv.getInt16(o + 4, true) * 90) / 32767;
    mag[i] = dv.getInt16(o + 6, true) / 100;
    const b = dv.getInt16(o + 8, true);
    bv[i] = b === -32768 ? NaN : b / 1000;
  }
  return { source: 'BSC5', count: n, hr, ra, dec, mag, bv };
}

let rawCatalog = null;
/** Load the real catalogue once (browser or Node 18+). Falls back to null on failure. */
export async function loadStarCatalog(url) {
  if (rawCatalog) return rawCatalog;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    rawCatalog = parseStarFile(await res.arrayBuffer());
  } catch (e) {
    if (typeof console !== 'undefined') console.warn('[sky] star catalogue unavailable, using the procedural fallback:', e.message);
    rawCatalog = null;
  }
  return rawCatalog;
}
export function setStarCatalog(raw) { rawCatalog = raw; }

/** Deterministic stand-in with real-sky statistics, used only if the data file is missing. */
export function proceduralCatalog({ seed = 0xa1c2ad00, count = 4000 } = {}) {
  const rng = mulberry32(seed);
  const hr = new Uint16Array(count), ra = new Float32Array(count), dec = new Float32Array(count), mag = new Float32Array(count), bv = new Float32Array(count);
  const a = Math.pow(10, -0.5), b = Math.pow(10, 3.25);
  for (let i = 0; i < count; i++) {
    hr[i] = 0;
    ra[i] = 360 * rng();
    dec[i] = Math.asin(2 * rng() - 1) * R2D;
    mag[i] = 2 * Math.log10(a + rng() * (b - a));
    bv[i] = clamp(0.62 + 0.38 * gaussian(rng), -0.3, 1.85);
  }
  return { source: 'procedural', count, hr, ra, dec, mag, bv };
}

const catalogCache = new Map();
/**
 * The tower star catalogue, ready to draw: positions are TOWER equatorial unit vectors
 * (transform applied) — rotate them with celestialMatrix(ms) like the sun and moon.
 * @param {{mode?: 'aincrad'|'earth'}} o
 */
export function getStarCatalog({ mode = 'aincrad' } = {}) {
  const raw = rawCatalog || proceduralCatalog();
  const key = `${raw.source}:${raw.count}:${mode}`;
  if (catalogCache.has(key)) return catalogCache.get(key);
  const T = skyTransformFor(mode);
  const n = raw.count;
  const pos = new Float32Array(n * 3), rgb = new Float32Array(n * 3), twinkle = new Float32Array(n * 2);
  const byHr = new Map();
  for (let i = 0; i < n; i++) {
    const v = mul3(T, raDecToVec(raw.ra[i], raw.dec[i]));
    pos.set(v, i * 3);
    const b = Number.isNaN(raw.bv[i]) ? 0.6 : raw.bv[i];
    const col = kelvinToLinearRGB(bvToKelvin(clamp(b, -0.4, 2.0)));
    const sat = raw.mag[i] < 2.5 ? 0.7 : 0.35;             // the eye sees little colour in faint stars
    for (let k = 0; k < 3; k++) rgb[i * 3 + k] = 1 + (col[k] - 1) * sat;
    twinkle[i * 2] = 2.0 + 3.5 * hash01(i, 1);
    twinkle[i * 2 + 1] = TAU * hash01(i, 2);
    if (raw.hr[i]) byHr.set(raw.hr[i], i);
  }
  const cat = { source: raw.source, mode, count: n, total: n, pos, mag: raw.mag, bv: raw.bv, hr: raw.hr, rgb, twinkle, byHr, transform: T };
  catalogCache.set(key, cat);
  return cat;
}

/** Index of a star by Bright Star (HR) number, or −1. */
export function starIndexByHr(cat, hr) { return cat.byHr.has(hr) ? cat.byHr.get(hr) : -1; }

/** Everything about one catalogue star at a moment: tower RA/Dec, az/el, magnitude, colour. */
export function starInfo(cat, hr, ms = null) {
  const i = starIndexByHr(cat, hr);
  if (i < 0) return null;
  const eq = [cat.pos[i * 3], cat.pos[i * 3 + 1], cat.pos[i * 3 + 2]];
  const out = { hr, index: i, mag: cat.mag[i], bv: cat.bv[i], eq, ...vecToRaDec(eq) };
  if (ms != null) Object.assign(out, dirToAzEl(eqToWorld(ms, eq)));
  return out;
}

/** Stars within `radiusDeg` of a tower-equatorial direction, brightest first. For picking constellation stars. */
export function starsNear(cat, eq, radiusDeg, maxMag = 4.5) {
  const c = Math.cos(radiusDeg * D2R), out = [];
  for (let i = 0; i < cat.count; i++) {
    if (cat.mag[i] > maxMag) continue;
    const d = cat.pos[i * 3] * eq[0] + cat.pos[i * 3 + 1] * eq[1] + cat.pos[i * 3 + 2] * eq[2];
    if (d >= c) out.push({ hr: cat.hr[i], index: i, mag: cat.mag[i], bv: cat.bv[i], distDeg: Math.acos(clamp(d, -1, 1)) * R2D });
  }
  return out.sort((a, b) => a.mag - b.mag);
}

/**
 * A constellation = shared positions (real catalogue stars, by HR number) + a floor's own
 * names, lines and lore. The sky only needs the HR numbers and the lines.
 *   { id, floor, name: {zh, en}, stars: [{ hr, name }], lines: [[0,1], …] }
 * Returns the definition with resolved indices and tower-equatorial positions, or the
 * list of HR numbers it could not find.
 */
export function resolveConstellation(cat, def) {
  const missing = [];
  const stars = def.stars.map((s) => {
    const info = starInfo(cat, s.hr);
    if (!info) missing.push(s.hr);
    return { ...s, ...(info || {}) };
  });
  return { ...def, stars, missing, ok: missing.length === 0 };
}
/** az/el of every star of a resolved constellation at moment `ms`. */
export function constellationAltAz(con, ms) {
  const C = celestialMatrix(ms);
  return con.stars.map((s) => (s.eq ? { name: s.name, hr: s.hr, ...dirToAzEl(mul3(C, s.eq)) } : null));
}
/** Next upper culmination (due south crossing) of a tower-equatorial direction after `ms`. */
export function nextCulminationMs(eq, ms) {
  const ra = vecToRaDec(eq).raDeg;
  const ha = mod360(lstDeg(ms) - ra);                     // hour angle now, degrees west
  return ms + ((360 - ha) % 360) / 360.98564736629 * DAY_MS;
}

/** Simple statistics of the catalogue (counts per magnitude; nearest-neighbour ratio). */
export function starStats(cat = getStarCatalog(), maxMag = 99) {
  const idx = [];
  for (let i = 0; i < cat.count; i++) if (cat.mag[i] <= maxMag) idx.push(i);
  const P = cat.pos;
  let sumNN = 0;
  for (const i of idx) {
    let best = -2;
    for (const j of idx) {
      if (j === i) continue;
      const d = P[i * 3] * P[j * 3] + P[i * 3 + 1] * P[j * 3 + 1] + P[i * 3 + 2] * P[j * 3 + 2];
      if (d > best) best = d;
    }
    sumNN += Math.acos(clamp(best, -1, 1));
  }
  const n = idx.length;
  const perMagnitude = {};
  for (const i of idx) { const m = Math.floor(cat.mag[i]); perMagnitude[m] = (perMagnitude[m] || 0) + 1; }
  return { source: cat.source, n, clarkEvansR: +(sumNN / n / (0.5 / Math.sqrt(n / (4 * Math.PI)))).toFixed(4), perMagnitude };
}

// ─── Meteor showers (shared tower-wide events) ────────────────────────────────
/**
 * Annual showers (IMO working list, rounded). Radiants are real-sky J2000 directions in
 * the Earth frame (they come from Earth's orbit, not from the stars), so they are NOT
 * turned with the star field. Peak = solar longitude, so the dates follow the real year.
 */
export const METEOR_SHOWERS = Object.freeze([
  { id: 'QUA', zh: '一月流星雨', peakSolLon: 283.15, widthDeg: 0.6, zhr: 110, raDeg: 230, decDeg: 49, speed: 41 },
  { id: 'LYR', zh: '四月流星雨', peakSolLon: 32.32, widthDeg: 1.0, zhr: 18, raDeg: 271, decDeg: 34, speed: 49 },
  { id: 'ETA', zh: '五月流星雨', peakSolLon: 45.5, widthDeg: 5.0, zhr: 50, raDeg: 338, decDeg: -1, speed: 66 },
  { id: 'PER', zh: '八月流星雨', peakSolLon: 140.0, widthDeg: 2.5, zhr: 100, raDeg: 48, decDeg: 58, speed: 59 },
  { id: 'ORI', zh: '十月流星雨', peakSolLon: 208.0, widthDeg: 3.0, zhr: 20, raDeg: 95, decDeg: 16, speed: 66 },
  { id: 'LEO', zh: '十一月流星雨', peakSolLon: 235.27, widthDeg: 1.0, zhr: 15, raDeg: 152, decDeg: 22, speed: 71 },
  { id: 'GEM', zh: '十二月流星雨', peakSolLon: 262.2, widthDeg: 1.2, zhr: 150, raDeg: 112, decDeg: 33, speed: 35 },
  { id: 'URS', zh: '冬至流星雨', peakSolLon: 270.7, widthDeg: 0.8, zhr: 10, raDeg: 217, decDeg: 76, speed: 33 }
]);
export const SPORADIC_RATE_PER_HOUR = 6;

/** Active showers and their hourly rate at `ms` (Gaussian in solar longitude around the peak). */
export function meteorActivity(ms) {
  const sl = sunEclipticLonDeg(ms);
  const active = [];
  for (const s of METEOR_SHOWERS) {
    let d = Math.abs(sl - s.peakSolLon); if (d > 180) d = 360 - d;
    const rate = s.zhr * Math.exp(-0.5 * (d / s.widthDeg) ** 2);
    if (rate > 0.5) active.push({ ...s, rate });
  }
  return active;
}

/**
 * Meteors whose flight overlaps [ms0, ms1]. Deterministic: every floor computes the same
 * meteors at the same moment, without talking to anything. `rateScale` is for previews only.
 * Each meteor: { id, shower, startMs, durationMs, from (equatorial), to (equatorial), mag }.
 */
export function meteorsBetween(ms0, ms1, { rateScale = 1 } = {}) {
  const SLOT = 1000;
  const active = meteorActivity(ms0);
  const sources = [{ id: 'SPO', rate: SPORADIC_RATE_PER_HOUR }, ...active];
  const out = [];
  for (let slot = Math.floor((ms0 - 2500) / SLOT); slot <= Math.floor(ms1 / SLOT); slot++) {
    sources.forEach((src, k) => {
      // visible rate ≈ ZHR × 0.5 for a typical sky (radiant height, limiting magnitude);
      // up to 8 meteors per one-second slot per source
      const p = Math.min(1, (src.rate * 0.5 * rateScale) / 3600 / 8);
      for (let e = 0; e < 8; e++) {
      if (hash01(slot * 8 + e, 101 + k) >= p) continue;
      const r = (j) => hash01((slot * 8 + e) * 31 + k, j);
      const startMs = slot * SLOT + r(1) * SLOT;
      const durationMs = 250 + r(2) * 900;
      if (startMs + durationMs < ms0 || startMs > ms1) continue;
      let radiant;
      if (src.id === 'SPO') radiant = raDecToVec(360 * r(3), Math.asin(2 * r(4) - 1) * R2D);
      else radiant = raDecToVec(src.raDeg, src.decDeg);
      // start 10°–70° from the radiant, fly away from it 4°–22°
      const a1 = (10 + 60 * r(5)) * D2R, len = (4 + 18 * r(6)) * D2R, az = TAU * r(7);
      const t1 = norm(cross(Math.abs(radiant[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1], radiant));
      const t2 = cross(radiant, t1);
      const dirAt = (ang) => norm([
        radiant[0] * Math.cos(ang) + (t1[0] * Math.cos(az) + t2[0] * Math.sin(az)) * Math.sin(ang),
        radiant[1] * Math.cos(ang) + (t1[1] * Math.cos(az) + t2[1] * Math.sin(az)) * Math.sin(ang),
        radiant[2] * Math.cos(ang) + (t1[2] * Math.cos(az) + t2[2] * Math.sin(az)) * Math.sin(ang)
      ]);
      out.push({ id: `${slot}:${k}:${e}`, shower: src.id, startMs, durationMs, from: dirAt(a1), to: dirAt(a1 + len), mag: -1.5 + 5 * Math.pow(r(8), 0.6) });
      }
    });
  }
  return out;
}

// ─── Atmosphere (JS twin of the GLSL in sky-render.js, used for light & fog colour) ─
export const ATMOSPHERE = {
  earthRadius: 6360e3, atmosphereRadius: 6420e3,
  rayleigh: [5.802e-6, 13.558e-6, 33.1e-6], rayleighScale: 8000,
  mie: 3.996e-6, mieExtinction: 4.4e-6, mieScale: 1200, mieG: 0.76,
  ozone: [0.650e-6, 1.881e-6, 0.085e-6], sunIntensity: 20
};
function raySphere(ro, rd, r) {
  const b = dot(ro, rd), c = dot(ro, ro) - r * r, h = b * b - c;
  if (h < 0) return [-1, -1];
  const s = Math.sqrt(h);
  return [-b - s, -b + s];
}
export function sunTransmittance(sunDir, { altitude = 2000, turbidity = 1, rayleigh = 1, steps = 16 } = {}) {
  const A = ATMOSPHERE, ro = [0, A.earthRadius + altitude, 0];
  if (raySphere(ro, sunDir, A.earthRadius)[0] > 0) return [0, 0, 0];
  const ds = raySphere(ro, sunDir, A.atmosphereRadius)[1] / steps;
  let odR = 0, odM = 0, odO = 0;
  for (let i = 0; i < steps; i++) {
    const s = (i + 0.5) * ds, p = [ro[0] + sunDir[0] * s, ro[1] + sunDir[1] * s, ro[2] + sunDir[2] * s];
    const h = Math.hypot(...p) - A.earthRadius;
    odR += Math.exp(-h / A.rayleighScale) * ds; odM += Math.exp(-h / A.mieScale) * ds; odO += Math.max(0, 1 - Math.abs(h - 25000) / 15000) * ds;
  }
  return [0, 1, 2].map((k) => Math.exp(-(A.rayleigh[k] * rayleigh * odR + A.mieExtinction * turbidity * odM + A.ozone[k] * odO)));
}
export function skyRadiance(viewDir, sunDir, { altitude = 2000, turbidity = 1, rayleigh = 1, steps = 12, lightSteps = 6 } = {}) {
  const A = ATMOSPHERE, ro = [0, A.earthRadius + altitude, 0], rd = viewDir;
  let tMax = raySphere(ro, rd, A.atmosphereRadius)[1];
  const g = raySphere(ro, rd, A.earthRadius);
  if (g[0] > 0) tMax = g[0];
  const ds = tMax / steps, mu = dot(rd, sunDir), gg = A.mieG;
  const phR = (3 / (16 * Math.PI)) * (1 + mu * mu);
  const phM = (3 / (8 * Math.PI)) * ((1 - gg * gg) * (1 + mu * mu)) / ((2 + gg * gg) * Math.pow(1 + gg * gg - 2 * gg * mu, 1.5));
  let odR = 0, odM = 0, odO = 0;
  const sumR = [0, 0, 0], sumM = [0, 0, 0];
  for (let i = 0; i < steps; i++) {
    const s = (i + 0.5) * ds, p = [ro[0] + rd[0] * s, ro[1] + rd[1] * s, ro[2] + rd[2] * s];
    const h = Math.hypot(...p) - A.earthRadius;
    const hr = Math.exp(-h / A.rayleighScale) * ds, hm = Math.exp(-h / A.mieScale) * ds;
    odR += hr; odM += hm; odO += Math.max(0, 1 - Math.abs(h - 25000) / 15000) * ds;
    if (raySphere(p, sunDir, A.earthRadius)[0] > 0) continue;
    const dl = raySphere(p, sunDir, A.atmosphereRadius)[1] / lightSteps;
    let lR = 0, lM = 0, lO = 0;
    for (let j = 0; j < lightSteps; j++) {
      const sl = (j + 0.5) * dl, q = [p[0] + sunDir[0] * sl, p[1] + sunDir[1] * sl, p[2] + sunDir[2] * sl];
      const hl = Math.hypot(...q) - A.earthRadius;
      lR += Math.exp(-hl / A.rayleighScale) * dl; lM += Math.exp(-hl / A.mieScale) * dl; lO += Math.max(0, 1 - Math.abs(hl - 25000) / 15000) * dl;
    }
    for (let k = 0; k < 3; k++) {
      const att = Math.exp(-(A.rayleigh[k] * rayleigh * (odR + lR) + A.mieExtinction * turbidity * (odM + lM) + A.ozone[k] * (odO + lO)));
      sumR[k] += hr * att; sumM[k] += hm * att;
    }
  }
  return [0, 1, 2].map((k) => A.sunIntensity * (sumR[k] * A.rayleigh[k] * rayleigh * phR + sumM[k] * A.mie * turbidity * phM));
}

// ─── Tower geometry (only what the sky needs) ─────────────────────────────────
/** Strata Bible Acts (diameter in km at the first/last floor of each Act). */
export const ACTS = [
  { act: 'I', from: 1, to: 10, dFrom: 10.0, dTo: 9.1 }, { act: 'II', from: 11, to: 20, dFrom: 9.0, dTo: 8.1 },
  { act: 'III', from: 21, to: 30, dFrom: 8.0, dTo: 7.1 }, { act: 'IV', from: 31, to: 40, dFrom: 7.0, dTo: 6.1 },
  { act: 'V', from: 41, to: 50, dFrom: 6.0, dTo: 5.1 }, { act: 'VI', from: 51, to: 60, dFrom: 5.0, dTo: 4.1 },
  { act: 'VII', from: 61, to: 75, dFrom: 4.0, dTo: 2.6 }, { act: 'VIII', from: 76, to: 85, dFrom: 2.5, dTo: 1.8 },
  { act: 'IX', from: 86, to: 95, dFrom: 1.75, dTo: 1.3 }, { act: 'X', from: 96, to: 100, dFrom: 1.25, dTo: 1.0 }
];
export function actOf(floor) { const f = clamp(Math.round(floor), 1, 100); return ACTS.find((a) => f >= a.from && f <= a.to); }
/** Nominal floor radius (m), used only for the default dome area. Floors may declare their own. */
export function floorRadiusM(floor) {
  if (floor > 100 || floor < 1) return 0;
  const a = actOf(floor), t = a.to === a.from ? 0 : (floor - a.from) / (a.to - a.from);
  return ((a.dFrom + (a.dTo - a.dFrom) * t) * 1000) / 2;
}
/**
 * Nominal vertical spacing used ONLY to place the shared cloud layers relative to a floor.
 * Provisional. A secondary source (pixiv 百科, probably citing light novel vol. 2 〈朝露的少女〉,
 * not checked against the book) puts the canon outer pillars at about 100 m; but the floors'
 * environment.yaml dome heights are 120–420 m, which does not match 100 m. Floor-to-floor
 * height is outside this proposal; change only this constant once it is decided.
 */
export const NOMINAL_FLOOR_STEP_M = 100;
export const TOWER_BASE_ALTITUDE_M = 1000;
export function floorAltitudeM(floor) { return TOWER_BASE_ALTITUDE_M + (floor - 1) * NOMINAL_FLOOR_STEP_M; }
/**
 * The edge view, the same for every floor: the high cloud deck between Floors 75 and 76,
 * the cloud sea under Floor 1, the void below. The deck's position comes from upstream
 * lore/STRATA_BIBLE.md Act VIII (from Floor 76 the tower "breaks through the clouds"),
 * not from the original novels.
 */
export const HIGH_DECK_BETWEEN = 75.5;
export const LOW_SEA_BETWEEN = 0.3;
export function edgeView(floor) {
  return {
    highDeckY: (HIGH_DECK_BETWEEN - floor) * NOMINAL_FLOOR_STEP_M,
    lowSeaY: (LOW_SEA_BETWEEN - floor) * NOMINAL_FLOOR_STEP_M - 1500,
    aboveHighDeck: floor > HIGH_DECK_BETWEEN,
    altitudeM: floorAltitudeM(floor)
  };
}

// ─── Floor presets ────────────────────────────────────────────────────────────
export const PRESET_DEFAULTS = Object.freeze({
  id: 'default',
  floor: 1,
  name: { zh: '預設天幕', en: 'Default dome' },
  time: { lock: null, offsetHours: 0 },
  dome: {
    heightM: 380,            // environment.yaml sky_dome_ceiling_height_m (plane the areas live on)
    areas: null,             // null → one projection disk the size of the floor above (none on F100, which has no floor above)
    edgeFeatherM: 250,       // overrides fade out toward the open sky over this width: no seam
    seams: 0,                // projector panel seams (a look, e.g. Act VI 天穹人工光盤)
    lightingFrom: null       // 'dome' | 'real' | null (→ dome if any projection area)
  },
  atmosphere: { turbidity: 1.0, rayleigh: 1.0, exposure: 1.0, tint: '#ffffff', gradient: null },
  fog: { color: null, density: 0.00035, horizonHaze: 0.35 },
  clouds: { coverage: 0.35, density: 0.8, speed: 1.0, altitudeM: 1800, windDeg: 70, color: '#ffffff' },
  weather: { type: 'clear', intensity: 0 },
  stars: { brightness: 1.0, milkyWay: 1.0 },
  sun: { tint: '#ffffff', scale: 1.0, intensity: 1.0 },
  moon: { tint: '#ffffff', scale: 1.0, glow: 1.0, forcePhase: null },
  specials: { aurora: null },
  edge: { railing: true }
});

/** Dome lock hours (JST). */
export const LOCK_HOURS = { midnight: 0, dawn: 6.0, morning: 9, noon: 12, afternoon: 15, dusk: 17.5, night: 21 };

function isObj(v) { return v && typeof v === 'object' && !Array.isArray(v); }
export function deepMerge(base, over) {
  if (!isObj(over)) return over === undefined ? base : over;
  const out = { ...base };
  for (const k of Object.keys(over)) {
    if (k.startsWith('$')) continue;
    out[k] = isObj(base?.[k]) && isObj(over[k]) ? deepMerge(base[k], over[k]) : over[k];
  }
  return out;
}

/**
 * Fill defaults into a floor preset.
 * Dome areas live on the plane y = dome.heightM, in the floor's own map coordinates
 * ([x, z] with −z = north). Later areas paint over earlier ones:
 *   { shape: 'disk', center: [x, z], radiusM, show: 'projection' | 'blocked' }
 *   { shape: 'ring', center, innerM, outerM, show }
 *   { shape: 'rect', center, size: [w, d], rotationDeg, show }
 * 'projection' = the floor's artificial dome shows there; 'blocked' = physical structure
 * (drawn by the floor, not by the sky). Anywhere else = the open, real sky.
 * The open sky is the tower's: with no 'projection' area (only 'blocked', or []), time, atmosphere,
 * clouds, stars, sun, moon, specials, fog colour/haze and weather particles have no effect; only
 * dome.areas/heightM, fog.density, weather's extra fog density and edge still apply (p.hasProjection).
 */
export function resolvePreset(preset = {}) {
  const p = deepMerge(PRESET_DEFAULTS, preset);
  const act = actOf(p.floor);
  p.act = act.act;
  if (p.dome.areas == null) {
    // Floor 100 has no floor above to project onto, so it gets no default dome. What its sky
    // really is (open sky, a glass vault…) is for Floor 100's co-creation to decide via dome.areas.
    p.dome.areas = p.floor < 100 ? [{ shape: 'disk', center: [0, 0], radiusM: floorRadiusM(p.floor + 1), show: 'projection' }] : [];
  }
  p.dome.areas = p.dome.areas.map((a) => ({ center: [0, 0], rotationDeg: 0, ...a }));
  const anyProjection = p.dome.areas.some((a) => a.show === 'projection');
  if (p.dome.lightingFrom == null) p.dome.lightingFrom = anyProjection ? 'dome' : 'real';
  p.hasProjection = anyProjection;
  p.edge = { ...p.edge, ...edgeView(p.floor) };
  return p;
}

/** Light validation mirroring the JSON schema. Returns a list of human-readable errors. */
export function validatePreset(preset) {
  const errs = [];
  const num = (path, v, lo, hi) => {
    if (v == null) return;
    if (typeof v !== 'number' || Number.isNaN(v)) errs.push(`${path}: must be a number`);
    else if (v < lo || v > hi) errs.push(`${path}: ${v} outside [${lo}, ${hi}]`);
  };
  const hex = (path, v) => { if (v != null && !/^#[0-9a-fA-F]{6}$/.test(v)) errs.push(`${path}: must be #rrggbb`); };
  if (!isObj(preset)) return ['preset must be an object'];
  if (!Number.isInteger(preset.floor) || preset.floor < 1 || preset.floor > 100) errs.push('floor: required integer 1..100');
  const t = preset.time || {};
  if (t.lock != null && typeof t.lock !== 'number' && !(t.lock in LOCK_HOURS)) errs.push(`time.lock: unknown "${t.lock}"`);
  if (typeof t.lock === 'number') num('time.lock', t.lock, 0, 24);
  num('time.offsetHours', t.offsetHours, -12, 12);
  const d = preset.dome || {};
  num('dome.heightM', d.heightM, 20, 2000); num('dome.seams', d.seams, 0, 1); num('dome.edgeFeatherM', d.edgeFeatherM, 0, 5000);
  if (d.lightingFrom != null && !['dome', 'real'].includes(d.lightingFrom)) errs.push('dome.lightingFrom: dome | real');
  if (d.areas != null) {
    if (!Array.isArray(d.areas)) errs.push('dome.areas: must be an array');
    else {
      if (d.areas.length > 8) errs.push('dome.areas: at most 8');
      d.areas.forEach((a, i) => {
        if (!['disk', 'ring', 'rect'].includes(a.shape)) errs.push(`dome.areas[${i}].shape: disk | ring | rect`);
        if (!['projection', 'blocked'].includes(a.show)) errs.push(`dome.areas[${i}].show: projection | blocked`);
      });
    }
  }
  const c = preset.clouds || {};
  num('clouds.coverage', c.coverage, 0, 1); num('clouds.density', c.density, 0, 2); num('clouds.speed', c.speed, 0, 20); hex('clouds.color', c.color);
  const w = preset.weather || {};
  if (w.type != null && !['clear', 'rain', 'snow', 'fog'].includes(w.type)) errs.push('weather.type: clear | rain | snow | fog');
  num('weather.intensity', w.intensity, 0, 1);
  const f = preset.fog || {};
  hex('fog.color', f.color); num('fog.density', f.density, 0, 0.05);
  hex('moon.tint', preset.moon?.tint); hex('sun.tint', preset.sun?.tint); hex('atmosphere.tint', preset.atmosphere?.tint);
  const g = preset.atmosphere?.gradient;
  if (g) for (const k of ['day', 'dusk', 'night']) if (g[k]) { hex(`atmosphere.gradient.${k}.zenith`, g[k].zenith); hex(`atmosphere.gradient.${k}.horizon`, g[k].horizon); }
  const au = preset.specials?.aurora;
  if (au) { num('specials.aurora.intensity', au.intensity, 0, 3); hex('specials.aurora.colorA', au.colorA); hex('specials.aurora.colorB', au.colorB); }
  return errs;
}

/** Moment shown by a floor's dome (a locked dome pins the JST hour of the current day). */
export function domeMs(ms, preset) {
  const lock = preset?.time?.lock;
  const off = (preset?.time?.offsetHours || 0) * 3600000;
  if (lock == null) return ms + off;
  const h = typeof lock === 'number' ? lock : LOCK_HOURS[lock];
  return jstMidnight(ms) + h * 3600000 + off;
}

/**
 * Everything a floor needs for one moment, in plain numbers.
 * `real` = the one sky of the tower; `dome` = the same sky as this floor's projection
 * shows it (identical unless the floor locks or shifts its hour); `lit` lights the floor.
 */
export function skyState(ms, preset) {
  const p = preset.act ? preset : resolvePreset(preset);
  const dms = domeMs(ms, p);
  const real = { time: describeTime(ms), sun: sunState(ms), moon: moonState(ms), celestial: celestialMatrix(ms) };
  const sameMoment = dms === ms && p.moon.forcePhase == null;
  const dome = sameMoment ? real : { time: describeTime(dms), sun: sunState(dms), moon: moonState(dms, p.moon.forcePhase), celestial: celestialMatrix(dms) };
  const lit = p.dome.lightingFrom === 'dome' && p.hasProjection ? dome : real;
  return { preset: p, real, dome, lit, sameMoment, meteors: meteorActivity(ms) };
}
