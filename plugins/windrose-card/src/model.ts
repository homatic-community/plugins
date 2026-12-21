// Pure helpers of the windrose card: periods, series matching, speed ranges, binning, units, text values.
import { clamp, isObj, numOf, str, type Obj } from "./weather.ts";

const DAY = 86_400_000;
export const MAX_DAYS = 31;
const UNIT_MS: Record<string, number> = { s: 1000, mi: 60_000, h: 3_600_000, d: DAY, w: 7 * DAY, m: 30 * DAY, q: 91 * DAY, y: 365 * DAY };

/** A period code such as `-10h`, `-5w+2d`, `+1h` in ms; undefined when it isn't one. Months, quarters and years are 30, 91 and 365 days. */
export function periodMs(code: unknown): number | undefined {
  if (typeof code === "number" && Number.isFinite(code)) return code * 3_600_000;
  if (typeof code !== "string") return undefined;
  const s = code.trim();
  if (!/^([+-]\d+(mi|s|h|d|w|m|q|y))+$/.test(s)) return undefined;
  let total = 0;
  for (const m of s.matchAll(/([+-])(\d+)(mi|s|h|d|w|m|q|y)/g)) total += (m[1] === "-" ? -1 : 1) * Number(m[2]) * UNIT_MS[m[3]!]!;
  return total;
}

const startOfDay = (ms: number) => { const d = new Date(ms); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
export const PRESETS = ["today", "yesterday", "last_7_days", "last_30_days", "this_week", "last_week", "this_month", "last_month", "last_6_months", "this_year", "last_year"] as const;
function preset(name: string, now: number): { start: number; end: number } | undefined {
  const d = new Date(now), sod = startOfDay(now);
  const dow = (d.getDay() + 6) % 7; // Monday first
  const monthStart = new Date(d.getFullYear(), d.getMonth(), 1).getTime();
  switch (name) {
    case "today": return { start: sod, end: now };
    case "yesterday": return { start: sod - DAY, end: sod };
    case "last_7_days": return { start: now - 7 * DAY, end: now };
    case "last_30_days": return { start: now - 30 * DAY, end: now };
    case "this_week": return { start: sod - dow * DAY, end: now };
    case "last_week": return { start: sod - (dow + 7) * DAY, end: sod - dow * DAY };
    case "this_month": return { start: monthStart, end: now };
    case "last_month": return { start: new Date(d.getFullYear(), d.getMonth() - 1, 1).getTime(), end: monthStart };
    case "last_6_months": return { start: new Date(d.getFullYear(), d.getMonth() - 6, d.getDate()).getTime(), end: now };
    case "this_year": return { start: new Date(d.getFullYear(), 0, 1).getTime(), end: now };
    case "last_year": return { start: new Date(d.getFullYear() - 1, 0, 1).getTime(), end: new Date(d.getFullYear(), 0, 1).getTime() };
    default: return undefined;
  }
}

export interface Window { start: number; end: number; clampedFrom?: number }
/** The data window of a `data_period` object, shifted by `shiftMs`; at most 31 days (the app's history limit). */
export function windowOf(period: Obj, now: number, shiftMs = 0): Window {
  let start = now - DAY, end = now;
  const p = str(period.preset_period) ? preset(str(period.preset_period)!, now) : undefined;
  const back = periodMs(period.period_back ?? (numOf(period.hours_to_show) !== undefined ? -Math.abs(numOf(period.hours_to_show)!) : undefined));
  const fromAgo = periodMs(period.from_period_ago ?? (numOf(period.from_hours_ago) !== undefined ? -Math.abs(numOf(period.from_hours_ago)!) : undefined));
  const toAgo = periodMs(period.to_period_ago ?? (numOf(period.to_hours_ago) !== undefined ? -Math.abs(numOf(period.to_hours_ago)!) : undefined));
  const fromDate = typeof period.from_date === "string" ? Date.parse(period.from_date) : NaN;
  const toDate = typeof period.to_date === "string" ? Date.parse(period.to_date) : NaN;
  if (p) ({ start, end } = p);
  else if (Number.isFinite(fromDate)) { start = fromDate; end = Number.isFinite(toDate) ? toDate : now; }
  else if (fromAgo !== undefined) { start = now + fromAgo; end = toAgo !== undefined ? now + toAgo : now; }
  else if (back !== undefined) start = now + back;
  else if (numOf(period.from_hour_of_day) !== undefined) start = startOfDay(now) + clamp(numOf(period.from_hour_of_day)!, 0, 23) * 3_600_000;
  start += shiftMs; end += shiftMs;
  if (end > now) { start -= end - now; end = now; }
  if (end <= start) start = end - 3_600_000;
  let clampedFrom: number | undefined;
  if (end - start > MAX_DAYS * DAY) { clampedFrom = Math.round((end - start) / DAY); start = end - MAX_DAYS * DAY; }
  return { start, end, clampedFrom };
}

const POINTS = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
export const LETTERS_DEFAULT = "NESW";
/** Compass names with the card's four letters substituted (`direction_letters`, N E S W order). */
export function compassNames(letters: string = LETTERS_DEFAULT): string[] {
  const L = [...(letters.length >= 4 ? letters : LETTERS_DEFAULT)];
  const map: Record<string, string> = { N: L[0]!, E: L[1]!, S: L[2]!, W: L[3]! };
  return POINTS.map((p) => [...p].map((c) => map[c] ?? c).join(""));
}
/** A direction reading in degrees: numbers wrap, letters are looked up; anything else (CALM, VRB, unknown) is undefined. */
export function parseDirection(raw: unknown, letters?: string, compensation = 0): number | undefined {
  let deg: number | undefined;
  const n = typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() !== "" ? Number(raw) : NaN;
  if (Number.isFinite(n)) deg = n;
  else if (typeof raw === "string") { const i = compassNames(letters).indexOf(raw.trim().toUpperCase()); if (i >= 0) deg = i * 22.5; }
  return deg === undefined ? undefined : (((deg + compensation) % 360) + 360) % 360;
}
export const degreesToLetters = (deg: number, letters?: string) => compassNames(letters)[Math.round((((deg % 360) + 360) % 360) / 22.5) % 16]!;

export interface Sample { t: number; v: number }
export interface Pair { t: number; dir: number; speed: number }

const valueAt = (s: Sample[], t: number): number | undefined => {
  let lo = 0, hi = s.length - 1, best = -1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (s[m]!.t <= t) { best = m; lo = m + 1; } else hi = m - 1; }
  return best >= 0 ? s[best]!.v : undefined;
};

