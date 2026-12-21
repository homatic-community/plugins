// Moon and sun positions from truncated periodic series (the dominant terms of the standard lunar theory).
// Good to about 0.3 degrees and a few minutes in phase times, which is plenty for a dashboard card.

const RAD = Math.PI / 180;
const DAY = 86_400_000;
const sin = (d: number) => Math.sin(d * RAD);
const cos = (d: number) => Math.cos(d * RAD);
export const norm360 = (d: number) => ((d % 360) + 360) % 360;
export const wrap180 = (d: number) => { const x = norm360(d); return x > 180 ? x - 360 : x; };

export const julian = (ms: number) => ms / DAY + 2440587.5;
const centuries = (ms: number) => (julian(ms) - 2451545) / 36525;

export interface MoonPos { lon: number; lat: number; dist: number }

export function moonPos(ms: number): MoonPos {
  const T = centuries(ms);
  const Lm = 218.3164477 + 481267.88123421 * T;
  const D = 297.8501921 + 445267.1114034 * T;
  const M = 357.5291092 + 35999.0502909 * T;
  const Mm = 134.9633964 + 477198.8675055 * T;
  const F = 93.272095 + 483202.0175233 * T;
  const lon = Lm
    + 6.288774 * sin(Mm) + 1.274027 * sin(2 * D - Mm) + 0.658314 * sin(2 * D) + 0.213618 * sin(2 * Mm)
    - 0.185116 * sin(M) - 0.114332 * sin(2 * F) + 0.058793 * sin(2 * D - 2 * Mm) + 0.057066 * sin(2 * D - M - Mm)
    + 0.053322 * sin(2 * D + Mm) + 0.045758 * sin(2 * D - M) - 0.040923 * sin(M - Mm) - 0.03472 * sin(D)
    - 0.030383 * sin(M + Mm) + 0.015327 * sin(2 * D - 2 * F) - 0.012528 * sin(Mm + 2 * F) + 0.01098 * sin(Mm - 2 * F);
  const lat = 5.128122 * sin(F) + 0.280602 * sin(Mm + F) + 0.277693 * sin(Mm - F) + 0.173237 * sin(2 * D - F)
    + 0.055413 * sin(2 * D - Mm + F) + 0.046271 * sin(2 * D - Mm - F) + 0.032573 * sin(2 * D + F)
    + 0.017198 * sin(2 * Mm + F) + 0.009266 * sin(2 * D + Mm - F) + 0.008822 * sin(2 * Mm - F);
  const dist = 385000.56 - 20905.355 * cos(Mm) - 3699.111 * cos(2 * D - Mm) - 2955.968 * cos(2 * D) - 569.925 * cos(2 * Mm)
    + 48.888 * cos(M) - 3.149 * cos(2 * F) + 246.158 * cos(2 * D - 2 * Mm) - 152.138 * cos(2 * D - M - Mm)
    - 170.733 * cos(2 * D + Mm) - 204.586 * cos(2 * D - M) - 129.62 * cos(M - Mm) + 108.743 * cos(D) + 104.755 * cos(M + Mm);
  return { lon: norm360(lon), lat, dist };
}

export function sunLon(ms: number): number {
  const T = centuries(ms);
  const L0 = 280.46646 + 36000.76983 * T;
  const M = 357.52911 + 35999.05029 * T;
  return norm360(L0 + (1.914602 - 0.004817 * T) * sin(M) + 0.019993 * sin(2 * M) + 0.000289 * sin(3 * M));
}

/** Moon minus sun ecliptic longitude: 0 new, 90 first quarter, 180 full, 270 last quarter. */
export const elongation = (ms: number) => norm360(moonPos(ms).lon - sunLon(ms));
/** Lit fraction of the disc, 0 to 1. */
export const illumination = (ms: number) => (1 - cos(elongation(ms))) / 2;

/** Phase index 0 to 7: new, waxing crescent, first quarter, waxing gibbous, full, waning gibbous, last quarter, waning crescent. */
export const phaseIndex = (elong: number) => Math.floor(norm360(elong + 22.5) / 45) % 8;

const MEAN_RATE = 12.190749; // degrees of elongation per day

