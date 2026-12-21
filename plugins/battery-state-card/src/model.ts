import type { JSONValue } from "@homatic/sdk";
import type { Strings } from "./strings.ts";

export type Obj = Record<string, JSONValue>;
export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
export const str = (v: unknown): string | undefined => (typeof v === "string" && v !== "" ? v : undefined);
export const num = (v: unknown): number => (typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN);
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** The data a row, a filter and a KString can see. */
export interface Data {
  entity_id: string;
  state: string;
  name: string;
  last_changed: string;
  last_updated: string;
  attributes: Record<string, JSONValue>;
  area?: { name: string; area_id: string; icon?: string | null };
  floor?: { name: string };
  charging?: { text: string; is_active: boolean };
  computed: { state: number | string; name: string; unit: string };
  entity: Obj;
  [k: string]: unknown;
}

export function getPath(root: unknown, path: string): unknown {
  let cur: unknown = root;
  for (const k of path.split(".")) {
    if (cur === null || cur === undefined) return undefined;
    if (Array.isArray(cur)) { cur = cur[Number(k)]; continue; }
    if (typeof cur !== "object") return undefined;
    cur = (cur as Record<string, unknown>)[k];
  }
  return cur;
}

export function reltime(iso: unknown, now: number, s: Strings): string {
  const t = typeof iso === "string" || typeof iso === "number" ? Date.parse(String(iso)) : NaN;
  if (Number.isNaN(t)) return String(iso ?? "");
  const sec = Math.max(0, Math.floor((now - t) / 1000));
  if (sec < 10) return s.rel.now;
  if (sec < 60) return s.rel.s(sec);
  if (sec < 3600) return s.rel.m(Math.floor(sec / 60));
  if (sec < 86400) return s.rel.h(Math.floor(sec / 3600));
  return s.rel.d(Math.floor(sec / 86400));
}

const fmtNum = (n: number) => String(Math.round(n * 1e6) / 1e6);

/** One KString function applied to a value. */
function applyFn(value: unknown, name: string, args: string[], now: number, s: Strings): unknown {
  const n = num(value);
  const a = args.map((x) => x.trim());
  switch (name) {
    case "round": { const d = a[0] === undefined || a[0] === "" ? 0 : Number(a[0]); return Number.isFinite(n) ? Number(n.toFixed(d)) : value; }
    case "replace": return String(value ?? "").split(args[0] ?? "").join(args[1] ?? "");
    case "multiply": return Number.isFinite(n) ? n * Number(a[0]) : value;
    case "abs": return Number.isFinite(n) ? Math.abs(n) : value;
    case "greaterthan": return Number.isFinite(n) ? (n > Number(a[0]) ? a[1] : a[2] ?? value) : value;
    case "lessthan": return Number.isFinite(n) ? (n < Number(a[0]) ? a[1] : a[2] ?? value) : value;
    case "between": return Number.isFinite(n) ? (n >= Number(a[0]) && n <= Number(a[1]) ? a[2] : a[3] ?? value) : value;
    case "equals": return String(value) === a[0] ? a[1] : a[2] ?? value;
    case "thresholds": {
      if (!Number.isFinite(n)) return value;
      const t = a.map(Number);
      const i = t.filter((x) => n >= x).length;
      return (i / t.length) * 100;
    }
    case "reltime": return reltime(value, now, s);
    default: return value;
  }
}

/** Replaces `{path|fn(args)|...}` in a string. `others` resolves `sensor.x.attributes.y` paths of other entities. */
export function kstring(text: string, data: unknown, now: number, s: Strings, others?: (id: string) => unknown, extra?: (path: string) => unknown | undefined): string {
  return text.replace(/\{([^{}]+)\}/g, (whole, inner: string) => {
    const parts = inner.split("|");
    const path = parts[0]!.trim();
    let v: unknown = extra?.(path);
    if (v === undefined) {
      const m = /^([a-z_]+\.[a-z0-9_]+)\.(.+)$/.exec(path);
      v = m && others?.(m[1]!) !== undefined ? getPath(others(m[1]!), m[2]!) : getPath(data, path);
    }
    if (v === undefined) return whole;
    let first = true;
    for (const f of parts.slice(1)) {
      const mm = /^\s*([a-z]+)\s*\((.*)\)\s*$/.exec(f);
      if (!mm) continue;
      v = applyFn(v, mm[1]!, mm[2] === "" ? [] : mm[2]!.split(","), now, s);
      first = false;
    }
    if (first && (path === "last_changed" || path === "last_updated" || path.endsWith(".last_changed") || path.endsWith(".last_updated"))) return reltime(v, now, s);
    return typeof v === "number" ? fmtNum(v) : typeof v === "object" ? JSON.stringify(v) : String(v);
  });
}

