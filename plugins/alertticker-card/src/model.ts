// AlertTicker logic: alert matching, conditions, themes, placeholders. Pure functions.
import type { ColorValue, HassEntity } from "@homatic/sdk";

export type Obj = Record<string, unknown>;
export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
export const str = (v: unknown): string | undefined => (typeof v === "string" && v !== "" ? v : undefined);
export const num = (v: unknown, d: number): number => { const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN; return Number.isFinite(n) ? n : d; };
export const bool = (v: unknown, d: boolean): boolean => (typeof v === "boolean" ? v : v === "true" ? true : v === "false" ? false : d);
const list = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : typeof v === "string" && v ? [v] : []);

const NAMED: Record<string, ColorValue> = { red: "#f44336", green: "#4caf50", blue: "#2196f3", orange: "#ff9800", yellow: "#ffeb3b", purple: "#9c27b0", pink: "#e91e63", white: "#ffffff", black: "#000000", grey: "#9e9e9e", teal: "#009688" };
export const colour = (v: unknown): ColorValue | undefined => {
  if (typeof v !== "string") return undefined;
  const t = v.trim().toLowerCase();
  const rgb = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/.exec(t);
  if (rgb) return `#${[1, 2, 3].map((i) => Math.min(255, Number(rgb[i])).toString(16).padStart(2, "0")).join("")}` as ColorValue;
  const h3 = /^#([0-9a-f]{3})$/.exec(t);
  if (h3) return `#${h3[1][0]}${h3[1][0]}${h3[1][1]}${h3[1][1]}${h3[1][2]}${h3[1][2]}` as ColorValue;
  if (/^#([0-9a-f]{6}|[0-9a-f]{8})$/.test(t)) return t as ColorValue;
  return NAMED[t];
};

// --- themes ------------------------------------------------------------------------------------------------------------
export type Level = "critical" | "warning" | "info" | "ok";
const T = (level: Level, emoji: string): [Level, string] => [level, emoji];
export const THEMES: Record<string, [Level, string]> = {
  emergency: T("critical", "🚨"), fire: T("critical", "🔥"), alarm: T("critical", "🔴"), lightning: T("critical", "🌩️"), nuclear: T("critical", "☢️"), flood: T("critical", "🌊"), motion: T("critical", "👁️"), intruder: T("critical", "🚷"), toxic: T("critical", "☠️"), portal: T("critical", "🌀"), void: T("critical", "⚫"),
  warning: T("warning", "⚠️"), caution: T("warning", "🟡"), radar: T("warning", "🎯"), temperature: T("warning", "🌡️"), battery: T("warning", "🔋"), battery3d: T("warning", "🔋"), door: T("warning", "🚪"), window: T("warning", "🪟"), smoke: T("warning", "🌫️"), wind: T("warning", "💨"), leak: T("warning", "💧"), nebula: T("warning", "🌌"), volt: T("warning", "⚡"), storm: T("warning", "⛈️"),
  info: T("info", "ℹ️"), notification: T("info", "🔔"), aurora: T("info", "🌌"), hologram: T("info", "🔷"), presence: T("info", "🏠"), update: T("info", "🔄"), cloud: T("info", "☁️"), satellite: T("info", "📡"), tips: T("info", "💡"), light: T("info", "🔆"), music: T("info", "🎵"), arcade: T("info", "🕹️"), prism: T("info", "💎"), frost: T("info", "❄️"),
  success: T("ok", "✅"), check: T("ok", "🟢"), confetti: T("ok", "🎉"), heartbeat: T("ok", "💓"), shield: T("ok", "🛡️"), power: T("ok", "⚡"), sunrise: T("ok", "🌅"), plant: T("ok", "🌱"), lock: T("ok", "🔒"),
};
export const LEVEL_COLOR: Record<Level, ColorValue> = { critical: "error", warning: "warning", info: "accent", ok: "success" };
export const themeOf = (name: unknown): { level: Level; emoji: string } => {
  const t = THEMES[typeof name === "string" ? name : "emergency"] ?? THEMES.emergency;
  return { level: t[0], emoji: t[1] };
};

// --- matching -------------------------------------------------------------------------------------------------------------
export interface AlertCfg { index: number; cfg: Obj }
export const alertsOf = (cfg: Obj): AlertCfg[] => (Array.isArray(cfg.alerts) ? cfg.alerts : []).map((a, index) => ({ index, cfg: isObj(a) ? a : {} })).filter((a) => Object.keys(a.cfg).length > 0);

export const wild = (pattern: string): RegExp => new RegExp(pattern.split("*").map((p) => p.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*"), "i");
const nameOf = (e: HassEntity) => String(e.attributes.friendly_name ?? e.entity_id);

export interface Match { key: string; id: string; entity: HassEntity }
/** Entities an alert applies to: the named entity, or a filter / device class / area over the readable ones. */
export const matchEntities = (a: AlertCfg, all: HassEntity[], byId: (id: string) => HassEntity | undefined, areaOf: (id: string) => string[]): Match[] => {
  const c = a.cfg;
  const exclude = new Set(list(c.entity_filter_exclude));
  const out: Match[] = [];
  const push = (e: HassEntity) => { if (!exclude.has(e.entity_id) && !out.some((m) => m.id === e.entity_id)) out.push({ key: `${a.index}:${e.entity_id}`, id: e.entity_id, entity: e }); };
  const hasFilter = str(c.entity_filter) || list(c.device_class).length || list(c.area_filter).length || list(c.label_filter).length;
  if (str(c.entity) && !hasFilter) { const e = byId(String(c.entity)); if (e) push(e); return out; }
  if (list(c.label_filter).length) return out;
  const text = str(c.entity_filter);
  const dcs = list(c.device_class).map((d) => d.toLowerCase());
  const areas = list(c.area_filter).map((x) => x.toLowerCase());
  const re = text ? (text.includes("*") ? wild(text) : undefined) : undefined;
  for (const e of all) {
    if (text) {
      const hay = `${e.entity_id} ${nameOf(e)}`.toLowerCase();
      if (re ? !re.test(e.entity_id) && !re.test(nameOf(e)) : !hay.includes(text.toLowerCase())) continue;
    }
    if (dcs.length && !dcs.includes(String(e.attributes.device_class ?? "").toLowerCase())) continue;
    if (areas.length && !areaOf(e.entity_id).some((n) => areas.includes(n.toLowerCase()))) continue;
    push(e);
  }
  return out;
};

// --- conditions -----------------------------------------------------------------------------------------------------------
export const getPath = (obj: unknown, path: string): unknown => {
  let cur: unknown = obj;
  for (const part of path.split(".")) {
    if (cur === null || cur === undefined) return undefined;
    if (Array.isArray(cur)) cur = cur[Number(part)];
    else if (isObj(cur)) cur = cur[part];
    else return undefined;
  }
  return cur;
};
const toNum = (v: unknown): number => (typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN);
const toMs = (v: unknown): number => {
  const n = toNum(v);
  if (Number.isFinite(n)) return n < 1e11 ? n * 1000 : n;
  return typeof v === "string" ? Date.parse(v) : NaN;
};
/** One comparison like the original: `=` `!=` `>` `<` `>=` `<=` `contains` `not_contains` `older` `newer`. */
export const compare = (actual: unknown, operator: string, expected: string, now: number): boolean => {
  const a = actual === undefined || actual === null ? "" : typeof actual === "object" ? JSON.stringify(actual) : String(actual);
  switch (operator) {
    case "!=": return a !== expected;
    case ">": case "<": case ">=": case "<=": {
      const x = toNum(actual), y = toNum(expected);
      if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
      return operator === ">" ? x > y : operator === "<" ? x < y : operator === ">=" ? x >= y : x <= y;
    }
    case "contains": return a.toLowerCase().includes(expected.toLowerCase());
    case "not_contains": return !a.toLowerCase().includes(expected.toLowerCase());
    case "older": { const t = toMs(actual); return Number.isFinite(t) && (now - t) / 1000 > Number(expected); }
    case "newer": { const t = toMs(actual); return Number.isFinite(t) && (now - t) / 1000 < Number(expected); }
    default: return a === expected;
  }
};
export const BAD = new Set(["unavailable", "unknown"]);
export const valueOf = (e: HassEntity, attribute: string | undefined): unknown => (attribute ? getPath(e.attributes, attribute) : e.state);

export interface Extra { entity: string; attribute?: string; operator: string; state?: string }
export const extras = (v: unknown): Extra[] => (Array.isArray(v) ? v : []).filter(isObj).filter((c) => str(c.entity)).map((c) => ({ entity: String(c.entity), attribute: str(c.attribute), operator: str(c.operator) ?? "=", state: c.state === undefined ? undefined : String(c.state) }));

export const timeInRange = (range: unknown, nowMs: number): boolean => {
  if (!isObj(range)) return true;
  const m = (t: unknown) => { const r = typeof t === "string" ? /^(\d{1,2}):(\d{2})$/.exec(t.trim()) : null; return r ? Number(r[1]) * 60 + Number(r[2]) : undefined; };
  const from = m(range.from), to = m(range.to);
  if (from === undefined || to === undefined) return true;
  const d = new Date(nowMs); const cur = d.getHours() * 60 + d.getMinutes();
  return from <= to ? cur >= from && cur < to : cur >= from || cur < to;
};

/** The alert's own condition (against the `state` after template rendering) combined with the extra conditions. */
export const conditionHolds = (a: AlertCfg, e: HassEntity, trigger: string | undefined, byId: (id: string) => HassEntity | undefined, now: number): boolean => {
  const c = a.cfg;
  const op = str(c.operator) ?? "=";
  const own = trigger === undefined ? undefined : compare(valueOf(e, str(c.attribute)), op, trigger, now);
  const ex = extras(c.conditions).map((x) => {
    const ent = byId(x.entity);
    if (!ent) return false;
    if (x.state === undefined) return ent.state === "on";
    return compare(valueOf(ent, x.attribute), x.operator, x.state, now);
  });
  const or = str(c.conditions_logic) === "or";
  if (own === undefined) return ex.length ? (or ? ex.some(Boolean) : ex.every(Boolean)) : false;
  if (!ex.length) return own;
  return or ? own || ex.some(Boolean) : own && ex.every(Boolean);
};

// --- text -----------------------------------------------------------------------------------------------------------------
export const fmtTimer = (ms: number): string => {
  const s = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}` : `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
};
export const timerLeft = (e: HassEntity, now: number): number | undefined => {
  if (e.entity_id.startsWith("timer.")) {
    if (e.state === "active" && typeof e.attributes.finishes_at === "string") return Date.parse(e.attributes.finishes_at) - now;
    if (e.state === "paused" && typeof e.attributes.remaining === "string") { const p = e.attributes.remaining.split(":").map(Number); return ((p[0] || 0) * 3600 + (p[1] || 0) * 60 + (p[2] || 0)) * 1000; }
    return undefined;
  }
  if (e.attributes.device_class === "timestamp" || /^\d{4}-\d\d-\d\dT/.test(e.state)) { const t = Date.parse(e.state); return Number.isFinite(t) ? t - now : undefined; }
  return undefined;
};
export interface Fill { name: string; entity: string; state: string; device?: string; area?: string; timer?: string; trigger_state?: string; trigger_attribute?: string; trigger_time?: string }
export const fill = (text: string, f: Fill): string =>
  text.replace(/\{(name|entity|state|device|area|timer|trigger_state|trigger_attribute|trigger_time)\}/g, (_m, k: keyof Fill) => f[k] ?? "");
export const prettyState = (s: string): string => (/^-?\d+(\.\d+)?$/.test(s) ? s : s.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()));
export const trimBattery = (n: string): string => n.replace(/\s*battery\s*$/i, "").trim() || n;
export const keyOf = (a: AlertCfg, e?: string) => `${a.index}:${e ?? ""}`;
