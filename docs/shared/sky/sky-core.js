/**
 * SAO 100 Floors — Aincrad Shared Sky · Global Core（全塔共用天空：共用底座）
 *
 * Pure logic. No three.js, no DOM. Safe to import from a worker, Node or a test page.
 * Everything a floor needs to agree with every other floor lives here:
 *   - the Aincrad clock (one time for the whole tower)
 *   - sun / moon direction and moon phase (one sky for the whole tower)
 *   - the star catalog (fixed seed, power-law magnitudes, B−V colour, Milky Way band)
 *   - the edge model (what lies outside the rim: the same cloud decks and void for every floor)
 *   - floor geometry from lore/STRATA_BIBLE.md (diameter per Act, steel visibility)
 *   - preset defaults, merge and validation (mirrors sky-preset.schema.json)
 *
 * ── Coordinate convention (shared with every floor) ──────────────────────────
 *   map +y = north, azimuth measured clockwise from north (0° N, 90° E, 180° S, 270° W).
 *   three.js world: +X = east, +Y = up, −Z = north.   dir = [cosEl·sinAz, sinEl, −cosEl·cosAz]
 *   Floor origin: centre of the floor, y = 0 at the nominal ground level.
 *
 * No magic: every phenomenon here is either the real sky (seen past the rim) or the
 * artificial sky dome the system projects on the underside of the floor above.
 */

export const SKY_CORE_VERSION = '0.1.0';

// ─── Constants ────────────────────────────────────────────────────────────────
/** 2022-11-06 13:00 JST — the moment the tower's clock started. */
export const AINCRAD_EPOCH_MS = Date.UTC(2022, 10, 6, 4, 0, 0);
/** One Aincrad day lasts this many real minutes by default (Floor 20 dial uses 120). Open question. */
export const DEFAULT_DAY_MINUTES = 120;
export const YEAR_DAYS = 360;          // Aincrad days per year (seasons)
export const SYNODIC_DAYS = 29.5;      // new moon → new moon, in Aincrad days
export const NODAL_DAYS = 27.2;        // moon latitude wobble period
export const OBSERVER_LAT_DEG = 35;    // the tower's notional latitude
export const AXIAL_TILT_DEG = 23.44;
export const MOON_INCLINATION_DEG = 5.14;
export const MOON_PHASE_AT_EPOCH = 0.25; // first quarter on launch day
export const SUN_ANGULAR_RADIUS_DEG = 0.27;
export const MOON_ANGULAR_RADIUS_DEG = 0.26;

/** Real galactic north pole (J2000) and galactic centre, in equatorial coordinates. */
export const GALACTIC_POLE = { raDeg: 192.859, decDeg: 27.128 };
export const GALACTIC_CENTER = { raDeg: 266.405, decDeg: -28.936 };

const D2R = Math.PI / 180;
const R2D = 180 / Math.PI;
const TAU = Math.PI * 2;
const frac = (x) => x - Math.floor(x);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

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

export function splitmix32(seed) {
  let s = seed >>> 0;
  return function next() {
    s = (s + 0x9e3779b9) >>> 0;
    let z = s;
    z = Math.imul(z ^ (z >>> 16), 0x85ebca6b);
    z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35);
    return ((z ^ (z >>> 16)) >>> 0) / 4294967296;
  };
}

function gaussian(rng) {
  const u = Math.max(1e-12, rng());
  const v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v);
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

function eqVec(raRad, decRad) {
  const c = Math.cos(decRad);
  return [c * Math.cos(raRad), c * Math.sin(raRad), Math.sin(decRad)];
}

function eclipticToEquatorial(lonRad, latRad) {
  const e = AXIAL_TILT_DEG * D2R;
  const cb = Math.cos(latRad), sb = Math.sin(latRad);
  const x = cb * Math.cos(lonRad);
  const y = cb * Math.sin(lonRad);
  const z = sb;
  return [x, y * Math.cos(e) - z * Math.sin(e), y * Math.sin(e) + z * Math.cos(e)];
}

function mul3(m, v) {
  // m is column-major (three.js Matrix3.fromArray layout)
  return [
    m[0] * v[0] + m[3] * v[1] + m[6] * v[2],
    m[1] * v[0] + m[4] * v[1] + m[7] * v[2],
    m[2] * v[0] + m[5] * v[1] + m[8] * v[2]
  ];
}