/** The time the elongation next (dir 1) or last (dir -1) equals `target` degrees, from `ms`. */
export function phaseTime(ms: number, target: number, dir: 1 | -1 = 1): number {
  const gap = dir === 1 ? norm360(target - elongation(ms)) : norm360(elongation(ms) - target);
  let t = ms + dir * (gap / MEAN_RATE) * DAY;
  for (let i = 0; i < 6; i++) t -= (wrap180(elongation(t) - target) / MEAN_RATE) * DAY;
  // Newton can land a little before the start when the target is just ahead; step once more cycle-wise.
  if (dir === 1 && t <= ms) t = phaseTime(ms + 3 * DAY, target, 1);
  if (dir === -1 && t >= ms) t = phaseTime(ms - 3 * DAY, target, -1);
  return t;
}

/** Days since the last new moon. */
export const moonAge = (ms: number) => (ms - phaseTime(ms, 0, -1)) / DAY;

export interface NextPhase { index: 0 | 2 | 4 | 6; at: number }
/** The next four principal phases (new, first quarter, full, last quarter) after `ms`, in time order. */
export function nextPhases(ms: number, count = 4): NextPhase[] {
  const out: NextPhase[] = [];
  let from = ms;
  while (out.length < count) {
    const cands = ([0, 2, 4, 6] as const).map((index) => ({ index, at: phaseTime(from, index * 45, 1) })).sort((a, b) => a.at - b.at);
    const n = cands[0]!;
    out.push(n);
    from = n.at + 3 * DAY;
  }
  return out;
}

export interface Horizontal { az: number; alt: number; dist: number }

/** Azimuth (from north, clockwise) and altitude of the moon for an observer; altitude includes parallax. */
export function horizontal(ms: number, latDeg: number, lonDeg: number): Horizontal {
  const p = moonPos(ms);
  const T = centuries(ms);
  const eps = 23.439291 - 0.0130042 * T;
  const ra = Math.atan2(sin(p.lon) * cos(eps) - Math.tan(p.lat * RAD) * sin(eps), cos(p.lon)) / RAD;
  const dec = Math.asin(sin(p.lat) * cos(eps) + cos(p.lat) * sin(eps) * sin(p.lon)) / RAD;
  const gmst = 280.46061837 + 360.98564736629 * (julian(ms) - 2451545);
  const H = norm360(gmst + lonDeg - ra);
  const alt = Math.asin(sin(latDeg) * sin(dec) + cos(latDeg) * cos(dec) * cos(H)) / RAD;
  const az = norm360(Math.atan2(sin(H), cos(H) * sin(latDeg) - Math.tan(dec * RAD) * cos(latDeg)) / RAD + 180);
  const parallax = Math.asin(6378.14 / p.dist) / RAD;
  return { az, alt: alt - parallax * cos(alt), dist: p.dist };
}

const HORIZON = -0.5667; // standard refraction at the horizon

export interface Day { rise?: number; set?: number; highest?: number; highestAlt: number }

/** Moonrise, moonset and the highest point between `start` and `start` plus 24 hours. */
export function moonDay(start: number, lat: number, lon: number): Day {
  const step = 10 * 60_000;
  const f = (t: number) => horizontal(t, lat, lon).alt;
  let rise: number | undefined, set: number | undefined;
  let bestT = start, best = -Infinity;
  let prev = f(start) - HORIZON;
  for (let t = start + step; t <= start + DAY; t += step) {
    const v = f(t);
    if (v > best) { best = v; bestT = t; }
    const cur = v - HORIZON;
    if ((prev < 0) !== (cur < 0)) {
      let a = t - step, b = t;
      for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (((f(m) - HORIZON) < 0) === (prev < 0)) a = m; else b = m; }
      const at = (a + b) / 2;
      if (cur >= 0) rise ??= at; else set ??= at;
    }
    prev = cur;
  }
  // Refine the highest point around the best sample.
  let lo = bestT - step, hi = bestT + step;
  for (let i = 0; i < 24; i++) {
    const m1 = lo + (hi - lo) / 3, m2 = hi - (hi - lo) / 3;
    if (f(m1) < f(m2)) lo = m1; else hi = m2;
  }
  const hT = (lo + hi) / 2;
  const hAlt = f(hT);
  return { rise, set, highest: hAlt > HORIZON ? hT : undefined, highestAlt: hAlt };
}

// ---- sun and the hour angle (added for the horizon card) ----

export interface Sky { az: number; alt: number; ha: number }

