import { arcPath } from "@homatic/sdk";
import type { HassEntity, JSONValue } from "@homatic/sdk";

export type Obj = Record<string, JSONValue>;
export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
export const str = (v: unknown): string | undefined => (typeof v === "string" && v.trim() !== "" ? v.trim() : undefined);
export const numOf = (v: unknown): number | undefined => {
  if (typeof v === "boolean") return undefined;
  if (typeof v === "number") return Number.isFinite(v) ? v : undefined;
  if (typeof v === "string" && v.trim() !== "") { const n = Number(v); return Number.isFinite(n) ? n : undefined; }
  return undefined;
};
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const round2 = (n: number) => Math.round(n * 100) / 100;

// ---- templates -------------------------------------------------------------------------------------------

export const isTemplate = (v: unknown): v is string => typeof v === "string" && (v.includes("{{") || v.includes("{%"));
/** `[[[ js ]]]` templates run in the browser in the original; a plugin has no way to evaluate them. */
export const isJsTemplate = (v: unknown): v is string => typeof v === "string" && v.includes("[[[");
export const MAX_TEMPLATES = 8;

/** Config paths holding a Jinja template, shallowest first (the app renders at most 8 per card). */
export function templatePaths(config: Obj): string[] {
  const out: { path: string; depth: number }[] = [];
  const walk = (node: JSONValue, path: string, depth: number) => {
    if (depth > 4) return;
    if (isObj(node)) for (const [k, v] of Object.entries(node)) visit(v, path ? `${path}.${k}` : k, depth + 1);
    else if (Array.isArray(node)) node.forEach((v, i) => visit(v, `${path}[${i}]`, depth + 1));
  };
  const visit = (v: JSONValue, path: string, depth: number) => { if (isTemplate(v)) out.push({ path, depth }); else walk(v, path, depth); };
  walk(config, "", 0);
  return out.sort((a, b) => a.depth - b.depth).map((x) => x.path);
}

/** A copy of `config` with each rendered template's text (or "" while loading) in place of the template. */
export function withRendered(config: Obj, results: Record<string, string | undefined>): Obj {
  const copy = JSON.parse(JSON.stringify(config)) as Obj;
  for (const [path, text] of Object.entries(results)) {
    const parts = path.replace(/\[(\d+)\]/g, ".$1").split(".");
    let node: any = copy;
    for (const p of parts.slice(0, -1)) node = node?.[p];
    if (node && typeof node === "object") node[parts[parts.length - 1]!] = text ?? "";
  }
  return copy;
}

// ---- colours ---------------------------------------------------------------------------------------------

const hex2 = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, "0");
const NAMED: Record<string, string> = {
  red: "#ff0000", green: "#008000", blue: "#0000ff", yellow: "#ffff00", orange: "#ffa500", purple: "#800080", pink: "#ffc0cb", white: "#ffffff", black: "#000000",
  grey: "#808080", gray: "#808080", cyan: "#00ffff", magenta: "#ff00ff", lime: "#00ff00", gold: "#ffd700", teal: "#008080",
};
/** The app's status tokens as hex, for interpolating gradients. */
export const TOKEN_HEX: Record<string, string> = { success: "#43a047", warning: "#ffa600", error: "#db4437", accent: "#03a9f4", primary: "#e1e1e1", secondary: "#9e9e9e" };
const HA_PALETTE: Record<string, string> = {
  red: "#f44336", pink: "#e91e63", purple: "#926bc7", "deep-purple": "#6e41ab", indigo: "#3f51b5", blue: "#2196f3", "light-blue": "#03a9f4", cyan: "#00bcd4", teal: "#009688",
  green: "#4caf50", "light-green": "#8bc34a", lime: "#cddc39", yellow: "#ffeb3b", amber: "#ffc107", orange: "#ff9800", "deep-orange": "#ff6f22", brown: "#795548",
  "light-grey": "#bdbdbd", grey: "#9e9e9e", "dark-grey": "#606060", "blue-grey": "#607d8b", black: "#000000", white: "#ffffff",
};
const VARS: Record<string, string> = {
  "--primary-color": "accent", "--accent-color": "accent", "--info-color": "accent", "--success-color": "success", "--state-success-color": "success", "--warning-color": "warning",
  "--error-color": "error", "--state-error-color": "error", "--primary-text-color": "primary", "--secondary-text-color": "secondary", "--disabled-color": "secondary",
};