// ─── The Aincrad clock ────────────────────────────────────────────────────────
/** Aincrad days since the epoch for a real timestamp. */
export function aincradDaysFromMs(ms, dayMinutes = DEFAULT_DAY_MINUTES) {
  return (ms - AINCRAD_EPOCH_MS) / (dayMinutes * 60000) + 13 / 24; // epoch is 13:00 local
}

/** Break absolute Aincrad days into the parts a floor cares about. */
export function describeTime(absDays) {
  const dayIndex = Math.floor(absDays);
  const tod = absDays - dayIndex;                       // 0 = midnight, 0.5 = noon
  const yearFrac = frac(absDays / YEAR_DAYS + 0.633);  // 0 = vernal equinox; day 0 = early November
  const moonPhase = frac(absDays / SYNODIC_DAYS + MOON_PHASE_AT_EPOCH);
  const hours = tod * 24;
  return {
    absDays,
    dayIndex,
    tod,
    hours,
    hh: Math.floor(hours),
    mm: Math.floor((hours % 1) * 60),
    yearFrac,
    year: Math.floor(absDays / YEAR_DAYS) + 1,
    dayOfYear: Math.floor(frac(absDays / YEAR_DAYS) * YEAR_DAYS) + 1,
    moonPhase,                                           // 0 new · 0.25 first quarter · 0.5 full
    moonIllumination: 0.5 * (1 - Math.cos(TAU * moonPhase))
  };
}

/**
 * The one clock of the tower. By default it follows real time (every floor agrees).
 * A demo or a cutscene may pause it, scrub it or speed it up locally.
 */
export class AincradClock {
  constructor({ dayMinutes = DEFAULT_DAY_MINUTES, nowMs = Date.now } = {}) {
    this.dayMinutes = dayMinutes;
    this._nowMs = nowMs;
    this.speed = 1;          // 1 = canonical speed; 0 = paused
    this.following = true;   // true = locked to the shared tower clock
    this.absDays = aincradDaysFromMs(nowMs(), dayMinutes);
  }
  /** Advance by real seconds. While following, re-reads the shared clock instead. */
  tick(dtSec) {
    if (this.following) this.absDays = aincradDaysFromMs(this._nowMs(), this.dayMinutes);
    else this.absDays += (dtSec * this.speed) / (this.dayMinutes * 60);
    return this.absDays;
  }
  sync() { this.following = true; this.speed = 1; return this.tick(0); }
  /** Set time of day (0..1) on the current Aincrad day and detach from the shared clock. */
  setTimeOfDay(tod) {
    this.following = false;
    this.absDays = Math.floor(this.absDays) + frac(tod);
  }
  setSpeed(mult) { this.following = false; this.speed = mult; }
  get time() { return describeTime(this.absDays); }
}

// ─── Celestial sphere ─────────────────────────────────────────────────────────
/** Mean sun ecliptic longitude for a year fraction (0 = vernal equinox). */
function sunLongitude(yearFrac) { return TAU * yearFrac; }

/**
 * Matrix (column-major 3×3, three.js Matrix3 layout) taking an equatorial unit vector
 * (x → RA 0h, y → RA 6h, z → north celestial pole) to a three.js world direction.
 * Stars, sun and moon all go through this one matrix, so they can never disagree.
 */
export function celestialMatrix(absDays, latDeg = OBSERVER_LAT_DEG) {
  const t = describeTime(absDays);
  const lst = TAU * (t.tod - 0.5) + sunLongitude(t.yearFrac); // local sidereal angle
  const cL = Math.cos(lst), sL = Math.sin(lst);
  const p = latDeg * D2R, cp = Math.cos(p), sp = Math.sin(p);
  // rows: X(east) = [-sL, cL, 0], Y(up) = [cp·cL, cp·sL, sp], Z(south) = [sp·cL, sp·sL, -cp]
  return [
    -sL, cp * cL, sp * cL,
    cL, cp * sL, sp * sL,
    0, sp, -cp
  ];
}

export function sunState(absDays, latDeg = OBSERVER_LAT_DEG) {
  const t = describeTime(absDays);
  const eq = eclipticToEquatorial(sunLongitude(t.yearFrac), 0);
  const dir = mul3(celestialMatrix(absDays, latDeg), eq);
  const { az, el } = dirToAzEl(dir);
  return { dir, az, el, declinationDeg: Math.asin(eq[2]) * R2D };
}

