import type { ActionConfig, HassEntity, JSONValue } from "@homatic/sdk";
import type { Strings } from "./strings.ts";

export type Obj = Record<string, JSONValue>;
export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);

/** More additional values than this don't fit a row. */
export const MAX_ENTITIES = 12;
/** Domains the row can switch with `toggle: true` (the manifest lists their `.toggle` services). */
export const TOGGLE_DOMAINS = ["light", "switch", "input_boolean", "fan", "automation", "humidifier", "media_player", "remote"];
export const domainOf = (id: string): string => id.split(".")[0] ?? "";
export const isTemplate = (v: unknown): v is string => typeof v === "string" && (v.includes("{{") || v.includes("{%"));
/** At most this many templates are rendered per row (the app allows 8 template subscriptions per card). */
export const MAX_TEMPLATES = 8;

/** Options of a row, a value or the secondary info that may hold a Jinja template. */
const TEMPLATED = ["name", "icon", "icon_color", "color", "template", "hide_if", "hide_if.template"];

/** Config paths (and the `entity` variable of each) of every option holding a template, in reading order. */
export function templatePaths(config: Obj): { path: string; entity: string | undefined }[] {
  const out: { path: string; entity: string | undefined }[] = [];
  const main = typeof config.entity === "string" ? config.entity : undefined;
  const scan = (spec: Obj, prefix: string, entity: string | undefined) => {
    for (const k of TEMPLATED) {
      const [a, b] = k.split(".");
      const v = b ? (isObj(spec[a!]) ? (spec[a!] as Obj)[b] : undefined) : spec[a!];
      if (isTemplate(v)) out.push({ path: `${prefix}${k}`, entity });
    }
  };
  scan(config, "", main);
  const info = config.secondary_info;
  if (isTemplate(info)) out.push({ path: "secondary_info", entity: main });
  else if (isObj(info)) scan(info, "secondary_info.", typeof info.entity === "string" ? info.entity : main);
  if (Array.isArray(config.entities)) {
    config.entities.slice(0, MAX_ENTITIES).forEach((e, i) => { if (isObj(e)) scan(e, `entities[${i}].`, typeof e.entity === "string" ? e.entity : main); });
  }
  return out;
}

/** A copy of `config` with the rendered text in place of each template (`""` while loading); a templated `hide_if`
 *  becomes `{ template: <result> }`. */
export function withRendered(config: Obj, results: Record<string, string | undefined>): Obj {
  const copy = JSON.parse(JSON.stringify(config)) as Obj;
  for (const [path, text] of Object.entries(results)) {
    const parts = path.replace(/\[(\d+)\]/g, ".$1").split(".");
    let node: any = copy;
    for (const part of parts.slice(0, -1)) node = node?.[part];
    const last = parts[parts.length - 1]!;
    if (!node || typeof node !== "object") continue;
    node[last] = path.endsWith("hide_if") ? { template: text ?? "" } : text ?? "";
  }
  return copy;
}

/** Whether a rendered `hide_if.template` says "hide". */
export const truthy = (v: unknown): boolean => typeof v === "string" && ["true", "1", "yes", "on"].includes(v.trim().toLowerCase());
/** HA's own definition of an "active" state for icon colouring. */
export const ACTIVE = ["on", "open", "unlocked", "playing", "home", "heat", "cool", "cleaning", "active", "armed_away", "armed_home"];

// --- values ------------------------------------------------------------------------------------------------

export interface Spec extends Obj {
  entity?: string;
  attribute?: string;
}

/** An `entities` item: an entity id or an object (every key optional; no `entity` = the main entity). */
export function asSpec(v: unknown, main: string): Spec | undefined {
  if (typeof v === "string") return { entity: v };
  if (isObj(v)) return { ...v, entity: typeof v.entity === "string" && v.entity !== "" ? v.entity : main } as Spec;
  return undefined;
}

export const roundTo = (n: number, d: number): number => Math.round(n * 10 ** d) / 10 ** d;
const digits = (f: string, def: number): number => { const m = /(\d)$/.exec(f); return m ? Number(m[1]) : def; };

const NUMERIC = ["brightness", "percent", "invert", "position", "kilo", "mega", "milli", "precision", "celsius_to_fahrenheit", "fahrenheit_to_celsius"];
const isNumeric = (f: string): boolean => NUMERIC.some((p) => f.startsWith(p));

/** Applies `format` (one or several comma separated formats) to a state or attribute value; `strings` for relative
 *  times. Returns undefined when the value can't be formatted that way (shown unformatted). */
