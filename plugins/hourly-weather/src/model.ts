// Pure helpers of the hourly weather card: colours, spans, label cells, wind barbs, day and night.
import { clamp, convertSpeed, convertTemp, isObj, numOf, str, type Obj } from "./weather.ts";

const NAMED: Record<string, string> = { red: "#ff0000", green: "#008000", blue: "#0000ff", yellow: "#ffff00", orange: "#ffa500", purple: "#800080", gray: "#808080", grey: "#808080", lightgray: "#d3d3d3", lightgrey: "#d3d3d3", white: "#ffffff", black: "#000000", pink: "#ffc0cb", teal: "#008080" };
const VARS: Record<string, string> = { "--primary-text-color": "primary", "--secondary-text-color": "secondary", "--primary-color": "accent", "--accent-color": "accent", "--warning-color": "warning", "--error-color": "error", "--success-color": "success", "--info-color": "accent" };
const h2 = (n: number) => Math.round(clamp(n, 0, 255)).toString(16).padStart(2, "0");

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => { const k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return [f(0) * 255, f(8) * 255, f(4) * 255];
}

/** A CSS colour as a hex (alpha blended is dropped to opaque) or a theme token; undefined when invalid. */
export function cssColour(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  const s = v.trim().toLowerCase();
  const variable = /^var\(\s*(--[a-z-]+)/.exec(s);
  if (variable) return VARS[variable[1]!];
  let m = /^#([0-9a-f]{3})$/.exec(s);
  if (m) return `#${[...m[1]!].map((c) => c + c).join("")}`;
  m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/.exec(s);
  if (m) return `#${m[1]}${m[2] ?? ""}`;
  const rgb = /^rgba?\(\s*([0-9.]+)[ ,]+([0-9.]+)[ ,]+([0-9.]+)(?:[ ,/]+([0-9.]+%?))?\s*\)$/.exec(s);
  if (rgb) {
    let a = 1;
    if (rgb[4]) a = rgb[4].endsWith("%") ? Number(rgb[4].slice(0, -1)) / 100 : Number(rgb[4]);
    return `#${h2(Number(rgb[1]))}${h2(Number(rgb[2]))}${h2(Number(rgb[3]))}${a < 1 ? h2(a * 255) : ""}`;
  }
  const hsl = /^hsla?\(\s*([0-9.]+)(?:deg)?[ ,]+([0-9.]+)%[ ,]+([0-9.]+)%(?:[ ,/]+([0-9.]+%?))?\s*\)$/.exec(s);
  if (hsl) {
    const [r, g, b] = hslToRgb(Number(hsl[1]), Number(hsl[2]) / 100, Number(hsl[3]) / 100);
    let a = 1;
    if (hsl[4]) a = hsl[4].endsWith("%") ? Number(hsl[4].slice(0, -1)) / 100 : Number(hsl[4]);
    return `#${h2(r)}${h2(g)}${h2(b)}${a < 1 ? h2(a * 255) : ""}`;
  }
  return NAMED[s];
}

export const CONDS = ["clear-night", "cloudy", "fog", "hail", "lightning", "lightning-rainy", "partlycloudy", "night-partly-cloudy", "pouring", "rainy", "snowy", "snowy-rainy", "sunny", "windy", "windy-variant", "exceptional"] as const;
const DEFAULT_BG: Record<string, string> = { "clear-night": "#111111", cloudy: "#777777", hail: "#2b5174", partlycloudy: "#b3dbff", "night-partly-cloudy": "#333333", rainy: "#44739d", snowy: "#ffffff", sunny: "#90cbff", exceptional: "#ff9d00" };
const FALLBACK: Record<string, string> = { fog: "cloudy", lightning: "rainy", "lightning-rainy": "rainy", pouring: "rainy", "snowy-rainy": "partlycloudy", windy: "sunny", "windy-variant": "sunny" };

export interface Look { background: string; foreground: string }
/** Background and foreground of a condition; `colors` entries are a colour or `{ foreground, background }`. */
export function lookOf(cond: string, colors: unknown): Look {
  const user = isObj(colors) ? colors : {};
  const bgOf = (k: string, depth = 0): string => {
    const u = user[k];
    const own = typeof u === "string" ? cssColour(u) : isObj(u) ? cssColour(u.background) : undefined;
    if (own) return own;
    if (DEFAULT_BG[k]) return DEFAULT_BG[k]!;
    return FALLBACK[k] && depth < 4 ? bgOf(FALLBACK[k]!, depth + 1) : "#777777";
  };
  const u = user[cond];
  const fg = isObj(u) ? cssColour(u.foreground) : undefined;
  return { background: bgOf(cond), foreground: fg ?? "primary" };
}

export const DEFAULT_ICONS: Record<string, string> = {
  "clear-night": "mdi:weather-night", cloudy: "mdi:weather-cloudy", fog: "mdi:weather-fog", hail: "mdi:weather-hail", lightning: "mdi:weather-lightning", "lightning-rainy": "mdi:weather-lightning-rainy",
  partlycloudy: "mdi:weather-partly-cloudy", "night-partly-cloudy": "mdi:weather-night-partly-cloudy", pouring: "mdi:weather-pouring", rainy: "mdi:weather-rainy", snowy: "mdi:weather-snowy",
  "snowy-rainy": "mdi:weather-snowy-rainy", sunny: "mdi:weather-sunny", windy: "mdi:weather-windy", "windy-variant": "mdi:weather-windy-variant", exceptional: "mdi:alert-outline",
};
export const iconOf = (cond: string, map: unknown): string => (isObj(map) && str(map[cond])) || DEFAULT_ICONS[cond] || DEFAULT_ICONS.exceptional!;

/** Sun elevation in degrees at a place and time (low-precision solar position, good to a fraction of a degree). */
export function sunElevation(lat: number, lon: number, ms: number): number {
  const rad = Math.PI / 180;
  const n = ms / 86400000 + 2440587.5 - 2451545.0;
  const L = (280.46 + 0.9856474 * n) % 360, g = ((357.528 + 0.9856003 * n) % 360) * rad;
  const lam = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad;
  const eps = (23.439 - 0.0000004 * n) * rad;
  const dec = Math.asin(Math.sin(eps) * Math.sin(lam));
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam)) / rad;
  const gmst = (280.46061837 + 360.98564736629 * n) % 360;
  const ha = (gmst + lon - ra) * rad;
  return Math.asin(Math.sin(lat * rad) * Math.sin(dec) + Math.cos(lat * rad) * Math.cos(dec) * Math.cos(ha)) / rad;
}
export const isDay = (lat: number, lon: number, ms: number) => sunElevation(lat, lon, ms) > -0.833;