/**
 * Moon state. `forcePhase` (0..1) lets a floor's dome show e.g. a permanent full moon;
 * position is then derived from that phase so lighting on the disc stays physically right.
 */
export function moonState(absDays, latDeg = OBSERVER_LAT_DEG, forcePhase = null) {
  const t = describeTime(absDays);
  const phase = forcePhase == null ? t.moonPhase : frac(forcePhase);
  const lon = sunLongitude(t.yearFrac) + TAU * phase;
  const lat = MOON_INCLINATION_DEG * D2R * Math.sin(TAU * (absDays / NODAL_DAYS));
  const eq = eclipticToEquatorial(lon, lat);
  const dir = mul3(celestialMatrix(absDays, latDeg), eq);
  const { az, el } = dirToAzEl(dir);
  return { dir, az, el, phase, illumination: 0.5 * (1 - Math.cos(TAU * phase)) };
}

// ─── Atmosphere (JS twin of the GLSL in sky-render.js, used for light & fog colour) ─
export const ATMOSPHERE = {
  earthRadius: 6360e3,
  atmosphereRadius: 6420e3,
  rayleigh: [5.802e-6, 13.558e-6, 33.1e-6],
  rayleighScale: 8000,
  mie: 3.996e-6,
  mieExtinction: 4.4e-6,
  mieScale: 1200,
  mieG: 0.76,
  ozone: [0.650e-6, 1.881e-6, 0.085e-6],
  sunIntensity: 20
};

function raySphere(ro, rd, r) {
  const b = ro[0] * rd[0] + ro[1] * rd[1] + ro[2] * rd[2];
  const c = ro[0] * ro[0] + ro[1] * ro[1] + ro[2] * ro[2] - r * r;
  const h = b * b - c;
  if (h < 0) return [-1, -1];
  const s = Math.sqrt(h);
  return [-b - s, -b + s];
}

/** Optical-depth based transmittance of sunlight reaching an observer. */
export function sunTransmittance(sunDir, { altitude = 2000, turbidity = 1, rayleigh = 1, steps = 16 } = {}) {
  const A = ATMOSPHERE;
  const ro = [0, A.earthRadius + altitude, 0];
  const g = raySphere(ro, sunDir, A.earthRadius);
  if (g[0] > 0) return [0, 0, 0];
  const t1 = raySphere(ro, sunDir, A.atmosphereRadius)[1];
  const ds = t1 / steps;
  let odR = 0, odM = 0, odO = 0;
  for (let i = 0; i < steps; i++) {
    const s = (i + 0.5) * ds;
    const p = [ro[0] + sunDir[0] * s, ro[1] + sunDir[1] * s, ro[2] + sunDir[2] * s];
    const h = Math.hypot(p[0], p[1], p[2]) - A.earthRadius;
    odR += Math.exp(-h / A.rayleighScale) * ds;
    odM += Math.exp(-h / A.mieScale) * ds;
    odO += Math.max(0, 1 - Math.abs(h - 25000) / 15000) * ds;
  }
  return [0, 1, 2].map((k) => Math.exp(-(A.rayleigh[k] * rayleigh * odR + A.mieExtinction * turbidity * odM + A.ozone[k] * odO)));
}

/**
 * Single-scattering sky radiance for one view direction (Nishita-style).
 * Identical maths to `atmosphere()` in the GLSL, so CPU fog/light colours match the dome.
 */
