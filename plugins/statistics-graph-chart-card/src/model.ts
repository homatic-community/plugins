import type { HassEntity, HistoryPoint, StatisticsPeriod, StatisticsRow } from "@homatic/sdk";
import { evalExpression } from "./js.ts";
import { clamp, colourOf, isObj, mix, numOf, objs, str, type Obj } from "./util.ts";

export const MODES = ["timeline", "state_timeline", "scatter", "pie", "ranking", "radialbar", "polararea", "radar", "heatmap", "calendar", "gauge", "box", "waterfall", "histogram"] as const;
export const PALETTE = ["#ff4757", "#3498db", "#2ecc71", "#f39c12", "#9b59b6", "#1abc9c", "#e67e22", "#7f8c8d"];
export const H = 3_600_000, DAY = 24 * H;
export const MAX_ENTITIES = 16;

// ---- entities ------------------------------------------------------------------------------------------------

export interface Series {
  idx: number; id: string; entity: string; def: Obj; color: string; name: string; attribute?: string; unit: string;
  func: string; graphType: string; decimals: number; factor: number;
}
const FUNCS = ["avg", "min", "max", "last", "first", "median", "sum", "change", "delta", "diff"];

export function seriesOf(config: Obj, ents: Record<string, HassEntity>): Series[] {
  const raw = Array.isArray(config.entities) ? config.entities : config.entity ? [config.entity] : [];
  const out: Series[] = [];
  raw.forEach((r, i) => {
    const def: Obj = typeof r === "string" ? { entity: r } : isObj(r) ? r : {};
    if (def.enabled === false || def.enabled === "false") return;
    const entity = str(def.entity) ?? str(def.statistic_id);
    if (!entity) return;
    const e = ents[entity];
    const attribute = str(def.attribute);
    const unit = typeof def.unit === "string" ? def.unit : attribute ? "" : String(e?.attributes.unit_of_measurement ?? "");
    const func = FUNCS.includes(String(def.aggregate_func)) ? String(def.aggregate_func) : "avg";
    out.push({
      idx: out.length, id: str(def.statistic_id) ?? entity, entity, def,
      color: colourOf(def.color) ?? PALETTE[i % PALETTE.length]!,
      name: str(def.name) ?? String(e?.attributes.friendly_name ?? entity),
      attribute, unit, func, graphType: ["line", "step", "bar", "candlestick", "state_strip"].includes(String(def.graph_type)) ? String(def.graph_type) : "line",
      decimals: numOf(def.decimals) ?? 1, factor: numOf(def.value_factor) ?? 0,
    });
  });
  return out;
}

// ---- windows -------------------------------------------------------------------------------------------------

export interface Win { start: number; end: number; live: boolean; capped: boolean; label: string; rolling: boolean; from: number; to: number }
const startOfDay = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const addDays = (t: number, n: number) => { const d = new Date(t); d.setDate(d.getDate() + n); return d.getTime(); };
const addMonths = (t: number, n: number) => { const d = new Date(t); d.setMonth(d.getMonth() + n); return d.getTime(); };
const startOfWeek = (t: number) => { const d = new Date(startOfDay(t)); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); };
const startOfMonth = (t: number) => { const d = new Date(startOfDay(t)); d.setDate(1); return d.getTime(); };
export const ROLLING: Record<string, number> = { "15m": H / 4, "30m": H / 2, "1h": H, "2h": 2 * H, "4h": 4 * H, "6h": 6 * H, "8h": 8 * H, "12h": 12 * H, "24h": DAY, "1d": DAY, "2d": 2 * DAY, "3d": 3 * DAY, "7d": 7 * DAY, "1w": 7 * DAY, "14d": 14 * DAY, "30d": 30 * DAY, "1mo": 30 * DAY, "3mo": 90 * DAY, "6mo": 180 * DAY, "1y": 365 * DAY, "2y": 730 * DAY, "5y": 1825 * DAY };
export const DEFAULT_INTERVALS = ["1H", "2H", "4H", "8H", "12H", "24H", "7D"];
export const rollingMs = (k: string): number | undefined => ROLLING[k.toLowerCase().replace(/^last_/, "")];