/** Strings inside an action config (service data, paths) get the same KString treatment. */
export function kdeep<T>(v: T, fn: (s: string) => string): T {
  if (typeof v === "string") return fn(v) as T;
  if (Array.isArray(v)) return v.map((x) => kdeep(x, fn)) as T;
  if (isObj(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, kdeep(x, fn)])) as T;
  return v;
}

// ---------------------------------------------------------------------------------------------------------------------
// Filters

const wildcard = (p: string) => new RegExp(`^${p.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*")}$`);
const toRegex = (p: string): RegExp | undefined => {
  if (p.length > 2 && p.startsWith("/") && p.endsWith("/")) { try { return new RegExp(p.slice(1, -1)); } catch { return undefined; } }
  return p.includes("*") ? wildcard(p) : undefined;
};
const DURATION = /^(\d+(?:\.\d+)?)\s*(s|m|h|d)$/;
const durationMs = (v: string) => { const m = DURATION.exec(v.trim()); return m ? Number(m[1]) * { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 }[m[2] as "s"] : undefined; };

export function evalFilter(f: unknown, data: Data, now: number, lookup: (id: string) => Data | undefined): boolean {
  if (!isObj(f)) return false;
  if (Array.isArray(f.and)) return f.and.every((x) => evalFilter(x, data, now, lookup));
  if (Array.isArray(f.or)) return f.or.some((x) => evalFilter(x, data, now, lookup));
  if (f.not !== undefined) { const n = f.not; return !(Array.isArray(n) ? n.some((x) => evalFilter(x, data, now, lookup)) : evalFilter(n, data, now, lookup)); }
  const name = str(f.name);
  if (!name) return false;
  const path = name.replace(/^attribute\./, "attributes.").replace(/^display\./, "entity.");
  const actual = getPath(data, path) ?? getPath(data.entity, path);
  let expected: unknown = f.value;
  if (typeof expected === "string") {
    expected = expected.replace(/\{([a-z_]+\.[a-z0-9_]+)\}/g, (w, id: string) => lookup(id)?.state ?? w);
  }
  const hasValue = f.value !== undefined && f.value !== null;
  let op = str(f.operator);
  if (!op) op = !hasValue ? "exists" : typeof expected === "string" && (toRegex(expected) !== undefined) ? "matches" : "=";
  if (op === "exists") return actual !== undefined && actual !== null;
  if (op === "not_exists") return actual === undefined || actual === null;
  if (actual === undefined || actual === null) return false;
  const a = Array.isArray(actual) ? actual : [actual];
  const text = (x: unknown) => String(x);
  switch (op) {
    case "=": return a.some((x) => text(x) === text(expected));
    case "contains": return a.some((x) => text(x).includes(text(expected)));
    case "matches": {
      const re = typeof expected === "string" ? toRegex(expected) ?? new RegExp(`^${expected.replace(/[.+?^${}()|[\]\\]/g, "\\$&")}$`) : undefined;
      return re ? a.some((x) => re.test(text(x))) : false;
    }
    case ">": case ">=": case "<": case "<=": {
      let l = num(actual), r = num(expected);
      const isDate = /(?:last_changed|last_updated)$/.test(path) || (Number.isNaN(l) && !Number.isNaN(Date.parse(text(actual))));
      if (isDate) {
        l = Date.parse(text(actual));
        const d = typeof expected === "string" ? durationMs(expected) : undefined;
        r = d !== undefined ? now - d : Date.parse(text(expected));
      }
      if (Number.isNaN(l) || Number.isNaN(r)) return false;
      return op === ">" ? l > r : op === ">=" ? l >= r : op === "<" ? l < r : l <= r;
    }
    default: return false;
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// Level and colour

export interface Convert { from: JSONValue; to?: JSONValue; display?: string }

/** The colour tokens HA's CSS variables stand for, and basic names; hex stays. */
export function colorOf(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  const t = v.trim().toLowerCase();
  const m: Record<string, string> = { "var(--label-badge-red)": "error", "var(--label-badge-yellow)": "warning", "var(--label-badge-green)": "success", "var(--error-color)": "error", "var(--warning-color)": "warning", "var(--success-color)": "success",
    red: "#ff0000", yellow: "#ffff00", green: "#00ff00", orange: "#ffa500", blue: "#0000ff", white: "#ffffff", grey: "#808080", gray: "#808080" };
  if (m[t]) return m[t];
  if (/^#[0-9a-f]{3}$/.test(t)) return `#${t.slice(1).split("").map((c) => c + c).join("")}`;
  return /^#[0-9a-f]{6}$/.test(t) ? t : undefined;
}
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hexOf = (c: number[]) => `#${c.map((x) => Math.round(x).toString(16).padStart(2, "0")).join("")}`;

export const DEFAULT_COLORS: Obj = { steps: ["#ff0000", "#ffff00", "#00ff00"], gradient: true };

/** The colour for a level, from `colors.steps` (colours or `{value, color}`) with an optional gradient. undefined = inherit. */
export function levelColor(level: number, colors: unknown): string | undefined {
  if (!isObj(colors) || !Array.isArray(colors.steps) || colors.steps.length === 0) return undefined;
  const raw = colors.steps;
  const gradient = colors.gradient === true;
  const n = raw.length;
  const steps = raw.map((s, i) => isObj(s) ? { value: num(s.value), color: colorOf(s.color) } : { value: gradient ? (n === 1 ? 100 : (i * 100) / (n - 1)) : ((i + 1) * 100) / n, color: colorOf(s) });
  if (!Number.isFinite(level)) return undefined;
  if (gradient && steps.length >= 2 && steps.every((s) => s.color?.startsWith("#"))) {
    if (level <= steps[0]!.value) return steps[0]!.color;
    for (let i = 1; i < steps.length; i++) {
      const a = steps[i - 1]!, b = steps[i]!;
      if (level <= b.value) {
        const t = b.value === a.value ? 1 : (level - a.value) / (b.value - a.value);
        const ca = rgb(a.color!), cb = rgb(b.color!);
        return hexOf(ca.map((x, k) => x + (cb[k]! - x) * t));
      }
    }
    return steps[steps.length - 1]!.color;
  }
  return (steps.find((s) => level <= s.value) ?? steps[steps.length - 1]!).color;
}

export function batteryIcon(level: number, charging: boolean): string {
  if (!Number.isFinite(level)) return "mdi:battery-unknown";
  const n = Math.round(clamp(level, 0, 100) / 10) * 10;
  if (charging) return n === 0 ? "mdi:battery-charging-outline" : `mdi:battery-charging-${n}`;
  return n >= 100 ? "mdi:battery" : n === 0 ? "mdi:battery-outline" : `mdi:battery-${n}`;
}

export const capitalize = (t: string) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);

/** `bulk_rename`: a list of `{from, to}` or `{rules, capitalize_first}`. `from` may be a `/regex/`. */
export function bulkRename(name: string, cfg: unknown): string {
  const rules = Array.isArray(cfg) ? cfg : isObj(cfg) && Array.isArray(cfg.rules) ? cfg.rules : [];
  const cap = isObj(cfg) && !Array.isArray(cfg) ? cfg.capitalize_first !== false : true;
  let out = name;
  for (const r of rules) {
    if (!isObj(r)) continue;
    const from = String(r.from ?? ""), to = String(r.to ?? "");
    if (from.length > 2 && from.startsWith("/") && from.endsWith("/")) { try { out = out.replace(new RegExp(from.slice(1, -1), "g"), to); } catch { /* bad regex */ } }
    else if (from !== "") out = out.split(from).join(to);
  }
  return cap ? capitalize(out.trim()) : out.trim();
}

export function chargingActive(cs: unknown, own: Data, other: (id: string) => Data | undefined): boolean {
  if (!isObj(cs)) return false;
  const src = str(cs.entity_id) ? other(String(cs.entity_id)) : own;
  if (!src) return false;
  if (Array.isArray(cs.state) && cs.state.some((v) => String(v) === src.state)) return true;
  if (Array.isArray(cs.attribute)) {
    return cs.attribute.some((a) => {
      if (!isObj(a)) return false;
      const v = getPath(src.attributes, String(a.name));
      return a.value === undefined ? v !== undefined && v !== null && v !== false : String(v) === String(a.value);
    });
  }
  return false;
}

/** Sorting: `by` is `state`, `name` or a data path (`entity.last_changed`); levels apply in order. */
export function sortSpecs(sort: unknown): { by: string; desc: boolean }[] {
  const list = Array.isArray(sort) ? sort : sort === undefined ? [] : [sort];
  return list.map((x) => (typeof x === "string" ? { by: x, desc: false } : isObj(x) && str(x.by) ? { by: String(x.by), desc: x.desc === true } : undefined)).filter((x): x is { by: string; desc: boolean } => x !== undefined);
}
export function sortValue(d: Data, by: string): unknown {
  if (by === "state") return d.computed.state;
  if (by === "name") return d.computed.name;
  return getPath(d, by) ?? getPath(d.entity, by);
}
export function compare(a: unknown, b: unknown): number {
  if (a === undefined || a === null) return b === undefined || b === null ? 0 : 1;
  if (b === undefined || b === null) return -1;
  const x = num(a), y = num(b);
  if (!Number.isNaN(x) && !Number.isNaN(y) && typeof a !== "string" || (typeof a === "string" && typeof b === "string" && !Number.isNaN(x) && !Number.isNaN(y))) return x - y;
  return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: "base" });
}