export function skyRadiance(viewDir, sunDir, { altitude = 2000, turbidity = 1, rayleigh = 1, steps = 12, lightSteps = 6 } = {}) {
  const A = ATMOSPHERE;
  const ro = [0, A.earthRadius + altitude, 0];
  const rd = viewDir;
  let tMax = raySphere(ro, rd, A.atmosphereRadius)[1];
  const g = raySphere(ro, rd, A.earthRadius);
  if (g[0] > 0) tMax = g[0];
  const ds = tMax / steps;
  const mu = rd[0] * sunDir[0] + rd[1] * sunDir[1] + rd[2] * sunDir[2];
  const phR = (3 / (16 * Math.PI)) * (1 + mu * mu);
  const gg = A.mieG;
  const phM = (3 / (8 * Math.PI)) * ((1 - gg * gg) * (1 + mu * mu)) / ((2 + gg * gg) * Math.pow(1 + gg * gg - 2 * gg * mu, 1.5));
  let odR = 0, odM = 0, odO = 0;
  const sumR = [0, 0, 0], sumM = [0, 0, 0];
  for (let i = 0; i < steps; i++) {
    const s = (i + 0.5) * ds;
    const p = [ro[0] + rd[0] * s, ro[1] + rd[1] * s, ro[2] + rd[2] * s];
    const h = Math.hypot(p[0], p[1], p[2]) - A.earthRadius;
    const hr = Math.exp(-h / A.rayleighScale) * ds;
    const hm = Math.exp(-h / A.mieScale) * ds;
    odR += hr; odM += hm; odO += Math.max(0, 1 - Math.abs(h - 25000) / 15000) * ds;
    if (raySphere(p, sunDir, A.earthRadius)[0] > 0) continue;
    const tl = raySphere(p, sunDir, A.atmosphereRadius)[1];
    const dl = tl / lightSteps;
    let lR = 0, lM = 0, lO = 0;
    for (let j = 0; j < lightSteps; j++) {
      const sl = (j + 0.5) * dl;
      const q = [p[0] + sunDir[0] * sl, p[1] + sunDir[1] * sl, p[2] + sunDir[2] * sl];
      const hl = Math.hypot(q[0], q[1], q[2]) - A.earthRadius;
      lR += Math.exp(-hl / A.rayleighScale) * dl;
      lM += Math.exp(-hl / A.mieScale) * dl;
      lO += Math.max(0, 1 - Math.abs(hl - 25000) / 15000) * dl;
    }
    for (let k = 0; k < 3; k++) {
      const tau = A.rayleigh[k] * rayleigh * (odR + lR) + A.mieExtinction * turbidity * (odM + lM) + A.ozone[k] * (odO + lO);
      const att = Math.exp(-tau);
      sumR[k] += hr * att;
      sumM[k] += hm * att;
    }
  }
  return [0, 1, 2].map((k) => A.sunIntensity * (sumR[k] * A.rayleigh[k] * rayleigh * phR + sumM[k] * A.mie * turbidity * phM));
}

// ─── Star catalog ─────────────────────────────────────────────────────────────
export const STAR_SEED = 0xa1c2ad00;

/** B−V colour index → black-body temperature (Ballesteros 2012). */
export function bvToKelvin(bv) {
  return 4600 * (1 / (0.92 * bv + 1.7) + 1 / (0.92 * bv + 0.62));
}

/** Kelvin → linear RGB (Tanner Helland fit, then sRGB → linear). */
export function kelvinToLinearRGB(k) {
  const t = k / 100;
  let r, g, b;
  if (t <= 66) {
    r = 255;
    g = 99.4708025861 * Math.log(t) - 161.1195681661;
    b = t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  } else {
    r = 329.698727446 * Math.pow(t - 60, -0.1332047592);
    g = 288.1221695283 * Math.pow(t - 60, -0.0755148492);
    b = 255;
  }
  const lin = (c) => {
    const x = clamp(c, 0, 255) / 255;
    return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
  };
  const out = [lin(r), lin(g), lin(b)];
  const m = Math.max(out[0], out[1], out[2]);
  return out.map((c) => c / m);
}

let catalogCache = null;

/**
 * The tower-wide star catalog. Positions are equatorial unit vectors (rotate them with
 * celestialMatrix). Deterministic: same seed → same sky on every floor, every machine.
 *
 *   main stars: uniform on the sphere, magnitude pdf ∝ 10^(0.5m) on [−1.0, 6.5]
 *   band stars: Milky Way, Gaussian (σ 6°) about the galactic plane, denser toward the centre
 *
 * Returned arrays: pos (xyz), mag, bv, rgb (linear, saturation already reduced for faint
 * stars), twinkle (ω rad/s, φ), band flag.
 */