function yearStart(t: number, month: number, day: number): number {
  const d = new Date(t);
  let y = d.getFullYear();
  const s = new Date(y, month - 1, day).getTime();
  if (s > t) y -= 1;
  return new Date(y, month - 1, day).getTime();
}

export interface Pick { mode?: string; offset: number; interval?: string }

/** The period to show: a picker choice, `graph_start` / `graph_span`, or the last `hours_to_show` hours. */
export function windowOf(config: Obj, now: number, pick: Pick): Win {
  const clampWin = (start: number, end: number, live: boolean, label: string, rolling = false): Win => {
    const floor = now - 31 * DAY;
    const capped = start < floor;
    return { start: Math.max(start, floor), end: Math.min(end, Math.max(now, start + H)), live, capped, label, rolling, from: start, to: end };
  };
  const ym = clamp(Math.round(numOf(config.year_start_month) ?? 1), 1, 12), yd = clamp(Math.round(numOf(config.year_start_day) ?? 1), 1, 31);
  const step = Math.max(1, Math.round(numOf(config.date_picker_step) ?? 1));
  const cal = (mode: string, offset: number): { start: number; end: number } => {
    if (mode === "day") { const s = addDays(startOfDay(now), offset * step); return { start: s, end: addDays(s, step) }; }
    if (mode === "week") { const s = addDays(startOfWeek(now), offset * 7 * step); return { start: s, end: addDays(s, 7 * step) }; }
    if (mode === "month") { const s = addMonths(startOfMonth(now), offset * step); return { start: s, end: addMonths(s, step) }; }
    const s0 = yearStart(now, ym, yd), s = addMonths(s0, 12 * offset * step); return { start: s, end: addMonths(s, 12 * step) };
  };
  const mode = pick.mode;
  if (mode && ["day", "week", "month", "year"].includes(mode)) {
    const w = cal(mode, pick.offset);
    return clampWin(w.start, w.end, w.end > now && pick.offset === 0, mode);
  }
  const ms = mode ? rollingMs(mode) : pick.interval ? rollingMs(pick.interval) : undefined;
  if (ms) return clampWin(now - ms, now, true, mode ?? pick.interval ?? "", true);
  const gs = str(config.graph_start);
  if (gs && ["day", "today", "tomorrow", "week", "month", "year"].includes(gs)) {
    const m = gs === "today" ? "day" : gs;
    let s: number, e: number;
    if (m === "tomorrow") { s = addDays(startOfDay(now), 1); e = addDays(s, 1); } else { const w = cal(m, 0); s = w.start; e = w.end; }
    const span = str(config.graph_span)?.toLowerCase();
    if (span) {
      const q = /^(\d+)(h|d|w|mo|y)$/.exec(span);
      if (q) { const n = Number(q[1]); e = q[2] === "h" ? s + n * H : q[2] === "d" ? addDays(s, n) : q[2] === "w" ? addDays(s, 7 * n) : q[2] === "mo" ? addMonths(s, n) : addMonths(s, 12 * n); }
    }
    return clampWin(s, e, e > now, gs);
  }
  const hours = Math.max(0.25, numOf(config.hours_to_show) ?? 24);
  return clampWin(now - hours * H, now, true, `${hours}h`, true);
}

// ---- buckets -------------------------------------------------------------------------------------------------

export interface Bucketing { kind: "ms" | "date" | "week" | "month" | "year" | "raw"; ms: number }
export function bucketing(config: Obj, def: Obj | undefined): Bucketing {
  const g = str(def?.group_by) ?? str(config.group_by) ?? "interval";
  if (g === "raw") return { kind: "raw", ms: 0 };
  if (g === "date" || g === "week" || g === "month" || g === "year") return { kind: g, ms: g === "date" ? DAY : g === "week" ? 7 * DAY : g === "month" ? 30 * DAY : 365 * DAY };
  const m = /^(\d+)h$/.exec(g);
  if (m) return { kind: "ms", ms: Number(m[1]) * H };
  if (g === "hour") return { kind: "ms", ms: H };
  const pph = clamp(Math.round(numOf(def?.points_per_hour) ?? numOf(config.points_per_hour) ?? 2), 1, 60);
  return { kind: "ms", ms: H / pph };
}
export function bucketStarts(b: Bucketing, start: number, end: number): number[] {
  const out: number[] = [];
  if (b.kind === "ms") { for (let t = Math.floor(start / b.ms) * b.ms; t < end; t += b.ms) out.push(t); return out; }
  if (b.kind === "raw") return out;
  let t = b.kind === "date" ? startOfDay(start) : b.kind === "week" ? startOfWeek(start) : b.kind === "month" ? startOfMonth(start) : new Date(new Date(start).getFullYear(), 0, 1).getTime();
  for (let n = 0; t < end && n < 2000; n++) { out.push(t); t = b.kind === "date" ? addDays(t, 1) : b.kind === "week" ? addDays(t, 7) : b.kind === "month" ? addMonths(t, 1) : addMonths(t, 12); }
  return out;
}
const nextStart = (b: Bucketing, t: number) => (b.kind === "ms" ? t + b.ms : b.kind === "date" ? addDays(t, 1) : b.kind === "week" ? addDays(t, 7) : b.kind === "month" ? addMonths(t, 1) : addMonths(t, 12));

