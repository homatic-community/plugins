import type { JSONValue } from "@homatic/sdk";

export type Obj = Record<string, JSONValue>;
export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
export const str = (v: unknown): string | undefined => (typeof v === "string" && v !== "" ? v : undefined);
export const num = (v: unknown): number => (typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN);
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export type Mode = "active" | "paused" | "waiting" | "idle" | "unavailable";
export type Units = "duration" | "hours" | "minutes" | "seconds";

/** `0:10:00`, `1:02:03.5` or a plain number in the given units, as seconds. */
export function parseDuration(v: unknown, units: Units = "duration"): number | undefined {
  if (v === undefined || v === null || v === "" || typeof v === "boolean") return undefined;
  if (units === "duration" && typeof v === "string" && v.includes(":")) {
    const p = v.split(":").map(Number);
    if (p.some((x) => !Number.isFinite(x))) return undefined;
    return p.length === 3 ? p[0]! * 3600 + p[1]! * 60 + p[2]! : p.length === 2 ? p[0]! * 60 + p[1]! : undefined;
  }
  const n = num(v);
  if (!Number.isFinite(n)) return undefined;
  return units === "hours" ? n * 3600 : units === "minutes" ? n * 60 : n;
}

/** An ISO timestamp or a Unix time in seconds, as epoch milliseconds. */
export function parseTimestamp(v: unknown): number | undefined {
  if (v === undefined || v === null || v === "" || typeof v === "boolean") return undefined;
  if (typeof v === "number" || (typeof v === "string" && /^-?\d+(\.\d+)?$/.test(v.trim()))) { const n = num(v); return n > 1e11 ? n : n * 1000; }
  const t = Date.parse(String(v));
  return Number.isNaN(t) ? undefined : t;
}

/** The card's `format` option: presets (`hms`, `hm`, `d`, `h`, `m`, `s`) or text with %tokens. Rounds up, like the original. */
export function formatTime(seconds: number, format: string, ctx: { duration?: number } = {}): string {
  const up = (s: number, unit: number) => String(Math.ceil(s / unit) + 0);
  const hms = (s: number) => {
    const a = Math.ceil(Math.abs(s));
    const h = Math.floor(a / 3600), m = Math.floor((a % 3600) / 60), sec = a % 60;
    const body = h > 0 ? `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}` : m > 0 ? `${m}:${String(sec).padStart(2, "0")}` : String(sec);
    return (s < 0 && a !== 0 ? "-" : "") + body;
  };
  const hm = (s: number) => {
    const mins = Math.ceil(s / 60);
    const a = Math.abs(mins);
    const h = Math.floor(a / 60), m = a % 60;
    return (mins < 0 ? "-" : "") + (h > 0 ? `${h}:${String(m).padStart(2, "0")}` : String(m));
  };
  const single = (s: number, t: string): string | undefined => {
    switch (t) {
      case "hms": return hms(s);
      case "hm": return hm(s);
      case "d": return up(s, 86400);
      case "h": return up(s, 3600);
      case "m": return up(s, 60);
      case "s": return up(s, 1);
      default: return undefined;
    }
  };
  if (["hms", "hm", "d", "h", "m", "s"].includes(format)) return single(seconds, format)!;
  const dur = ctx.duration;
  let signed = false;
  return format.replace(/%(?:(dur|ela):)?(perc|hms|hm|DD|D|HH|H|MM|M|SS|S|d|h|m|s)/g, (whole, prefix: string | undefined, tok: string) => {
    if (tok === "perc") return dur !== undefined && dur > 0 ? String(Math.floor(clamp(((dur - seconds) / dur) * 100, 0, 100))) : whole;
    let value = seconds;
    if (prefix === "dur") { if (dur === undefined) return whole; value = dur; }
    if (prefix === "ela") { if (dur === undefined) return whole; value = dur - seconds; }
    const a = Math.floor(Math.abs(value));
    const comp: Record<string, number> = { D: Math.floor(a / 86400), H: Math.floor((a % 86400) / 3600), M: Math.floor((a % 3600) / 60), S: a % 60 };
    const key = tok[0]!;
    if (tok in comp || tok === "HH" || tok === "MM" || tok === "SS" || tok === "DD") {
      const n = comp[key]!;
      const text = tok.length === 2 ? String(n).padStart(2, "0") : String(n);
      const sign = !signed && value < 0 ? "-" : "";
      signed = true;
      return sign + text;
    }
    return single(value, tok) ?? whole;
  });
}

