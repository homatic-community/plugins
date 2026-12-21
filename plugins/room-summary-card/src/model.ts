// Room summary logic: colours, thresholds, states, alarms, sensor averaging. Pure functions.
import type { ColorValue, HassEntity } from "@homatic/sdk";

export type Obj = Record<string, unknown>;
export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
export const str = (v: unknown): string | undefined => (typeof v === "string" && v !== "" ? v : undefined);
export const num = (v: unknown, d: number): number => { const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN; return Number.isFinite(n) ? n : d; };
export const bool = (v: unknown, d: boolean): boolean => (typeof v === "boolean" ? v : v === "true" ? true : v === "false" ? false : d);
export const list = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

const NAMED: Record<string, ColorValue> = {
  red: "#f44336", pink: "#e91e63", purple: "#9c27b0", "deep-purple": "#673ab7", indigo: "#3f51b5", blue: "#2196f3", "light-blue": "#03a9f4", cyan: "#00bcd4", teal: "#009688", green: "#4caf50", "light-green": "#8bc34a",
  lime: "#cddc39", yellow: "#ffeb3b", amber: "#ffc107", orange: "#ff9800", "deep-orange": "#ff5722", brown: "#795548", grey: "#9e9e9e", gray: "#9e9e9e", "blue-grey": "#607d8b", disabled: "#9e9e9e", white: "#ffffff", black: "#000000",
  primary: "accent", accent: "accent", error: "error", warning: "warning", success: "success",
};
/** CSS colours the SDK draws: `#hex`, `rgb()`, HA colour names and `var(--<name>-color)` style references. */
export const colour = (v: unknown): ColorValue | undefined => {
  if (typeof v !== "string") return undefined;
  const t = v.trim().toLowerCase();
  const rgb = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/.exec(t);
  if (rgb) return `#${[1, 2, 3].map((i) => Math.min(255, Number(rgb[i])).toString(16).padStart(2, "0")).join("")}` as ColorValue;
  const h3 = /^#([0-9a-f]{3})$/.exec(t);
  if (h3) return `#${h3[1][0]}${h3[1][0]}${h3[1][1]}${h3[1][1]}${h3[1][2]}${h3[1][2]}` as ColorValue;
  if (/^#([0-9a-f]{6}|[0-9a-f]{8})$/.test(t)) return t as ColorValue;
  const key = /^var\(--(?:rgb-)?([a-z-]+?)(?:-color)?\)$/.exec(t)?.[1] ?? t;
  return NAMED[key];
};

export const compare = (actual: unknown, op: string, expected: unknown): boolean => {
  const a = Number(actual), b = Number(expected);
  const both = Number.isFinite(a) && Number.isFinite(b);
  switch (op) {
    case "gt": return both && a > b;
    case "gte": return both && a >= b;
    case "lt": return both && a < b;
    case "lte": return both && a <= b;
    case "ne": return String(actual) !== String(expected);
    default: return both && op === "eq" && !isNaN(a) ? a === b : String(actual) === String(expected);
  }
};
export const valueOf = (e: HassEntity, attribute?: string): unknown => (attribute ? e.attributes[attribute] : e.state);

export interface Rule { icon?: string; color?: ColorValue; label?: string; titleColor?: ColorValue }
/** The first matching `states` entry, else the highest matching `thresholds` entry (descending order, like the original). */
export const resolveRule = (e: HassEntity, cfg: Obj): Rule | undefined => {
  const states = (Array.isArray(cfg.states) ? cfg.states : []).filter(isObj);
  for (const r of states) {
    const v = valueOf(e, str(r.attribute));
    const eq = String(v) === String(r.state);
    if ((str(r.operator) === "ne" ? !eq : eq)) return { icon: str(r.icon), color: colour(r.icon_color), label: str(r.label), titleColor: colour(r.title_color) };
  }
  const th = (Array.isArray(cfg.thresholds) ? cfg.thresholds : []).filter(isObj).sort((a, b) => num(b.threshold, 0) - num(a.threshold, 0));
  for (const r of th) if (compare(valueOf(e, str(r.attribute)), str(r.operator) ?? "gte", r.threshold)) return { icon: str(r.icon), color: colour(r.icon_color), label: str(r.label), titleColor: colour(r.title_color) };
  return undefined;
};

const OFF = ["off", "closed", "locked", "idle", "standby", "paused", "not_home", "disarmed", "unavailable", "unknown", "docked"];
export const isOn = (e: HassEntity): boolean => !OFF.includes(e.state);

export interface Alarm { color: ColorValue; icon?: string; fullCard: boolean; entity: HassEntity; options: string[]; tap?: unknown }
const PRESET: Record<string, ColorValue> = { smoke: "error", gas: "#ff9800", water: "#2196f3", occupancy: "success", opening: "#ffc107" };
/** The first firing alarm (list order is priority): any listed entity on, or matching `state` / `threshold` / `attribute`. */
export const firingAlarm = (alarms: unknown, byId: (id: string) => HassEntity | undefined): Alarm | undefined => {
  for (const a of (Array.isArray(alarms) ? alarms : []).filter(isObj)) {
    for (const id of list(a.entities)) {
      const e = byId(id);
      if (!e) continue;
      const attr = str(a.attribute);
      let fire: boolean;
      if (a.state !== undefined) { const states = (Array.isArray(a.state) ? a.state : [a.state]).map(String); const m = states.includes(String(valueOf(e, attr))); fire = str(a.operator) === "ne" ? !m : m; }
      else if (a.threshold !== undefined) fire = compare(valueOf(e, attr), str(a.operator) ?? "gte", a.threshold);
      else fire = attr ? String(e.attributes[attr] ?? "") !== "" && isOnValue(e.attributes[attr]) : isOn(e);
      if (!fire) continue;
      const conds = (Array.isArray(a.conditions) ? a.conditions : []).filter(isObj);
      const ok = conds.every((c) => { const ce = byId(String(c.entity ?? c.entity_id ?? "")); if (!ce) return false; if (c.state !== undefined) return (Array.isArray(c.state) ? c.state.map(String) : [String(c.state)]).includes(ce.state); return true; });
      if (!ok) continue;
      const type = str(a.type);
      const color = colour(a.color) ?? (type ? PRESET[type] : undefined) ?? "accent";
      return { color: colour(a.card_border_color) ?? color, icon: str(a.icon), fullCard: bool(a.full_card, false), entity: e, options: list(a.options), tap: a.tap_action };
    }
  }
  return undefined;
};
const isOnValue = (v: unknown) => v === true || (typeof v === "string" && !OFF.includes(v)) || (typeof v === "number" && v > 0);

export const average = (es: HassEntity[], total = false): number | undefined => {
  const n = es.map((e) => Number(e.state)).filter((x) => Number.isFinite(x));
  if (!n.length) return undefined;
  const sum = n.reduce((a, b) => a + b, 0);
  return total ? sum : sum / n.length;
};
export const round1 = (n: number) => String(Math.round(n * 10) / 10);
