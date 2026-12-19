// Pure helpers of the clock weather card: CSS lengths, colours, gradients, units, forecast selection.
import { clamp, convertSpeed, convertTemp, fmtNumber, isObj, numOf, str, type Obj } from "./weather.ts";

export interface Len { width: number; viewportWidth: number; viewportHeight: number }

/** A CSS length (`px`, `rem`, `em`, `vh`, `vw`, `%` of half the card width) in points. */
export function lengthOf(v: unknown, fallback: number, l: Len): number {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  const m = typeof v === "string" ? /^\s*(-?[0-9]*\.?[0-9]+)\s*(px|rem|em|vh|vw|%)?\s*$/.exec(v) : null;
  if (!m) return fallback;
  const n = Number(m[1]);
  switch (m[2]) {
    case "rem": case "em": return n * 16;
    case "vh": return (n * l.viewportHeight) / 100;
    case "vw": return (n * l.viewportWidth) / 100;
    case "%": return (n * l.width) / 200;
    default: return n;
  }
}

const NAMED: Record<string, string> = { red: "#f44336", green: "#4caf50", blue: "#2196f3", yellow: "#ffeb3b", orange: "#ff9800", purple: "#9c27b0", grey: "#9e9e9e", gray: "#9e9e9e", white: "#ffffff", black: "#000000", pink: "#e91e63", teal: "#009688" };
const VARS: Record<string, string> = { "--primary-text-color": "primary", "--secondary-text-color": "secondary", "--primary-color": "accent", "--accent-color": "accent", "--info-color": "accent", "--warning-color": "warning", "--error-color": "error", "--success-color": "success" };

export function rgbOf(v: unknown): [number, number, number] | undefined {
  if (typeof v !== "string") return undefined;
  const s = v.trim().toLowerCase();
  let m = /^#([0-9a-f]{3})$/.exec(s);
  if (m) return [...m[1]!].map((c) => parseInt(c + c, 16)) as [number, number, number];
  m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/.exec(s);
  if (m) return [parseInt(m[1]!.slice(0, 2), 16), parseInt(m[1]!.slice(2, 4), 16), parseInt(m[1]!.slice(4, 6), 16)];
  const r = /^rgba?\(\s*([0-9.]+)[ ,]+([0-9.]+)[ ,]+([0-9.]+)/.exec(s);
  if (r) return [clamp(Math.round(Number(r[1])), 0, 255), clamp(Math.round(Number(r[2])), 0, 255), clamp(Math.round(Number(r[3])), 0, 255)];
  return NAMED[s] ? rgbOf(NAMED[s]) : undefined;
}
const hex2 = (n: number) => Math.round(n).toString(16).padStart(2, "0");
export const hexOf = (c: [number, number, number]) => `#${hex2(c[0])}${hex2(c[1])}${hex2(c[2])}`;

/** A colour prop value: hex for CSS colours, a token for theme variables. */
export function colourOf(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  const var_ = /^var\(\s*(--[a-z-]+)/i.exec(v.trim());
  if (var_) return VARS[var_[1]!.toLowerCase()];
  const c = rgbOf(v);
  return c ? hexOf(c) : undefined;
}

export interface Stop { at: number; rgb: [number, number, number] }
export const DEFAULT_GRADIENT: Record<string, string> = { "-10": "#78A2CC", "0": "#A4C3D2", "10": "#79D2B3", "20": "#FCF570", "30": "#FF964F", "40": "#FFC09F" };
/** `{ value: colour }` as sorted stops; invalid entries are dropped. */
export function stopsOf(raw: unknown, fallback: Record<string, string> = DEFAULT_GRADIENT): Stop[] {
  const out: Stop[] = [];
  if (isObj(raw)) for (const [k, v] of Object.entries(raw)) { const at = numOf(k), rgb = rgbOf(v); if (at !== undefined && rgb) out.push({ at, rgb }); }
  if (out.length === 0 && raw !== fallback) return stopsOf(fallback, fallback);
  return out.sort((a, b) => a.at - b.at);
}
/** Linear interpolation between the stops; clamped outside. */
export function gradientAt(stops: Stop[], v: number): string {
  if (stops.length === 0) return "#888888";
  if (v <= stops[0]!.at) return hexOf(stops[0]!.rgb);
  const last = stops[stops.length - 1]!;
  if (v >= last.at) return hexOf(last.rgb);
  for (let i = 1; i < stops.length; i++) {
    const a = stops[i - 1]!, b = stops[i]!;
    if (v <= b.at) { const t = (v - a.at) / (b.at - a.at || 1); return hexOf([0, 1, 2].map((j) => a.rgb[j]! + (b.rgb[j]! - a.rgb[j]!) * t) as [number, number, number]); }
  }
  return hexOf(last.rgb);
}
/** Badge colour: the highest band the value reaches. */
export function bandColour(raw: unknown, value: number | undefined): string | undefined {
  if (value === undefined || !isObj(raw)) return undefined;
  let best: { at: number; c: string } | undefined;
  for (const [k, v] of Object.entries(raw)) { const at = numOf(k), rgb = rgbOf(v); if (at !== undefined && rgb && value >= at && (!best || at > best.at)) best = { at, c: hexOf(rgb) }; }
  return best?.c;
}
/** Black or white text, whichever reads better on `bg`. */
export function textOn(bg: string): string {
  const c = rgbOf(bg) ?? [128, 128, 128];
  return (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255 > 0.6 ? "#000000" : "#ffffff";
}

const TEMP_KEYS = new Set(["temperature", "apparent_temperature", "dew_point", "templow"]);
export const isTempAttr = (a: string) => TEMP_KEYS.has(a);

/** The unit shown after a weather attribute. */
export function weatherUnit(attr: string, w: Obj, tempUnit: string): string | undefined {
  if (isTempAttr(attr)) return tempUnit;
  if (attr === "pressure") return str(w.pressure_unit);
  if (attr === "wind_speed" || attr === "wind_gust_speed") return str(w.wind_speed_unit);
  if (attr === "visibility") return str(w.visibility_unit);
  if (attr === "precipitation") return str(w.precipitation_unit);
  if (attr === "humidity" || attr === "cloud_coverage" || attr === "precipitation_probability") return "%";
  if (attr === "wind_bearing") return "°";
  return str(w[`${attr}_unit`]);
}

export interface Fmt { locale: string; round: boolean }
/** A temperature in `to`, rounded or with at most one decimal. */
export function tempText(v: number, from: string | undefined, to: string, f: Fmt): string {
  const c = convertTemp(v, from, to);
  return fmtNumber(f.round ? Math.round(c) : c, f.locale, f.round ? 0 : 1);
}

/** The card's temperature unit: the option (`celsius` / `fahrenheit`), else the weather entity's. */
export function tempUnitOf(option: unknown, weather: Obj): string {
  if (option === "celsius") return "°C";
  if (option === "fahrenheit") return "°F";
  return str(weather.temperature_unit) ?? "°C";
}

/** One value of a weather attribute, converted for display; undefined when not numeric. */
export function convertAttr(attr: string, v: number, w: Obj, tempUnit: string): number {
  if (isTempAttr(attr)) return convertTemp(v, str(w.temperature_unit), tempUnit);
  return v;
}
export { convertSpeed };

export interface Col { t: number; kind: "item" | "sun"; item?: Obj; rising?: boolean }

/** The forecast items of the list/strip from now on: hourly from the current hour (first is "now"), daily from today. */
export function dayKey(f: { y: number; mo: number; d: number }) { return f.y * 10000 + f.mo * 100 + f.d; }