export function getStarCatalog({ seed = STAR_SEED, count = 2600, bandCount = 1400 } = {}) {
  const key = `${seed}:${count}:${bandCount}`;
  if (catalogCache && catalogCache.key === key) return catalogCache;
  const rng = mulberry32(seed);
  const total = count + bandCount;
  const pos = new Float32Array(total * 3);
  const mag = new Float32Array(total);
  const bv = new Float32Array(total);
  const rgb = new Float32Array(total * 3);
  const twinkle = new Float32Array(total * 2);
  const band = new Uint8Array(total);

  const mMin = -1.0, mMax = 6.5;
  const a = Math.pow(10, 0.5 * mMin), b = Math.pow(10, 0.5 * mMax);
  const pole = eqVec(GALACTIC_POLE.raDeg * D2R, GALACTIC_POLE.decDeg * D2R);
  const gc = eqVec(GALACTIC_CENTER.raDeg * D2R, GALACTIC_CENTER.decDeg * D2R);
  // orthonormal frame on the galactic plane: e1 → galactic centre, e2 = pole × e1
  const e1 = gc;
  const e2 = [pole[1] * e1[2] - pole[2] * e1[1], pole[2] * e1[0] - pole[0] * e1[2], pole[0] * e1[1] - pole[1] * e1[0]];

  for (let i = 0; i < total; i++) {
    const isBand = i >= count;
    let x, y, z, m;
    if (!isBand) {
      const az = TAU * rng();
      z = 2 * rng() - 1;
      const r = Math.sqrt(1 - z * z);
      x = r * Math.cos(az); y = r * Math.sin(az);
      m = 2 * Math.log10(a + rng() * (b - a));
    } else {
      // longitude with a bulge toward the galactic centre (rejection sampling)
      let l;
      do { l = TAU * rng(); } while (rng() > (1 + 1.6 * Math.max(0, Math.cos(l)) ** 2) / 2.6);
      const latOff = gaussian(rng) * 6 * D2R * (1 + 0.6 * Math.max(0, Math.cos(l)));
      const cl = Math.cos(latOff), sl = Math.sin(latOff);
      x = cl * (Math.cos(l) * e1[0] + Math.sin(l) * e2[0]) + sl * pole[0];
      y = cl * (Math.cos(l) * e1[1] + Math.sin(l) * e2[1]) + sl * pole[1];
      z = cl * (Math.cos(l) * e1[2] + Math.sin(l) * e2[2]) + sl * pole[2];
      m = 5.5 + 1.5 * rng();
    }
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
    mag[i] = m;
    const c = clamp(0.62 + 0.38 * gaussian(rng), -0.3, 1.85);
    bv[i] = c;
    const col = kelvinToLinearRGB(bvToKelvin(c));
    const sat = m < 2.5 ? 0.6 : 0.3; // the eye sees almost no colour in faint stars
    for (let k = 0; k < 3; k++) rgb[i * 3 + k] = 1 + (col[k] - 1) * sat;
    twinkle[i * 2] = 2.0 + 3.5 * rng();
    twinkle[i * 2 + 1] = TAU * rng();
    band[i] = isBand ? 1 : 0;
  }
  catalogCache = { key, seed, count, bandCount, total, pos, mag, bv, rgb, twinkle, band };
  return catalogCache;
}

/** Linear HDR brightness of a star of magnitude m (m 6.5 → 0.05, m 0 → 4.5). */
export function starLuminance(m) { return 0.05 * Math.pow(10, -0.3 * (m - 6.5)); }
/** Point size in px at 720p (never below 1.6 px: faint stars dim, they don't shrink). */
export function starSizePx(m) { return clamp(1.6 + 0.55 * (4.5 - m), 1.6, 4.8); }

/**
 * Statistical checks on the main (non-band) stars, so nobody ever ships a lattice again.
 * Clark–Evans R ≈ 1 for Poisson; χ² over RA and z bins; counts per magnitude.
 */