/** Pairs direction and speed measurements: `speed-first` (a direction for every speed), `direction-first`, or `time-frame` (the last of each of both per interval). */
export function matchSeries(dir: Sample[], speed: Sample[], name: unknown, intervalS: number): Pair[] {
  const out: Pair[] = [];
  if (name === "direction-first") { for (const d of dir) { const v = valueAt(speed, d.t); if (v !== undefined) out.push({ t: d.t, dir: d.v, speed: v }); } return out; }
  if (name === "time-frame") {
    const step = Math.max(1, intervalS) * 1000, buckets = new Map<number, { d?: number; s?: number }>();
    for (const x of dir) { const b = buckets.get(Math.floor(x.t / step)) ?? {}; b.d = x.v; buckets.set(Math.floor(x.t / step), b); }
    for (const x of speed) { const b = buckets.get(Math.floor(x.t / step)) ?? {}; b.s = x.v; buckets.set(Math.floor(x.t / step), b); }
    for (const [k, b] of [...buckets.entries()].sort((a, b2) => a[0] - b2[0])) if (b.d !== undefined && b.s !== undefined) out.push({ t: k * step, dir: b.d, speed: b.s });
    return out;
  }
  for (const sp of speed) { const v = valueAt(dir, sp.t); if (v !== undefined) out.push({ t: sp.t, dir: v, speed: sp.v }); }
  return out;
}