export interface Sample { t: number; v: number }
const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2; };

/** Numeric samples of a history series (state, attribute, or `state_map` look-up). */
export function samplesOf(points: HistoryPoint[] | undefined, attribute: string | undefined, map?: Map<string, number>): Sample[] {
  const out: Sample[] = [];
  for (const p of points ?? []) {
    let v: number | undefined;
    if (map) v = map.get(String(attribute ? p.a : p.s));
    else if (attribute) v = numOf(p.a);
    else v = p.v ?? numOf(p.s);
    if (v !== undefined) out.push({ t: p.t, v });
  }
  return out;
}

/** One bucket of step-function samples (the value holds until the next change). */
export function reduceBucket(samples: Sample[], b0: number, b1: number, func: string): number | undefined {
  let carry: number | undefined, first = -1;
  for (let i = 0; i < samples.length; i++) { if (samples[i]!.t <= b0) carry = samples[i]!.v; else { first = i; break; } }
  const inside: Sample[] = [];
  for (let i = first < 0 ? samples.length : first; i < samples.length && samples[i]!.t < b1; i++) inside.push(samples[i]!);
  if (carry === undefined && !inside.length) return undefined;
  const vals = [...(carry !== undefined ? [carry] : []), ...inside.map((s) => s.v)];
  switch (func) {
    case "min": return Math.min(...vals);
    case "max": return Math.max(...vals);
    case "last": return vals[vals.length - 1];
    case "first": return vals[0];
    case "median": return median(vals);
    case "sum": return inside.reduce((a, s) => a + s.v, 0);
    case "change": case "delta": case "diff": return vals[vals.length - 1]! - vals[0]!;
    default: {
      // Time-weighted average.
      let acc = 0, span = 0, t = b0, cur = carry;
      for (const s of inside) { if (cur !== undefined) { acc += cur * (s.t - t); span += s.t - t; } t = s.t; cur = s.v; }
      if (cur !== undefined) { acc += cur * (b1 - t); span += b1 - t; }
      return span > 0 ? acc / span : vals[vals.length - 1];
    }
  }
}

export function statValue(r: StatisticsRow, func: string): number | undefined {
  switch (func) {
    case "min": return r.min ?? r.mean ?? r.state;
    case "max": return r.max ?? r.mean ?? r.state;
    case "last": return r.state ?? r.mean;
    case "first": return r.state ?? r.mean;
    case "sum": return r.sum ?? r.change ?? r.mean;
    case "change": case "delta": case "diff": return r.change ?? r.sum;
    default: return r.mean ?? r.state ?? r.sum;
  }
}
export function statisticsPeriod(b: Bucketing): StatisticsPeriod {
  return b.kind === "date" ? "day" : b.kind === "week" ? "week" : b.kind === "month" || b.kind === "year" ? "month" : b.ms <= 300_000 ? "5minute" : "hour";
}