export function starStats(cat = getStarCatalog()) {
  const n = cat.count;
  const P = cat.pos;
  let sumNN = 0;
  for (let i = 0; i < n; i++) {
    let best = -2;
    const xi = P[i * 3], yi = P[i * 3 + 1], zi = P[i * 3 + 2];
    for (let j = 0; j < n; j++) {
      if (j === i) continue;
      const d = xi * P[j * 3] + yi * P[j * 3 + 1] + zi * P[j * 3 + 2];
      if (d > best) best = d;
    }
    sumNN += Math.acos(clamp(best, -1, 1));
  }
  const density = n / (4 * Math.PI);
  const R = sumNN / n / (0.5 / Math.sqrt(density));
  const chi2 = (bins) => {
    const exp = n / bins.length;
    return bins.reduce((s, o) => s + ((o - exp) ** 2) / exp, 0);
  };
  const raBins = new Array(36).fill(0);
  const zBins = new Array(20).fill(0);
  const magBins = {};
  for (let i = 0; i < n; i++) {
    const ra = Math.atan2(P[i * 3 + 1], P[i * 3]);
    raBins[Math.min(35, Math.floor(((ra + Math.PI) / TAU) * 36))]++;
    zBins[Math.min(19, Math.floor(((P[i * 3 + 2] + 1) / 2) * 20))]++;
    const mb = Math.floor(cat.mag[i]);
    magBins[mb] = (magBins[mb] || 0) + 1;
  }
  return {
    n,
    clarkEvansR: +R.toFixed(4),
    chi2RA: +chi2(raBins).toFixed(2), chi2RA_dof: 35,
    chi2Z: +chi2(zBins).toFixed(2), chi2Z_dof: 19,
    perMagnitude: magBins
  };
}

// ─── Tower geometry from lore/STRATA_BIBLE.md ─────────────────────────────────
export const ACTS = [
  { act: 'I', from: 1, to: 10, dFrom: 10.0, dTo: 9.1, steel: 0.10 },
  { act: 'II', from: 11, to: 20, dFrom: 9.0, dTo: 8.1, steel: 0.20 },
  { act: 'III', from: 21, to: 30, dFrom: 8.0, dTo: 7.1, steel: 0.25 },
  { act: 'IV', from: 31, to: 40, dFrom: 7.0, dTo: 6.1, steel: 0.30 },
  { act: 'V', from: 41, to: 50, dFrom: 6.0, dTo: 5.1, steel: 0.35 },
  { act: 'VI', from: 51, to: 60, dFrom: 5.0, dTo: 4.1, steel: 0.50 },
  { act: 'VII', from: 61, to: 75, dFrom: 4.0, dTo: 2.6, steel: 0.65 },
  { act: 'VIII', from: 76, to: 85, dFrom: 2.5, dTo: 1.8, steel: 0.80 },
  { act: 'IX', from: 86, to: 95, dFrom: 1.75, dTo: 1.3, steel: 0.90 },
  { act: 'X', from: 96, to: 100, dFrom: 1.25, dTo: 1.0, steel: 1.00 }
];

export function actOf(floor) {
  const f = clamp(Math.round(floor), 1, 100);
  return ACTS.find((a) => f >= a.from && f <= a.to);
}

/** Floor radius in metres (piecewise linear inside each Act, per the Strata Bible table). */
export function floorRadiusM(floor) {
  if (floor < 1) return floorRadiusM(1) + (1 - floor) * 50;
  if (floor > 100) return 0;
  const a = actOf(floor);
  const t = a.to === a.from ? 0 : (floor - a.from) / (a.to - a.from);
  return ((a.dFrom + (a.dTo - a.dFrom) * t) * 1000) / 2;
}

/** Nominal altitude (m) of a floor's ground, for air density and the edge view. */
export const TOWER_BASE_ALTITUDE_M = 1000;
export const NOMINAL_FLOOR_STEP_M = 100;
export function floorAltitudeM(floor) { return TOWER_BASE_ALTITUDE_M + (floor - 1) * NOMINAL_FLOOR_STEP_M; }

/**
 * The edge model: what lies outside every floor's rim. Two shared cloud layers —
 *   the high deck between Floors 75 and 76 (Act VIII "breaks through the clouds"),
 *   the low cloud sea under Floor 1 — and the void below them.
 * Depths are expressed in the floor's own vertical step, so the stacked floors drawn
 * past the rim and the cloud layers line up for any ceiling height.
 */
export const HIGH_DECK_BETWEEN = 75.5;
export const LOW_SEA_BETWEEN = 0.3;
export function edgeView(floor, { stepM = 420 } = {}) {
  return {
    radiusM: floorRadiusM(floor),
    highDeckY: (HIGH_DECK_BETWEEN - floor) * stepM, // + above, − below this floor
    lowSeaY: (LOW_SEA_BETWEEN - floor) * stepM,
    aboveHighDeck: floor > HIGH_DECK_BETWEEN,
    altitudeM: floorAltitudeM(floor)
  };
}