export function formatValue(raw: unknown, format: string, ctx: { now: number; language: string; uses24h: boolean; s: Strings }): string | undefined {
  const formats = format.split(",").map((f) => f.trim()).filter(Boolean);
  if (formats.length === 0) return undefined;
  if (formats.every(isNumeric)) {
    let n = typeof raw === "number" ? raw : Number(raw);
    if (!Number.isFinite(n)) return undefined;
    let precision: number | undefined;
    let fallback = 0;
    let suffix = "";
    for (const f of formats) {
      if (f === "brightness") { n = (n / 255) * 100; fallback = 0; suffix = " %"; }
      else if (f === "percent") { n *= 100; fallback = 0; suffix = " %"; }
      else if (f === "invert") n = -n;
      else if (f === "position") { n = 100 - n; suffix = ""; }
      else if (f.startsWith("kilo")) { n /= 1e3; fallback = 2; precision = f === "kilo" ? precision : digits(f, 2); }
      else if (f.startsWith("mega")) { n /= 1e6; fallback = 2; precision = f === "mega" ? precision : digits(f, 2); }
      else if (f.startsWith("milli")) { n *= 1e3; fallback = 2; precision = f === "milli" ? precision : digits(f, 2); }
      else if (f.startsWith("precision")) precision = digits(f, 0);
      else if (f === "celsius_to_fahrenheit") { n = n * 1.8 + 32; fallback = 1; }
      else if (f === "fahrenheit_to_celsius") { n = (n - 32) / 1.8; fallback = 1; }
    }
    const d = precision ?? fallback;
    return `${precision !== undefined ? n.toFixed(d) : String(roundTo(n, d))}${suffix}`;
  }
  const f = formats[0]!;
  if (f === "relative" || f === "total" || f === "date" || f === "time" || f === "datetime") {
    const t = typeof raw === "string" ? Date.parse(raw) : NaN;
    if (Number.isNaN(t)) return undefined;
    if (f === "relative" || f === "total") {
      const sec = Math.max(0, Math.round((ctx.now - t) / 1000));
      const [n, unit] = sec < 60 ? [sec, "second"] : sec < 3600 ? [Math.floor(sec / 60), "minute"] : sec < 86400 ? [Math.floor(sec / 3600), "hour"] : [Math.floor(sec / 86400), "day"];
      return f === "relative" ? ctx.s.ago(n!, unit!) : ctx.s.span(n!, unit!);
    }
    const d = new Date(t);
    const date = d.toLocaleDateString(ctx.language);
    const time = d.toLocaleTimeString(ctx.language, { hour: "2-digit", minute: "2-digit", hour12: !ctx.uses24h });
    return f === "date" ? date : f === "time" ? time : `${date} ${time}`;
  }
  if (f === "duration" || f === "duration-m" || f === "duration-h") {
    const n = Number(raw);
    if (!Number.isFinite(n)) return undefined;
    const sec = Math.round(f === "duration" ? n : f === "duration-m" ? n / 1000 : n * 3600);
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    const p = (x: number) => String(x).padStart(2, "0");
    return h > 0 ? `${h}:${p(m)}:${p(s)}` : `${m}:${p(s)}`;
  }
  const text = String(raw);
  if (f === "upper") return text.toUpperCase();
  if (f === "lower") return text.toLowerCase();
  if (f === "capitalize") return text.charAt(0).toUpperCase() + text.slice(1);
  if (f === "title") return text.replace(/\w\S*/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
  return undefined;
}

/** HA state text: `on` → `On`, `not_home` → `Not home`; Hungarian from a short table. */
export function stateText(state: string, s: Strings): string {
  if (s.states[state]) return s.states[state]!;
  if (/^-?\d+(\.\d+)?$/.test(state)) return state;
  const t = state.replace(/_/g, " ");
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** The value of a spec on its entity: the attribute (or `last-changed` / `last-updated`), else the state. */
export function rawValue(e: HassEntity, attribute: string | undefined): unknown {
  if (attribute === undefined) return e.state;
  if (attribute === "last-changed") return e.last_changed;
  if (attribute === "last-updated") return e.last_updated;
  return e.attributes[attribute];
}

export const isMissing = (e: HassEntity): boolean => e.state === "unavailable" && Object.keys(e.attributes).length === 0;

// --- hide_if -----------------------------------------------------------------------------------------------

const same = (a: unknown, b: unknown): boolean => a === b || String(a) === String(b);

/** `hide_if`: a value, a list of values or an object { above, below, value, entity, attribute }. `lookup` reads the
 *  entity named in the criteria. A rendered `template` hides when it says true. */
export function hidden(hideIf: JSONValue | undefined, own: unknown, lookup: (id: string) => HassEntity): boolean {
  if (hideIf === undefined || hideIf === null) return false;
  if (!isObj(hideIf)) return (Array.isArray(hideIf) ? hideIf : [hideIf]).some((v) => same(v, own));
  let value = own;
  if (typeof hideIf.entity === "string") {
    const e = lookup(hideIf.entity);
    value = rawValue(e, typeof hideIf.attribute === "string" ? hideIf.attribute : undefined);
  } else if (typeof hideIf.attribute === "string") value = own;
  const n = Number(value);
  if (typeof hideIf.above === "number" && Number.isFinite(n) && n > hideIf.above) return true;
  if (typeof hideIf.below === "number" && Number.isFinite(n) && n < hideIf.below) return true;
  if (typeof hideIf.template === "string" && truthy(hideIf.template)) return true;
  if (hideIf.value !== undefined) return (Array.isArray(hideIf.value) ? hideIf.value : [hideIf.value]).some((v) => same(v, value));
  return false;
}

// --- colours -----------------------------------------------------------------------------------------------

const PALETTE: Record<string, string> = {
  red: "#f44336", pink: "#e91e63", purple: "#9c27b0", "deep-purple": "#673ab7", indigo: "#3f51b5", blue: "#2196f3", "light-blue": "#03a9f4",
  cyan: "#00bcd4", teal: "#009688", green: "#4caf50", "light-green": "#8bc34a", lime: "#cddc39", yellow: "#ffeb3b", amber: "#ffc107",
  orange: "#ff9800", "deep-orange": "#ff5722", brown: "#795548", "light-grey": "#bdbdbd", grey: "#9e9e9e", "dark-grey": "#616161",
  "blue-grey": "#607d8b", black: "#000000", white: "#ffffff",
};
const TOKENS = ["primary", "secondary", "accent", "on", "off", "success", "warning", "error"];
const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const RGB = /^rgba?\(\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*\)$/i;
const h2 = (n: number) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, "0");

/** A colour the primitives take from CSS-ish input: hex, `rgb()`, HA's theme colour names and our tokens; undefined
 *  for `state`, `none`, `var()` and the rest. */
export function colour(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  const s = v.trim().toLowerCase();
  if (TOKENS.includes(s)) return s;
  if (PALETTE[s]) return PALETTE[s];
  if (HEX.test(s)) return s.length === 4 ? `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}` : s;
  const m = RGB.exec(s);
  return m ? `#${h2(+m[1]!)}${h2(+m[2]!)}${h2(+m[3]!)}` : undefined;
}

/** The colour for a value/icon of `spec` in `state`: `state_color` map entry, else `icon_color`, else `color`
 *  (`state` colours active states with the accent; `none` and unknown values leave the default). */
export function colourFor(spec: Obj, state: string, inherited: JSONValue | undefined): string | undefined {
  const map = isObj(spec.state_color) ? spec.state_color : undefined;
  if (map && map[state] !== undefined) return colour(map[state]);
  if (typeof spec.icon_color === "string") return colour(spec.icon_color);
  const c = spec.color ?? inherited ?? (spec.state_color === false ? "none" : "state");
  if (c === "state") return ACTIVE.includes(state) ? "accent" : undefined;
  return colour(c);
}

// --- actions -----------------------------------------------------------------------------------------------

export const asAction = (a: JSONValue | undefined): ActionConfig | undefined => (isObj(a) && typeof a.action === "string" ? (a as unknown as ActionConfig) : undefined);

/** Whether an action is defined and does something. */
export const actionDone = (a: JSONValue | undefined): boolean => isObj(a) && a.action !== undefined && a.action !== "none";

/** `name`: false hides it; a string; or a list of text parts (`{ type: text, text }`, `{ type: entity }` for the friendly name). */
export function nameOf(name: JSONValue | undefined, friendly: string): string | null {
  if (name === false) return null;
  if (typeof name === "string") return name;
  if (Array.isArray(name)) {
    const parts = name.map((p) => (typeof p === "string" ? p : isObj(p) && p.type === "text" && typeof p.text === "string" ? p.text : isObj(p) && p.type === "entity" ? friendly : ""));
    const joined = parts.join(" ").trim();
    return joined === "" ? friendly : joined;
  }
  return friendly;
}

/** Remaining time of a timer as `mm:ss` (`h:mm:ss` over an hour). */
export function clock(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  const p = (x: number) => String(x).padStart(2, "0");
  return h > 0 ? `${h}:${p(m)}:${p(s % 60)}` : `${p(m)}:${p(s % 60)}`;
}

/** `name_gap`: a CSS length or a number, in points. */
export function gap(v: unknown): number | undefined {
  const n = typeof v === "number" ? v : typeof v === "string" && /^\s*\d+(\.\d+)?(px)?\s*$/.test(v) ? parseFloat(v) : NaN;
  return Number.isFinite(n) ? Math.max(0, Math.min(64, n)) : undefined;
}