/** A segment or style colour: `[r, g, b]`, `#hex`, `rgb()`, a theme token, a HA theme variable or a common CSS name. */
export function colourOf(v: unknown): string | undefined {
  if (Array.isArray(v) && v.length >= 3 && v.slice(0, 3).every((x) => typeof x === "number")) return "#" + (v as number[]).slice(0, 3).map(hex2).join("");
  const t = str(v)?.toLowerCase();
  if (!t) return undefined;
  if (["primary", "secondary", "accent", "on", "off", "success", "warning", "error"].includes(t)) return t;
  if (/^#[0-9a-f]{6}([0-9a-f]{2})?$/.test(t)) return t;
  const s = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(t);
  if (s) return `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`;
  const rgb = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/.exec(t);
  if (rgb) return "#" + [rgb[1], rgb[2], rgb[3]].map((x) => hex2(Number(x))).join("");
  const arr = /^\[\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\]$/.exec(t);
  if (arr) return "#" + [arr[1], arr[2], arr[3]].map((x) => hex2(Number(x))).join("");
  const v2 = /^var\((--[a-z-]+)/.exec(t);
  if (v2) { const pal = /^--([a-z-]+)-color$/.exec(v2[1]!); return VARS[v2[1]!] ?? (pal ? HA_PALETTE[pal[1]!] : undefined); }
  return NAMED[t];
}
export const toRgb = (c: string): [number, number, number] | undefined => {
  const h = c.startsWith("#") ? c : TOKEN_HEX[c];
  if (!h || !/^#[0-9a-f]{6}/.test(h)) return undefined;
  return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
};
export function mix(a: string, b: string, t: number): string {
  const x = toRgb(a), y = toRgb(b);
  if (!x || !y) return t < 0.5 ? a : b;
  return "#" + [0, 1, 2].map((i) => hex2(x[i]! + (y[i]! - x[i]!) * t)).join("");
}

// ---- segments --------------------------------------------------------------------------------------------

export interface Segment { from: number; color: string; label?: string }
export function segmentsOf(raw: unknown): Segment[] {
  if (!Array.isArray(raw)) return [];
  const out: Segment[] = [];
  for (const s of raw) {
    if (!isObj(s)) continue;
    const from = numOf(s.from), color = colourOf(s.color);
    if (from !== undefined && color) out.push({ from, color, ...(str(s.label) ? { label: str(s.label) } : {}) });
  }
  return out.sort((a, b) => a.from - b.from);
}
/** The segment a value falls into: the last one starting at or below it. */
export const segmentAt = (segs: Segment[], v: number): Segment | undefined => { let r: Segment | undefined; for (const s of segs) if (v >= s.from) r = s; return r; };
/** The colour at value `v` when the segments are blended into a gradient (each segment's colour sits at its `from`). */
export function gradientAt(segs: Segment[], v: number): string | undefined {
  if (!segs.length) return undefined;
  if (v <= segs[0]!.from) return segs[0]!.color;
  for (let i = 1; i < segs.length; i++) if (v <= segs[i]!.from) { const a = segs[i - 1]!, b = segs[i]!; return mix(a.color, b.color, (v - a.from) / (b.from - a.from)); }
  return segs[segs.length - 1]!.color;
}

// ---- arcs ------------------------------------------------------------------------------------------------

const pt = (cx: number, cy: number, r: number, deg: number): [number, number] => { const a = (deg * Math.PI) / 180; return [cx + r * Math.sin(a), cy - r * Math.cos(a)]; };
export const at = pt;
export function arcD(cx: number, cy: number, r: number, start: number, sweep: number): string {
  return sweep <= 0 ? "" : arcPath(cx, cy, r, start, start + sweep);
}

// ---- values ----------------------------------------------------------------------------------------------

export const TIME_FORMATS = ["digital", "compact", "minutes"] as const;
export function formatDuration(totalSeconds: number, format: string, showSeconds: boolean): string {
  const neg = totalSeconds < 0;
  const s = Math.floor(Math.abs(totalSeconds));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const sign = neg ? "-" : "";
  if (format === "minutes") return `${sign}${Math.round(s / 60)}m`;
  if (format === "compact") {
    const parts = [h ? `${h}h` : "", m ? `${m}m` : "", showSeconds && (sec || (!h && !m)) ? `${sec}s` : ""].filter(Boolean);
    return sign + (parts.join(" ") || (showSeconds ? "0s" : "0m"));
  }
  const p = (n: number) => String(n).padStart(2, "0");
  return sign + (h ? `${h}:${p(m)}${showSeconds ? `:${p(sec)}` : ""}` : showSeconds ? `${p(m)}:${p(sec)}` : `0:${p(m)}`);
}
export const parseDuration = (v: unknown): number | undefined => {
  if (typeof v === "number") return v;
  if (typeof v !== "string") return undefined;
  const m = /^(?:(\d+):)?(\d+):(\d+)(?:\.\d+)?$/.exec(v.trim());
  return m ? Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3]) : numOf(v);
};

const ROSE = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
export const direction = (deg: number) => ROSE[Math.round((((deg % 360) + 360) % 360) / 22.5) % 16]!;

export function entityUnit(e: HassEntity | undefined): string {
  return typeof e?.attributes.unit_of_measurement === "string" ? e.attributes.unit_of_measurement : "";
}

/** Toggle-able needle shapes (path data in a unit box around the origin, pointing to +x like the original's). */
export const NEEDLES: Record<string, string> = { arrow: "M 4.5 0 L -4.5 -3 L -3 0 L -4.5 3 Z", line: "M -3.5 0 L 3.5 0 Z" };

/** Rotates, scales and moves an SVG path made of absolute or relative M L H V C Q Z (and A) commands. Unsupported data gives "". */
export function transformPath(d: string, rotDeg: number, scale: number, tx: number, ty: number): string {
  const tokens = d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e[-+]?\d+)?/g);
  if (!tokens) return "";
  const a = (rotDeg * Math.PI) / 180, cos = Math.cos(a), sin = Math.sin(a);
  const P = (x: number, y: number) => `${round2(tx + scale * (x * cos - y * sin))} ${round2(ty + scale * (x * sin + y * cos))}`;
  let i = 0, cmd = "", cx = 0, cy = 0, sx = 0, sy = 0, out = "";
  const next = () => Number(tokens[i++]);
  const counts: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, Q: 4, A: 7, Z: 0 };
  while (i < tokens.length) {
    if (/[a-zA-Z]/.test(tokens[i]!)) cmd = tokens[i++]!;
    const up = cmd.toUpperCase(), rel = cmd !== up;
    if (!(up in counts)) return "";
    const n = counts[up]!;
    if (up === "Z") { out += "Z"; cx = sx; cy = sy; if (i < tokens.length && !/[a-zA-Z]/.test(tokens[i]!)) return ""; continue; }
    const v: number[] = [];
    for (let k = 0; k < n; k++) { if (i >= tokens.length || /[a-zA-Z]/.test(tokens[i]!)) return ""; v.push(next()); }
    const ox = rel ? cx : 0, oy = rel ? cy : 0;
    if (up === "M") { cx = ox + v[0]!; cy = oy + v[1]!; sx = cx; sy = cy; out += `M${P(cx, cy)}`; cmd = rel ? "l" : "L"; }
    else if (up === "L") { cx = ox + v[0]!; cy = oy + v[1]!; out += `L${P(cx, cy)}`; }
    else if (up === "H") { cx = ox + v[0]!; out += `L${P(cx, cy)}`; }
    else if (up === "V") { cy = oy + v[0]!; out += `L${P(cx, cy)}`; }
    else if (up === "C") { out += `C${P(ox + v[0]!, oy + v[1]!)} ${P(ox + v[2]!, oy + v[3]!)} ${P(ox + v[4]!, oy + v[5]!)}`; cx = ox + v[4]!; cy = oy + v[5]!; }
    else if (up === "Q") { out += `Q${P(ox + v[0]!, oy + v[1]!)} ${P(ox + v[2]!, oy + v[3]!)}`; cx = ox + v[2]!; cy = oy + v[3]!; }
    else { // A: radii scale, sweep stays
      out += `A${round2(v[0]! * scale)} ${round2(v[1]! * scale)} ${round2(v[2]! + rotDeg)} ${v[3]} ${v[4]} ${P(ox + v[5]!, oy + v[6]!)}`; cx = ox + v[5]!; cy = oy + v[6]!;
    }
  }
  return out;
}