// ─── Floor presets ────────────────────────────────────────────────────────────
/** Defaults for every field of sky-preset.schema.json. A floor preset only lists overrides. */
export const PRESET_DEFAULTS = Object.freeze({
  id: 'default',
  floor: 1,
  name: { zh: '預設天幕', en: 'Default dome' },
  time: { lock: null, offsetHours: 0 },
  dome: {
    ceiling: true,          // false only on Floor 100 (true sky, nothing above)
    heightM: 380,           // environment.yaml sky_dome_ceiling_height_m
    slabM: 40,              // thickness of the floor above
    projection: 1.0,        // 1 = full artificial sky, 0 = bare underside
    steel: null,            // visible structure on the underside (null → Act default × 0.35)
    seams: null,            // projector panel seams (null → from Act)
    lightingFrom: 'dome'    // 'dome' or 'real': which sun lights the floor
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

const LOCK_TOD = { midnight: 0.0, dawn: 0.26, morning: 0.36, noon: 0.5, afternoon: 0.62, dusk: 0.745, night: 0.88 };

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

/** Fill defaults (including Act-derived ones) into a floor preset. */
export function resolvePreset(preset = {}) {
  const p = deepMerge(PRESET_DEFAULTS, preset);
  const act = actOf(p.floor);
  if (p.dome.steel == null) p.dome.steel = +(act.steel * 0.35).toFixed(3);
  if (p.dome.seams == null) p.dome.seams = +clamp((act.steel - 0.2) * 0.8, 0, 0.6).toFixed(3);
  p.act = act.act;
  p.radiusM = floorRadiusM(p.floor);
  p.stepM = p.dome.heightM + p.dome.slabM;
  p.edge = { ...p.edge, ...edgeView(p.floor, { stepM: p.stepM }) };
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
  num('floor', preset.floor, 1, 100);
  if (!Number.isInteger(preset.floor)) errs.push('floor: required integer 1..100');
  const t = preset.time || {};
  if (t.lock != null && typeof t.lock !== 'number' && !(t.lock in LOCK_TOD)) errs.push(`time.lock: unknown "${t.lock}"`);
  if (typeof t.lock === 'number') num('time.lock', t.lock, 0, 1);
  num('time.offsetHours', t.offsetHours, -12, 12);
  const d = preset.dome || {};
  num('dome.heightM', d.heightM, 20, 2000); num('dome.projection', d.projection, 0, 1);
  num('dome.steel', d.steel, 0, 1); num('dome.seams', d.seams, 0, 1);
  if (d.lightingFrom != null && !['dome', 'real'].includes(d.lightingFrom)) errs.push('dome.lightingFrom: dome | real');
  const c = preset.clouds || {};
  num('clouds.coverage', c.coverage, 0, 1); num('clouds.density', c.density, 0, 2); num('clouds.speed', c.speed, 0, 20);
  hex('clouds.color', c.color);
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

/**
 * Time shown by a floor's dome. The real sky past the rim always uses the tower clock;
 * a locked dome (e.g. permanent night) keeps the tower's day and moon cycle but pins the hour.
 */
export function domeAbsDays(absDays, preset) {
  const lock = preset?.time?.lock;
  const off = (preset?.time?.offsetHours || 0) / 24;
  const day = Math.floor(absDays);
  if (lock == null) return absDays + off;
  const tod = typeof lock === 'number' ? lock : LOCK_TOD[lock];
  return day + tod + off;
}

/**
 * Everything a floor needs for one moment, in plain numbers.
 * `dome` = what the floor's projected sky shows; `real` = the true sky past the rim.
 */
export function skyState(absDays, preset) {
  const p = preset.act ? preset : resolvePreset(preset);
  const domeDays = domeAbsDays(absDays, p);
  const real = {
    time: describeTime(absDays),
    sun: sunState(absDays),
    moon: moonState(absDays),
    celestial: celestialMatrix(absDays)
  };
  const dome = {
    time: describeTime(domeDays),
    sun: sunState(domeDays),
    moon: moonState(domeDays, OBSERVER_LAT_DEG, p.moon.forcePhase),
    celestial: celestialMatrix(domeDays)
  };
  const lit = p.dome.ceiling && p.dome.lightingFrom !== 'real' ? dome : real;
  return { preset: p, real, dome, lit };
}
