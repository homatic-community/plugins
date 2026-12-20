// Small helpers shared by the card's modules: config coercion and colours.
import type { JSONValue } from "@homatic/sdk";

export type Obj = Record<string, JSONValue>;
export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
export const str = (v: unknown): string | undefined => (typeof v === "string" && v.trim() !== "" ? v.trim() : undefined);
export const numOf = (v: unknown): number | undefined => {
  if (typeof v === "boolean") return undefined;
  if (typeof v === "number") return Number.isFinite(v) ? v : undefined;
  if (typeof v === "string" && v.trim() !== "") { const n = Number(v); return Number.isFinite(n) ? n : undefined; }
  return undefined;
};
export const boolOf = (v: unknown, def: boolean): boolean => (typeof v === "boolean" ? v : v === "true" ? true : v === "false" ? false : def);
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const round1 = (n: number) => Math.round(n * 10) / 10;
export const round2 = (n: number) => Math.round(n * 100) / 100;
export const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : v === undefined || v === null ? [] : [v]);
export const objs = (v: unknown): Obj[] => (Array.isArray(v) ? v.filter(isObj) : []);

/** Jinja templates in config text (`{{ }}` / `{% %}`). */
export const isTemplate = (v: unknown): v is string => typeof v === "string" && (v.includes("{{") || v.includes("{%"));

const hex2 = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, "0");
const NAMED: Record<string, string> = {
  red: "#ff0000", green: "#008000", blue: "#0000ff", yellow: "#ffff00", orange: "#ffa500", purple: "#800080", pink: "#ffc0cb", white: "#ffffff", black: "#000000",
  grey: "#808080", gray: "#808080", cyan: "#00ffff", magenta: "#ff00ff", lime: "#00ff00", gold: "#ffd700", teal: "#008080", brown: "#a52a2a", silver: "#c0c0c0", navy: "#000080", maroon: "#800000", olive: "#808000", aqua: "#00ffff", fuchsia: "#ff00ff", coral: "#ff7f50", crimson: "#dc143c", indigo: "#4b0082", violet: "#ee82ee", turquoise: "#40e0d0", salmon: "#fa8072", khaki: "#f0e68c", lightgreen: "#90ee90", lightblue: "#add8e6", darkgreen: "#006400", darkblue: "#00008b", darkgrey: "#a9a9a9", darkgray: "#a9a9a9", lightgrey: "#d3d3d3", lightgray: "#d3d3d3", darkorange: "#ff8c00", deeppink: "#ff1493", skyblue: "#87ceeb", steelblue: "#4682b4",
};
/** The app's colour tokens as hex, for blending. */
export const TOKEN_HEX: Record<string, string> = { success: "#43a047", warning: "#ffa600", error: "#db4437", accent: "#03a9f4", primary: "#e1e1e1", secondary: "#9e9e9e", on: "#ffc107", off: "#9e9e9e" };
const VARS: Record<string, string> = {
  "--primary-color": "accent", "--accent-color": "accent", "--info-color": "accent", "--success-color": "success", "--state-success-color": "success", "--warning-color": "warning",
  "--error-color": "error", "--state-error-color": "error", "--primary-text-color": "primary", "--secondary-text-color": "secondary", "--disabled-color": "secondary", "--divider-color": "secondary",
  "--state-icon-color": "secondary", "--label-badge-green": "success", "--label-badge-red": "error", "--label-badge-yellow": "warning", "--label-badge-blue": "accent",
  "--energy-grid-consumption-color": "#488fc2", "--energy-grid-return-color": "#8353d1", "--energy-solar-color": "#ff9800", "--energy-battery-in-color": "#f06292", "--energy-battery-out-color": "#4db6ac", "--energy-non-fossil-color": "#0f9d58",
};
/** A colour option: `[r, g, b]`, `#hex`, `rgb()`, a theme token, a HA theme variable or a common CSS name. `undefined` for anything else. */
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
  const v2 = /^var\((--[a-z0-9-]+)/.exec(t);
  if (v2) return VARS[v2[1]!];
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
/** A colour option with a fallback. */
export const colourOr = (v: unknown, def: string): string => colourOf(v) ?? def;

/** A `{{ }}`-free text, or the rendered result. */
export const fmt = (n: number, decimals: number, language = "en"): string => {
  try { return new Intl.NumberFormat(language, { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(n); } catch { return n.toFixed(decimals); }
};