// --- units ---
export type Unit = "mps" | "kph" | "mph" | "fps" | "knot" | "bft";
const TO_MPS: Record<Exclude<Unit, "bft">, number> = { mps: 1, kph: 1 / 3.6, mph: 0.44704, fps: 0.3048, knot: 0.514444 };
export function unitOf(raw: unknown): Unit | undefined {
  const s = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  if (["mps", "m/s"].includes(s)) return "mps";
  if (["kph", "km/h", "kmh"].includes(s)) return "kph";
  if (["mph", "m/h", "mi/h"].includes(s)) return "mph";
  if (["fps", "f/s", "ft/s"].includes(s)) return "fps";
  if (["knot", "knots", "kts", "knts", "kn", "kt"].includes(s)) return "knot";
  if (["bft", "beaufort", "bf"].includes(s)) return "bft";
  return undefined;
}
export const BFT_UPPER = [0.3, 1.6, 3.4, 5.5, 8.0, 10.8, 13.9, 17.2, 20.8, 24.5, 28.5, 32.7];
export const bftOf = (mps: number) => { const i = BFT_UPPER.findIndex((x) => mps < x); return i === -1 ? 12 : i; };
const BFT_MID = [0, 1, 2.5, 4.5, 6.8, 9.4, 12.4, 15.6, 19, 22.7, 26.5, 30.6, 35];
/** A speed between units (Beaufort converts through its mid-point m/s). */
export function convertSpeed(v: number, from: Unit, to: Unit): number {
  if (from === to) return v;
  const mps = from === "bft" ? BFT_MID[clamp(Math.round(v), 0, 12)]! : v * TO_MPS[from];
  return to === "bft" ? bftOf(mps) : mps / TO_MPS[to];
}
export const UNIT_LABEL: Record<Unit, string> = { mps: "m/s", kph: "km/h", mph: "mph", fps: "ft/s", knot: "kn", bft: "Bft" };

export interface Range { from: number; color: string }
const BFT_COLORS = ["#d9d9d9", "#b7e4f4", "#7fd1e8", "#4fbf9f", "#6ccf5f", "#b4dc4a", "#f2e14a", "#f5bb3a", "#f28c2e", "#ee5a2a", "#d6342f", "#a52a6e", "#6a2c91"];
const STEP_COLORS = ["#d9d9d9", "#7fd1e8", "#4fbf9f", "#b4dc4a", "#f2e14a", "#f5bb3a", "#f28c2e", "#ee5a2a", "#d6342f", "#a52a6e", "#6a2c91", "#3d1c5e"];
const DEFAULT_STEP: Record<Unit, [number, number]> = { mps: [3, 18], kph: [10, 60], mph: [6, 36], fps: [10, 60], knot: [5, 30], bft: [1, 12] };

/** The speed ranges of a windspeed entity in its output unit: Beaufort, custom `speed_ranges`, dynamic ones by the average, or steps. */
export function rangesFor(e: Obj, out: Unit, avg: number): Range[] {
  const custom = Array.isArray(e.speed_ranges) ? e.speed_ranges.filter(isObj).map((r) => ({ from: numOf(r.from_value), color: cssColour(r.color) })).filter((r): r is { from: number; color: string } => r.from !== undefined && r.color !== undefined) : [];
  if (custom.length) return custom.sort((a, b) => a.from - b.from);
  if (out === "bft") return BFT_COLORS.map((color, i) => ({ from: i, color }));
  if (e.speed_range_beaufort !== false && !Array.isArray(e.dynamic_speed_ranges)) {
    return BFT_COLORS.map((color, i) => ({ from: i === 0 ? 0 : Math.round(convertSpeed(BFT_UPPER[i - 1]!, "mps", out) * 10) / 10, color }));
  }
  let [step, max] = DEFAULT_STEP[out];
  if (Array.isArray(e.dynamic_speed_ranges)) {
    const dyn = e.dynamic_speed_ranges.filter(isObj).map((d) => ({ above: numOf(d.average_above), step: numOf(d.step), max: numOf(d.max) })).filter((d) => d.above !== undefined && d.step && d.max).sort((a, b) => b.above! - a.above!);
    const hit = dyn.find((d) => avg >= d.above!);
    if (hit) { step = hit.step!; max = hit.max!; }
  } else { step = numOf(e.speed_range_step) ?? step; max = numOf(e.speed_range_max) ?? max; }
  const n = clamp(Math.floor(max / Math.max(step, 0.1)) + 1, 2, 16);
  return Array.from({ length: n }, (_, i) => ({ from: Math.round(i * step * 100) / 100, color: STEP_COLORS[Math.min(i, STEP_COLORS.length - 1)]! }));
}
export const binOf = (ranges: Range[], v: number): number => { let b = 0; for (let i = 0; i < ranges.length; i++) if (v >= ranges[i]!.from) b = i; return b; };