export const NAMED_COLORS: Record<string, string> = {
  red: "#ff0000", orange: "#ffa500", yellow: "#ffff00", green: "#008000", blue: "#0000ff", purple: "#800080", pink: "#ffc0cb", cyan: "#00ffff",
  white: "#ffffff", black: "#000000", grey: "#808080", gray: "#808080", teal: "#008080", violet: "#ee82ee", lime: "#00ff00", brown: "#a52a2a",
};
/** `#rgb`, `#rrggbb`, `#rrggbbaa` or a basic CSS colour name; anything else (var(), gradients) is not drawn. */
export function cssColor(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  const t = v.trim().toLowerCase();
  if (NAMED_COLORS[t]) return NAMED_COLORS[t];
  if (["primary", "secondary", "accent", "on", "off", "success", "warning", "error"].includes(t)) return t;
  if (/^#[0-9a-f]{3}$/.test(t)) return `#${t.slice(1).split("").map((c) => c + c).join("")}`;
  return /^#[0-9a-f]{6}([0-9a-f]{2})?$/.test(t) ? t : undefined;
}

/** `8px`, `12`, `1.5em` (14 pt per em), `0` to points; `%` and `calc()` are not lengths here. */
export function cssPoints(v: unknown): number | undefined {
  if (typeof v === "number") return v;
  if (typeof v !== "string") return undefined;
  const m = /^\s*(-?\d+(?:\.\d+)?)\s*(px|pt|em|rem)?\s*$/.exec(v);
  if (!m) return undefined;
  return Number(m[1]) * (m[2] === "em" || m[2] === "rem" ? 14 : 1);
}
export function cssPercent(v: unknown): number | undefined {
  const m = typeof v === "string" ? /^\s*(\d+(?:\.\d+)?)\s*%\s*$/.exec(v) : null;
  return m ? Number(m[1]) : undefined;
}

export const toList = (v: unknown): string[] => (Array.isArray(v) ? v.map((x) => String(x).toLowerCase()) : typeof v === "string" ? [v.toLowerCase()] : []);

export interface Modification extends Obj { elapsed?: string; remaining?: string }
/** Modifications whose `elapsed` / `remaining` (a percentage or a duration) have been reached; later ones win. */
export function activeModifications(mods: unknown, p: { elapsed: number; remaining: number; duration: number | undefined }): Modification[] {
  if (!Array.isArray(mods)) return [];
  const out: Modification[] = [];
  const reach = (spec: unknown, value: number, total: number | undefined, remainingMode: boolean): boolean => {
    if (spec === undefined || spec === null) return false;
    const pct = typeof spec === "string" ? cssPercent(spec) : undefined;
    if (pct !== undefined) return total ? (remainingMode ? (value / total) * 100 <= pct : (value / total) * 100 >= pct) : false;
    const secs = parseDuration(spec);
    if (secs === undefined) return false;
    return remainingMode ? value <= secs : value >= secs;
  };
  for (const m of mods) {
    if (!isObj(m)) continue;
    const ok = (m.elapsed === undefined || reach(m.elapsed, p.elapsed, p.duration, false)) && (m.remaining === undefined || reach(m.remaining, p.remaining, p.duration, true))
      && (m.elapsed !== undefined || m.remaining !== undefined);
    if (ok) out.push(m);
  }
  return out;
}

export function humanize(s: string) { const t = s.replace(/_/g, " "); return t.charAt(0).toUpperCase() + t.slice(1); }

// ---------------------------------------------------------------------------------------------------------------------
// Timer state from the entity and the time properties.

export interface Spec { attribute?: string; entity?: string; script?: string; fixed?: JSONValue; state?: JSONValue; units?: Units }
export interface Ent { state: string; attributes: Record<string, JSONValue>; last_changed?: string }
export interface Inputs { main?: Ent; start?: Ent; end?: Ent; duration?: Ent; remain?: Ent; script?: Ent }
export type PropName = "start_time" | "end_time" | "duration" | "remain_time";
export const PROPS: PropName[] = ["start_time", "end_time", "duration", "remain_time"];
const KEY: Record<PropName, keyof Inputs> = { start_time: "start", end_time: "end", duration: "duration", remain_time: "remain" };

/** The attribute a property is read from when the config doesn't say: the card's own default, or a `timer`'s. */
function defaultSpec(name: PropName, domain: string): Spec {
  if (domain === "timer") return { attribute: name === "end_time" ? "finishes_at" : name === "remain_time" ? "remaining" : name === "duration" ? "duration" : "start_time" };
  return { attribute: name };
}

/** The length of a script's `Delay` action: parsed from its `last_action` attribute, which ends with the duration. */
export function scriptDuration(e: Ent | undefined): number | undefined {
  const a = e?.attributes.last_action;
  const m = typeof a === "string" ? /(\d+:\d{2}:\d{2}(?:\.\d+)?)\s*$/.exec(a) : null;
  return m ? parseDuration(m[1]) : undefined;
}

export function readProp(name: PropName, cfg: Obj, inp: Inputs, domain: string): { seconds?: number; ms?: number } {
  const given = cfg[name];
  const spec: Spec = isObj(given) ? (given as Spec) : defaultSpec(name, domain);
  const isTime = name === "start_time" || name === "end_time";
  const units = (spec.units as Units | undefined) ?? "duration";
  let raw: unknown;
  if (spec.fixed !== undefined) raw = spec.fixed;
  else if (spec.script !== undefined) return name === "duration" || name === "remain_time" ? { seconds: scriptDuration(inp.script) } : {};
  else {
    const e = spec.entity ? inp[KEY[name]] : inp.main;
    if (spec.state !== undefined) raw = e?.state;
    else if (spec.attribute !== undefined) raw = e?.attributes[spec.attribute];
    else raw = spec.entity ? e?.state : undefined;
  }
  if (typeof raw === "string" && ["unknown", "unavailable", "none", "null"].includes(raw.toLowerCase())) return {};
  return isTime ? { ms: parseTimestamp(raw) } : { seconds: parseDuration(raw, units) };
}

export interface Computed { mode: Mode; raw: string; start?: number; end?: number; duration?: number; remaining?: number; fraction: number }

export function computeTimer(cfg: Obj, inp: Inputs, entityId: string | undefined, now: number): Computed {
  const domain = (entityId ?? "").split(".")[0] ?? "";
  const fixed = isObj(cfg.state) && cfg.state.fixed !== undefined ? String(cfg.state.fixed).toLowerCase() : undefined;
  const main = inp.main;
  const rawValue = fixed ?? (main ? (typeof cfg.state_attribute === "string" ? String(main.attributes[cfg.state_attribute] ?? "") : main.state) : "unknown");
  const raw = String(rawValue).toLowerCase();
  const p = Object.fromEntries(PROPS.map((n) => [n, readProp(n, cfg, inp, domain)])) as Record<PropName, { seconds?: number; ms?: number }>;
  let start = p.start_time.ms, end = p.end_time.ms, duration = p.duration.seconds;
  const remain = p.remain_time.seconds;

  let mode: Mode;
  if (fixed !== undefined) mode = fixed === "active" || fixed === "paused" || fixed === "waiting" ? fixed : "idle";
  else if (!main || main.state === "unavailable") mode = "unavailable";
  else {
    const active = ["active", "on", "manual", "program", "once-program", ...toList(cfg.active_state)];
    const pause = ["paused", ...toList(cfg.pause_state)];
    const wait = ["waiting", ...toList(cfg.waiting_state)];
    // A configured list replaces the defaults.
    const activeList = cfg.active_state !== undefined ? toList(cfg.active_state) : active;
    const pauseList = cfg.pause_state !== undefined ? toList(cfg.pause_state) : pause;
    const waitList = cfg.waiting_state !== undefined ? toList(cfg.waiting_state) : wait;
    mode = pauseList.includes(raw) ? "paused" : waitList.includes(raw) ? "waiting" : activeList.includes(raw) ? "active" : "idle";
    if (cfg.guess_mode === true && mode !== "paused" && mode !== "waiting") {
      const e = end ?? (start !== undefined && duration !== undefined ? start + duration * 1000 : undefined);
      const s = start ?? (e !== undefined && duration !== undefined ? e - duration * 1000 : undefined);
      mode = e !== undefined && e > now && (s === undefined || s <= now) ? "active" : s !== undefined && s > now ? "waiting" : "idle";
    }
  }

  if (end === undefined && start !== undefined && duration !== undefined) end = start + duration * 1000;
  if (end === undefined && remain !== undefined && mode === "active") end = now + remain * 1000;
  if (start === undefined && end !== undefined && duration !== undefined) start = end - duration * 1000;
  if (duration === undefined && start !== undefined && end !== undefined) duration = (end - start) / 1000;
  if (duration === undefined && remain !== undefined && mode === "paused") duration = undefined;

  let remaining: number | undefined;
  if (mode === "active") remaining = end !== undefined ? (end - now) / 1000 : remain;
  else if (mode === "paused") remaining = remain;
  else if (mode === "waiting") remaining = start !== undefined ? (start - now) / 1000 : undefined;
  let fraction = 0;
  if ((mode === "active" || mode === "paused") && duration !== undefined && duration > 0 && remaining !== undefined) fraction = clamp(1 - remaining / duration, 0, 1);
  if (mode === "active" && remaining === undefined) fraction = 0;
  return { mode, raw, start, end, duration, remaining, fraction };
}