export interface Pt { t: number; v: number | null }
/** Buckets from history samples. */
export function bucketHistory(samples: Sample[], b: Bucketing, start: number, end: number, func: string, breakOnNull = false): Pt[] {
  if (b.kind === "raw") return samples.filter((s) => s.t >= start && s.t <= end).map((s) => ({ t: s.t, v: s.v }));
  const starts = bucketStarts(b, start, end);
  return starts.map((t0, i) => {
    const t1 = starts[i + 1] ?? nextStart(b, t0);
    const v = reduceBucket(samples, t0, Math.min(t1, end), func);
    return { t: t0, v: v === undefined || (breakOnNull && !samples.some((s) => s.t >= t0 && s.t < t1) && samples.length > 0 && samples[0]!.t > t0) ? null : v };
  });
}
/** Buckets from statistics rows, regrouped when the grouping is coarser than the rows. */
export function bucketStats(rows: StatisticsRow[], b: Bucketing, start: number, end: number, func: string): Pt[] {
  const vals = rows.map((r) => ({ t: r.start, v: statValue(r, func) })).filter((x): x is { t: number; v: number } => x.v !== undefined);
  if (b.kind === "raw") return vals;
  const starts = bucketStarts(b, start, end);
  const out: Pt[] = starts.map((t) => ({ t, v: null }));
  const groups = new Map<number, number[]>();
  for (const x of vals) {
    let k = starts[0] ?? x.t;
    for (const s of starts) if (s <= x.t) k = s; else break;
    (groups.get(k) ?? groups.set(k, []).get(k)!).push(x.v);
  }
  for (const p of out) {
    const g = groups.get(p.t);
    if (!g?.length) continue;
    p.v = func === "min" ? Math.min(...g) : func === "max" ? Math.max(...g) : func === "last" ? g[g.length - 1]! : func === "first" ? g[0]! : func === "sum" || func === "change" || func === "delta" || func === "diff" ? g.reduce((a, x) => a + x, 0) : g.reduce((a, x) => a + x, 0) / g.length;
  }
  return out;
}

// ---- transforms ----------------------------------------------------------------------------------------------

export function applyValues(pts: Pt[], s: Series, others?: { ref?: Pt[]; price?: Pt[] }): Pt[] {
  const at = (arr: Pt[] | undefined, t: number): number | undefined => { if (!arr) return undefined; let v: number | undefined; for (const p of arr) { if (p.t <= t) { if (p.v !== null) v = p.v; } else break; } return v; };
  const nums = pts.map((p) => p.v).filter((v): v is number => v !== null);
  const stats = nums.length ? { first: nums[0]!, last: nums[nums.length - 1]!, min: Math.min(...nums), max: Math.max(...nums), avg: nums.reduce((a, b) => a + b, 0) / nums.length } : { first: 0, last: 0, min: 0, max: 0, avg: 0 };
  const expr = str(s.def.value_transform);
  const op = str(s.def.ref_op) ?? "subtract";
  return pts.map((p, index) => {
    let v = p.v;
    if (v === null) return p;
    const r = at(others?.ref, p.t);
    if (others?.ref) {
      if (r === undefined) return { t: p.t, v: null };
      v = op === "add" ? v + r : op === "multiply" ? v * r : op === "divide" ? (r === 0 ? null : v / r) : op === "reverse_subtract" ? r - v : op === "reverse_divide" ? (v === 0 ? null : r / v) : v - r;
      if (v === null) return { t: p.t, v: null };
    }
    const price = at(others?.price, p.t);
    if (others?.price) { if (price === undefined) return { t: p.t, v: null }; v *= price; }
    v *= Math.pow(10, s.factor);
    if (expr) {
      try {
        const d = new Date(p.t);
        const x = evalExpression(expr.replace(/^return\s+/, "").replace(/;\s*$/, ""), { x: v, ...stats, index, t: p.t, now: p.t, hour: d.getHours(), weekday: d.getDay() });
        v = typeof x === "number" && Number.isFinite(x) ? x : null;
      } catch { /* keep the value */ }
    }
    if (v !== null && (s.def.invert === true || s.def.invert === "true")) v = -v;
    return { t: p.t, v };
  });
}

// ---- axis, colours -------------------------------------------------------------------------------------------