export interface Binned { counts: number[][]; bins: number[]; total: number; dirTotals: number[] }
/** Counts per direction sector and speed range. */
export function binPairs(pairs: Pair[], dirCount: number, ranges: Range[], speedOf: (p: Pair) => number): Binned {
  const counts = Array.from({ length: dirCount }, () => Array<number>(ranges.length).fill(0));
  const bins = Array<number>(ranges.length).fill(0);
  const sector = 360 / dirCount;
  for (const p of pairs) {
    const b = binOf(ranges, speedOf(p)), d = Math.round(p.dir / sector) % dirCount;
    counts[d]![b]! += 1; bins[b]! += 1;
  }
  return { counts, bins, total: pairs.length, dirTotals: counts.map((r) => r.reduce((a, b) => a + b, 0)) };
}

const quantile = (sorted: number[], q: number) => { if (!sorted.length) return 0; const i = (sorted.length - 1) * q, lo = Math.floor(i), hi = Math.ceil(i); return sorted[lo]! + (sorted[hi]! - sorted[lo]!) * (i - lo); };
export interface Stats { min: number; max: number; avg: number; median: number; q1: number; q3: number; p90: number }
export function statsOf(speeds: number[]): Stats {
  const s = [...speeds].sort((a, b) => a - b);
  return { min: s[0] ?? 0, max: s[s.length - 1] ?? 0, avg: s.length ? s.reduce((a, b) => a + b, 0) / s.length : 0, median: quantile(s, 0.5), q1: quantile(s, 0.25), q3: quantile(s, 0.75), p90: quantile(s, 0.9) };
}

/** Nice outer value (percent) above the largest leaf. */
export function niceMax(maxPct: number): number {
  for (const v of [2, 5, 10, 15, 20, 25, 30, 40, 50, 60, 75, 100]) if (maxPct <= v) return v;
  return 100;
}

/** `${name}` placeholders of a text block. Unknown names stay as they are; tags are removed (the card draws plain text). */
export function fillText(text: string, values: Record<string, string>, entity: (id: string, attr?: string) => string | undefined): string {
  return text.replace(/<[^>]*>/g, "").replace(/\$\{([^}]+)\}/g, (all, name: string) => {
    if (name in values) return values[name]!;
    const m = /^([a-z_]+\.[a-z0-9_]+)(?:\.(.+))?$/.exec(name);
    return (m ? entity(m[1]!, m[2]) : undefined) ?? all;
  });
}
export { isObj };

const VARS: Record<string, string> = { "--primary-text-color": "primary", "--secondary-text-color": "secondary", "--primary-color": "accent", "--accent-color": "accent", "--warning-color": "warning", "--error-color": "error", "--success-color": "success" };
const NAMED: Record<string, string> = { red: "#ff0000", green: "#008000", blue: "#0000ff", yellow: "#ffff00", orange: "#ffa500", black: "#000000", white: "#ffffff", gray: "#808080", grey: "#808080", purple: "#800080" };
const h2 = (n: number) => Math.round(clamp(n, 0, 255)).toString(16).padStart(2, "0");
/** A CSS colour (hex, rgb(a), a few names, theme variables) as hex or a colour token; undefined for `auto`, `inherit` and anything else. */
export function cssColour(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  const s = v.trim().toLowerCase();
  const variable = /^var\(\s*(--[a-z-]+)/.exec(s);
  if (variable) return VARS[variable[1]!];
  if (VARS[s]) return VARS[s];
  let m = /^#([0-9a-f]{3})$/.exec(s);
  if (m) return `#${[...m[1]!].map((c) => c + c).join("")}`;
  m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/.exec(s);
  if (m) return `#${m[1]}${m[2] ?? ""}`;
  const r = /^rgba?\(\s*([0-9.]+)[ ,]+([0-9.]+)[ ,]+([0-9.]+)(?:[ ,/]+([0-9.]+))?\s*\)$/.exec(s);
  if (r) { const a = r[4] === undefined ? 1 : Number(r[4]); return `#${h2(Number(r[1]))}${h2(Number(r[2]))}${h2(Number(r[3]))}${a < 1 ? h2(a * 255) : ""}`; }
  return NAMED[s];
}
/** Black or white text for a background hex. */
export function textOn(bg: string): string {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/.exec(bg);
  if (!m) return "primary";
  return (0.299 * parseInt(m[1]!, 16) + 0.587 * parseInt(m[2]!, 16) + 0.114 * parseInt(m[3]!, 16)) / 255 > 0.6 ? "#000000" : "#ffffff";
}