function equatorial(ms: number, lonEcl: number, latEcl: number): { ra: number; dec: number } {
  const T = centuries(ms);
  const eps = 23.439291 - 0.0130042 * T;
  const ra = Math.atan2(sin(lonEcl) * cos(eps) - Math.tan(latEcl * RAD) * sin(eps), cos(lonEcl)) / RAD;
  const dec = Math.asin(sin(latEcl) * cos(eps) + cos(latEcl) * sin(eps) * sin(lonEcl)) / RAD;
  return { ra, dec };
}
function toSky(ms: number, ra: number, dec: number, latDeg: number, lonDeg: number): Sky {
  const gmst = 280.46061837 + 360.98564736629 * (julian(ms) - 2451545);
  const H = wrap180(gmst + lonDeg - ra);
  const alt = Math.asin(sin(latDeg) * sin(dec) + cos(latDeg) * cos(dec) * cos(H)) / RAD;
  const az = norm360(Math.atan2(sin(H), cos(H) * sin(latDeg) - Math.tan(dec * RAD) * cos(latDeg)) / RAD + 180);
  return { az, alt, ha: H };
}
/** Sun azimuth, altitude (no refraction) and hour angle (0 at solar noon, 180 at midnight). */
export function sunSky(ms: number, lat: number, lon: number): Sky {
  const { ra, dec } = equatorial(ms, sunLon(ms), 0);
  return toSky(ms, ra, dec, lat, lon);
}
/** Moon azimuth, altitude (with parallax) and hour angle (0 at the moon's transit). */
export function moonSky(ms: number, lat: number, lon: number): Sky {
  const p = moonPos(ms);
  const { ra, dec } = equatorial(ms, p.lon, p.lat);
  const s = toSky(ms, ra, dec, lat, lon);
  return { ...s, alt: s.alt - (Math.asin(6378.14 / p.dist) / RAD) * cos(s.alt) };
}

export const SUN_HORIZON = -0.833;
export const CIVIL = -6;
export interface SunDay { dawn?: number; sunrise?: number; noon: number; sunset?: number; dusk?: number }

/** The solar noon nearest `ms` (the highest point of the sun's day), in ms. */
export function solarNoon(ms: number, lat: number, lon: number): number {
  const utcMid = Math.floor(ms / DAY) * DAY;
  let guess = utcMid + DAY / 2 - (lon / 15) * 3600_000;
  while (guess < ms - DAY / 2) guess += DAY;
  while (guess > ms + DAY / 2) guess -= DAY;
  let lo = guess - 2 * 3600_000, hi = guess + 2 * 3600_000;
  const f = (t: number) => Math.abs(sunSky(t, lat, lon).ha);
  for (let i = 0; i < 30; i++) { const m1 = lo + (hi - lo) / 3, m2 = hi - (hi - lo) / 3; if (f(m1) < f(m2)) hi = m2; else lo = m1; }
  return (lo + hi) / 2;
}

function crossings(f: (t: number) => number, from: number, to: number, level: number): { up?: number; down?: number } {
  const step = 10 * 60_000;
  const out: { up?: number; down?: number } = {};
  let prev = f(from) - level;
  for (let t = from + step; t <= to; t += step) {
    const cur = f(t) - level;
    if ((prev < 0) !== (cur < 0)) {
      let a = t - step, b = t;
      for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (((f(m) - level) < 0) === (prev < 0)) a = m; else b = m; }
      const at = (a + b) / 2;
      if (cur >= 0) out.up ??= at; else out.down ??= at;
    }
    prev = cur;
  }
  return out;
}

/** Dawn, sunrise, solar noon, sunset and dusk of the 24 hours centred on `noon`. Events that don't happen (polar day or night) are left out. */
export function sunDay(noon: number, lat: number, lon: number): SunDay {
  const alt = (t: number) => sunSky(t, lat, lon).alt;
  const from = noon - DAY / 2, to = noon + DAY / 2;
  const rise = crossings(alt, from, noon, SUN_HORIZON), set = crossings(alt, noon, to, SUN_HORIZON);
  const dawn = crossings(alt, from, noon, CIVIL), dusk = crossings(alt, noon, to, CIVIL);
  return { dawn: dawn.up, sunrise: rise.up, noon, sunset: set.down, dusk: dusk.down };
}

/** Moonrise and moonset in the window, and the moon's altitude track. */
export function moonEvents(from: number, to: number, lat: number, lon: number): { rise?: number; set?: number } {
  const alt = (t: number) => moonSky(t, lat, lon).alt;
  const c = crossings(alt, from, to, -0.5667);
  return { rise: c.up, set: c.down };
}