/** The condition shown for a segment: sunny/clear-night and partlycloudy follow the segment's own sun. */
export function dayNight(cond: string | undefined, loc: { lat: number; lon: number } | undefined, ms: number): string {
  const c = cond ?? "exceptional";
  if (!loc) return c;
  const day = isDay(loc.lat, loc.lon, ms);
  if (c === "sunny" || c === "clear-night") return day ? "sunny" : "clear-night";
  if (c === "partlycloudy") return day ? "partlycloudy" : "night-partly-cloudy";
  return c;
}

export interface Seg { t: number; condition: string; temperature: number | undefined; precipitation: number | undefined; probability: number | undefined; wind_speed: number | undefined; wind_bearing: number | undefined; now?: boolean }

/** Runs of equal conditions. */
export function spansOf(segs: Seg[]): { condition: string; from: number; to: number }[] {
  const out: { condition: string; from: number; to: number }[] = [];
  segs.forEach((s, i) => { const last = out[out.length - 1]; if (last && last.condition === s.condition) last.to = i + 1; else out.push({ condition: s.condition, from: i, to: i + 1 }); });
  return out;
}

/** The probability that it precipitates in at least one of the segments (0 to 100, rounded). */
export function combinedProbability(ps: (number | undefined)[]): number | undefined {
  const v = ps.filter((p): p is number => p !== undefined);
  if (!v.length) return undefined;
  return Math.round((1 - v.reduce((a, p) => a * (1 - clamp(p, 0, 100) / 100), 1)) * 100);
}

/** Wind barb path in a 24x24 box: the shaft points where the wind blows from, feathers by knots (pennant 50, full 10, half 5). */
export function barbPath(bearingFrom: number, knots: number): string {
  const rad = (bearingFrom * Math.PI) / 180;
  const at = (along: number, side: number): [number, number] => { // along: from the centre towards the source, side: right of the shaft
    const ux = Math.sin(rad), uy = -Math.cos(rad), vx = -uy, vy = ux;
    return [12 + ux * along + vx * side, 12 + uy * along + vy * side];
  };
  const p = (a: [number, number]) => `${Math.round(a[0] * 10) / 10} ${Math.round(a[1] * 10) / 10}`;
  const tip = at(10, 0), tail = at(-10, 0);
  let d = `M${p(tail)} L${p(tip)}`;
  if (knots < 2.5) return `M${p(at(-3, 0))} A3 3 0 1 1 ${p(at(3, 0))} A3 3 0 1 1 ${p(at(-3, 0))}`;
  let k = Math.round(knots / 5) * 5, pos = 10;
  while (k >= 50) { d += ` M${p(at(pos, 0))} L${p(at(pos, 7))} L${p(at(pos - 3, 0))} Z`; k -= 50; pos -= 4; }
  while (k >= 10) { d += ` M${p(at(pos, 0))} L${p(at(pos + 2, 7))}`; k -= 10; pos -= 3; }
  if (k >= 5) { if (pos === 10) pos -= 3; d += ` M${p(at(pos, 0))} L${p(at(pos + 1, 3.5))}`; }
  return d;
}

export const knotsOf = (speed: number, unit: string | undefined) => convertSpeed(speed, unit ?? "km/h", "kn");
export { convertTemp, numOf };
export type { Obj };
