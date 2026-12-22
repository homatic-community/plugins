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
  return HA_PALETTE[t] ?? NAMED[t];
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

// ---- entity-progress-card ----------------------------------------------------------------------------

export interface Zone { min: number; max: number; color: string; icon?: string }
const z = (list: [number, number, string][]): Zone[] => list.map(([min, max, color]) => ({ min, max, color }));
/** The built-in themes as colour zones (percent unless noted), from the Theme Guide's tables. */
export const THEMES: Record<string, Zone[]> = {
  critical_when_low: z([[0, 10, "red"], [10, 20, "orange"], [20, 30, "yellow"], [30, 100, "green"]]),
  optimal_when_low: z([[0, 20, "green"], [20, 40, "light-green"], [40, 60, "yellow"], [60, 80, "orange"], [80, 100, "red"]]),
  critical_when_high: z([[0, 70, "green"], [70, 80, "yellow"], [80, 90, "orange"], [90, 100, "red"]]),
  optimal_when_high: z([[0, 20, "red"], [20, 40, "orange"], [40, 60, "yellow"], [60, 80, "light-green"], [80, 100, "green"]]),
  critical_when_extreme: z([[0, 10, "red"], [10, 20, "orange"], [20, 30, "yellow"], [30, 70, "green"], [70, 80, "yellow"], [80, 90, "orange"], [90, 100, "red"]]),
  critical_when_extreme_center: z([[-100, -80, "red"], [-80, -60, "orange"], [-60, -40, "yellow"], [-40, 40, "green"], [40, 60, "yellow"], [60, 80, "orange"], [80, 100, "red"]]),
  light: z([[0, 25, "#877F67"], [25, 50, "#C3B382"], [50, 100, "#FFE79E"]]),
  temperature: z([[-50, -20, "indigo"], [-20, -2, "blue"], [-2, 2, "light-blue"], [2, 15, "cyan"], [15, 20, "teal"], [20, 25, "green"], [25, 27, "yellow"], [27, 30, "amber"], [30, 100, "red"]]),
  humidity: z([[0, 20, "red"], [20, 30, "orange"], [30, 40, "yellow"], [40, 60, "green"], [60, 70, "light-blue"], [70, 80, "indigo"], [80, 100, "deep-purple"]]),
  voc: z([[0, 300, "green"], [300, 500, "yellow"], [500, 3000, "orange"], [3000, 25000, "red"], [25000, 50000, "deep-purple"]]),
  pm25: z([[0, 12, "green"], [12, 35, "yellow"], [35, 55, "orange"], [55, 150, "red"], [150, 200, "deep-purple"]]),
};
THEMES.battery_adaptive = [...THEMES.critical_when_low!.slice(0, 3), THEMES.critical_when_low![3]!];
/** The `theme` range of the real-unit themes. */
export const THEME_RANGE: Record<string, [number, number]> = { temperature: [-50, 100], voc: [0, 50000], pm25: [0, 200] };
export const THEME_ICON: Record<string, (v: number) => string> = {
  light: (v) => (v >= 50 ? "mdi:lightbulb" : "mdi:lightbulb-outline"),
  temperature: () => "mdi:thermometer",
  humidity: () => "mdi:water-percent",
  voc: () => "mdi:molecule",
  pm25: () => "mdi:blur",
};

export function zonesOf(theme: unknown, custom: unknown): Zone[] | undefined {
  if (Array.isArray(custom)) {
    const out: Zone[] = [];
    for (const c of custom) if (isObj(c) && numOf(c.min) !== undefined && numOf(c.max) !== undefined) out.push({ min: numOf(c.min)!, max: numOf(c.max)!, color: colourOf(c.bar_color) ?? colourOf(c.color) ?? "accent", icon: str(c.icon) });
    if (out.length) return out;
  }
  const t = str(theme);
  return t && THEMES[t] ? THEMES[t]!.map((x) => ({ ...x, color: colourOf(x.color) ?? x.color })) : undefined;
}
export function zoneAt(zones: Zone[], v: number): Zone | undefined {
  return zones.find((x) => v >= x.min && v < x.max) ?? (v >= zones[zones.length - 1]!.max ? zones[zones.length - 1] : v <= zones[0]!.min ? zones[0] : undefined);
}
export const SIZES: Record<string, number> = { xsmall: 3, small: 6, medium: 10, large: 16, xlarge: 26 };

export function relativeTime(fromMs: number, nowMs: number): string {
  const s = Math.max(0, Math.round((nowMs - fromMs) / 1000));
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
}