export interface Bound { value: number; soft: boolean; limit: boolean }
/** `0`, `"~0"` (soft), `"!0"` (limit) or an entity id / `sensor.x.attribute`. */
export function boundOf(raw: unknown, ents: Record<string, HassEntity>): Bound | undefined {
  if (typeof raw === "number") return Number.isFinite(raw) ? { value: raw, soft: false, limit: false } : undefined;
  const t0 = str(raw);
  if (!t0) return undefined;
  const soft = t0.startsWith("~"), limit = t0.startsWith("!");
  const t = soft || limit ? t0.slice(1) : t0;
  const n = numOf(t);
  if (n !== undefined) return { value: n, soft, limit };
  const m = /^([a-z_]+\.[a-z0-9_]+)(?:\.(.+))?$/.exec(t);
  const e = m ? ents[m[1]!] : undefined;
  if (!e) return undefined;
  const v = numOf(m![2] ? e.attributes[m![2]] : e.state);
  return v === undefined ? undefined : { value: v, soft, limit };
}
export function applyBound(b: Bound | undefined, dataEdge: number | undefined, side: "min" | "max"): number | undefined {
  if (!b) return undefined;
  if (dataEdge === undefined) return b.value;
  if (b.soft) return side === "min" ? Math.min(b.value, dataEdge) : Math.max(b.value, dataEdge);
  if (b.limit) return side === "min" ? Math.max(b.value, dataEdge) : Math.min(b.value, dataEdge);
  return b.value;
}

export interface Stop { value: number; color: string }
export function thresholdsOf(raw: unknown): { stops: Stop[]; smooth: boolean; relative: boolean; enabled: boolean } {
  const o = isObj(raw) ? raw : {};
  const stops = objs(o.values).map((x) => ({ value: numOf(x.value), color: colourOf(x.color) })).filter((x): x is Stop => x.value !== undefined && !!x.color).sort((a, b) => a.value - b.value);
  return { stops, smooth: o.transition !== "hard", relative: o.relative === true, enabled: o.enabled !== false && stops.length > 0 };
}
export function stopColor(t: ReturnType<typeof thresholdsOf>, v: number, lo = 0, hi = 100): string | undefined {
  if (!t.enabled) return undefined;
  const x = t.relative ? ((v - lo) / (hi - lo || 1)) * 100 : v;
  const stops = t.stops;
  if (x <= stops[0]!.value) return stops[0]!.color;
  for (let i = 1; i < stops.length; i++) if (x <= stops[i]!.value) return t.smooth ? mix(stops[i - 1]!.color, stops[i]!.color, (x - stops[i - 1]!.value) / (stops[i]!.value - stops[i - 1]!.value || 1)) : stops[i - 1]!.color;
  return stops[stops.length - 1]!.color;
}

export function fmtNumber(n: number, decimals: number, language: string, style: unknown = "system"): string {
  const loc = style === "comma" ? "de" : style === "dot" ? "en" : style === "space" ? "fr" : language;
  try { return new Intl.NumberFormat(loc, { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(n); } catch { return n.toFixed(decimals); }
}
export function fmtDuration(raw: number, format: string, unit: string): string | undefined {
  const sec = unit === "ms" ? raw / 1000 : unit === "min" ? raw * 60 : unit === "h" ? raw * 3600 : raw;
  if (!Number.isFinite(sec)) return undefined;
  const s = Math.round(Math.abs(sec)), sign = sec < 0 ? "-" : "";
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), x = s % 60, p = (n: number) => String(n).padStart(2, "0");
  if (format === "h:mm") return `${sign}${Math.floor(s / 3600)}:${p(m)}`;
  if (format === "h:mm:ss") return `${sign}${Math.floor(s / 3600)}:${p(m)}:${p(x)}`;
  if (format === "mm:ss") return `${sign}${Math.floor(s / 60)}:${p(x)}`;
  if (format === "d h:mm") return `${sign}${d} ${h}:${p(m)}`;
  return undefined;
}
/** Safe `{fixed(value/1000,1)}` templates of `y_axis_format`. */
export function fmtExpression(format: string, value: number): string {
  return format.replace(/\{([^{}]+)\}/g, (_m, e: string) => {
    try {
      const fixed = (n: number, d: number) => n.toFixed(d);
      void fixed;
      const code = e.replace(/\bfixed\(/g, "FIXED(").replace(/\bround\(/g, "Math.round(");
      const r = evalExpression(code.replace(/FIXED\(([^,()]+(?:\([^()]*\))?[^,()]*),\s*(\d+)\)/g, "($1).toFixed($2)"), { value });
      return String(r ?? "");
    } catch { return ""; }
  });
}