// ---- gauge-card-pro additions ----------------------------------------------------------------------------

/** A colour that is a string or `{ light, dark }`. */
export function themed(v: unknown, dark: boolean): unknown {
  if (isObj(v) && ("light" in v || "dark" in v)) return dark ? v.dark ?? v.light : v.light ?? v.dark;
  return v;
}

/** Parses a rendered template that returned a list or a dict (as `tojson`) or text. */
export function parseJson(text: string): unknown {
  const t = text.trim();
  if (!t || (t[0] !== "[" && t[0] !== "{")) return undefined;
  try { return JSON.parse(t); } catch { try { return JSON.parse(t.replace(/'/g, '"').replace(/\bNone\b/g, "null").replace(/\bTrue\b/g, "true").replace(/\bFalse\b/g, "false")); } catch { return undefined; } }
}

export interface Stop { pos: number; color: string }
/** Segments as colour stops over 0..1. `from` colours sit at the midpoint to the next segment (the original blends them there); `pos` stops are exact. */
export function stopsOf(raw: unknown, min: number, max: number): { stops: Stop[]; froms: { from: number; color: string }[] } {
  const stops: Stop[] = [], froms: { from: number; color: string }[] = [];
  if (!Array.isArray(raw)) return { stops, froms };
  const span = max - min || 1;
  const frac = (v: unknown): number | undefined => {
    if (typeof v === "string" && v.trim().endsWith("%")) { const n = numOf(v.trim().slice(0, -1)); return n === undefined ? undefined : n / 100; }
    const n = numOf(v);
    return n === undefined ? undefined : (n - min) / span;
  };
  const list = raw.filter(isObj).map((o) => ({ o, color: colourOf(o.color) })).filter((x) => x.color);
  list.forEach(({ o, color }, i) => {
    if (o.pos !== undefined) {
      const p = typeof o.pos === "string" && o.pos.trim().endsWith("%") ? numOf(o.pos.trim().slice(0, -1))! / 100 : numOf(o.pos);
      if (p !== undefined) stops.push({ pos: p, color: color! });
    } else {
      const f = frac(o.from);
      if (f === undefined) return;
      const next = list[i + 1] ? frac(list[i + 1]!.o.from ?? list[i + 1]!.o.pos) ?? 1 : 1;
      froms.push({ from: min + f * span, color: color! });
      stops.push({ pos: clamp((f + next) / 2, f, Math.max(f, next)), color: color! });
    }
  });
  stops.sort((a, b) => a.pos - b.pos);
  froms.sort((a, b) => a.from - b.from);
  return { stops, froms };
}
export function colorAtPos(stops: Stop[], p: number): string | undefined {
  if (!stops.length) return undefined;
  if (p <= stops[0]!.pos) return stops[0]!.color;
  for (let i = 1; i < stops.length; i++) if (p <= stops[i]!.pos) { const a = stops[i - 1]!, b = stops[i]!; return mix(a.color, b.color, (p - a.pos) / (b.pos - a.pos || 1)); }
  return stops[stops.length - 1]!.color;
}
