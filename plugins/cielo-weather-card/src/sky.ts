// Sky model: colours by sun elevation and weather, the sun's and moon's position, sunrise/sunset for a place.
// Written for this plugin; the solar formulas are the standard NOAA approximations.
export type RGB = [number, number, number];
const mix = (a: RGB, b: RGB, t: number): RGB => [0, 1, 2].map((i) => Math.round(a[i]! + (b[i]! - a[i]!) * Math.min(1, Math.max(0, t)))) as RGB;
const hex = (c: RGB) => `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;

/** [top, horizon] sky colours for a sun elevation (degrees) on a clear day. */
function clearSky(elev: number): [RGB, RGB] {
  const night: [RGB, RGB] = [[8, 12, 34], [28, 36, 74]];
  const twilight: [RGB, RGB] = [[38, 52, 112], [236, 128, 92]];
  const golden: [RGB, RGB] = [[74, 128, 200], [252, 196, 120]];
  const day: [RGB, RGB] = [[40, 116, 214], [150, 200, 240]];
  if (elev <= -10) return night;
  if (elev <= -2) { const t = (elev + 10) / 8; return [mix(night[0], twilight[0], t), mix(night[1], twilight[1], t)]; }
  if (elev <= 6) { const t = (elev + 2) / 8; return [mix(twilight[0], golden[0], t), mix(twilight[1], golden[1], t)]; }
  if (elev <= 20) { const t = (elev - 6) / 14; return [mix(golden[0], day[0], t), mix(golden[1], day[1], t)]; }
  return day;
}

const GREY_BY: Record<string, number> = {
  cloudy: 0.75, fog: 0.85, rainy: 0.7, pouring: 0.85, "lightning-rainy": 0.85, lightning: 0.7, snowy: 0.65, "snowy-rainy": 0.7, hail: 0.75, partlycloudy: 0.3, windy: 0.25, "windy-variant": 0.45, exceptional: 0.6,
};
/** Sky gradient stops (top → horizon) for the elevation and condition, `n` steps. */
export function skyBands(elev: number, condition: string | undefined, n = 12): string[] {
  const [top, bottom] = clearSky(elev);
  const g = GREY_BY[condition ?? ""] ?? 0;
  const lum = elev > 0 ? 150 : elev > -8 ? 70 : 34;
  const grey: RGB = [lum, lum + 4, lum + 12];
  const t2 = mix(top, grey, g), b2 = mix(bottom, grey, g * 0.9);
  return Array.from({ length: n }, (_, i) => hex(mix(t2, b2, i / (n - 1))));
}
export const isDark = (elev: number, condition?: string) => elev < 4 || (GREY_BY[condition ?? ""] ?? 0) > 0.8;

const rad = Math.PI / 180;
/** The sun's elevation (degrees) at `ms` for a place (NOAA approximation, ±0.5°). */
export function sunElevation(ms: number, lat: number, lon: number): number {
  const d = ms / 86400000 + 2440587.5 - 2451545;
  const g = (357.529 + 0.98560028 * d) % 360;
  const q = (280.459 + 0.98564736 * d) % 360;
  const L = q + 1.915 * Math.sin(g * rad) + 0.02 * Math.sin(2 * g * rad);
  const e = 23.439 - 0.00000036 * d;
  const dec = Math.asin(Math.sin(e * rad) * Math.sin(L * rad));
  const ra = Math.atan2(Math.cos(e * rad) * Math.sin(L * rad), Math.cos(L * rad)) / rad;
  const gmst = (18.697374558 + 24.06570982441908 * d) % 24;
  const ha = ((gmst * 15 + lon - ra) % 360) * rad;
  return Math.asin(Math.sin(lat * rad) * Math.sin(dec) + Math.cos(lat * rad) * Math.cos(dec) * Math.cos(ha)) / rad;
}

/** Sunrise and sunset (epoch ms) of the local solar day holding `ms` for a place, by scanning the elevation (2 min steps). */
export function sunEvents(ms: number, lat: number, lon: number): { rise?: number; set?: number } {
  let mid = Math.floor(ms / 86400000) * 86400000 - (lon / 15) * 3600000;
  if (ms - mid >= 86400000) mid += 86400000;
  if (ms < mid) mid -= 86400000;
  let rise: number | undefined, set: number | undefined;
  let prev = sunElevation(mid, lat, lon);
  for (let t = mid + 120000; t <= mid + 86400000; t += 120000) {
    const e = sunElevation(t, lat, lon);
    if (prev < -0.833 && e >= -0.833 && rise === undefined) rise = t;
    if (prev >= -0.833 && e < -0.833 && set === undefined) set = t;
    prev = e;
  }
  return { rise, set };
}

/** Moon phase 0…1 (0 new, 0.5 full) at `ms`. */
export function moonPhase(ms: number): number {
  const synodic = 29.530588853;
  const days = (ms - Date.UTC(2000, 0, 6, 18, 14)) / 86400000;
  return (((days % synodic) + synodic) % synodic) / synodic;
}

/** Where on the sky arc (0 = rise, 1 = set) a body is between two times, or undefined when it is down. */
export const arcFraction = (now: number, rise: number | undefined, set: number | undefined): number | undefined =>
  rise !== undefined && set !== undefined && set > rise && now >= rise && now <= set ? (now - rise) / (set - rise) : undefined;
