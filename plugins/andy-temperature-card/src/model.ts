// Pure helpers of the thermometer card: config columns, intervals, colours, thermometer geometry, statistics.
import type { JSONValue } from "@homatic/sdk";
import { hexOf, rgbOf } from "./colors.ts";

export type Obj = Record<string, JSONValue>;
export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
export const str = (v: unknown) => (typeof v === "string" && v.trim() !== "" ? v.trim() : undefined);
export const numOf = (v: unknown): number | undefined => {
  if (typeof v === "number") return Number.isFinite(v) ? v : undefined;
  if (typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v))) return Number(v);
  return undefined;
};
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export interface Interval { to: number; color: string; outline: string; value_color?: string; gradient?: { from: string; to: string } }
export const DEFAULT_INTERVALS: Interval[] = [
  { to: 0, color: "#2b6cff", outline: "#ffffff" }, { to: 10, color: "#39c0ff", outline: "#ffffff" }, { to: 20, color: "#22c55e", outline: "#ffffff" },
  { to: 30, color: "#f59e0b", outline: "#ffffff" }, { to: 100, color: "#ef4444", outline: "#ffffff" },
];
const hex = (v: unknown, fallback: string) => { const c = rgbOf(v); return c ? hexOf(c) : fallback; };

/** Intervals sorted by `to`; invalid entries dropped, colours normalised. */
export function intervalsOf(raw: unknown): Interval[] {
  const list = (Array.isArray(raw) ? raw : []).filter(isObj).map((i): Interval | undefined => {
    const to = numOf(i.to);
    if (to === undefined) return undefined;
    const color = hex(i.color, "#22c55e");
    const g = isObj(i.gradient) && i.gradient.enabled === true ? { from: hex(i.gradient.from, color), to: hex(i.gradient.to, hex(i.gradient.from, color)) } : undefined;
    return { to, color, outline: hex(i.outline, "#ffffff"), value_color: rgbOf(i.value_color) ? hex(i.value_color, "#ffffff") : undefined, gradient: g };
  }).filter((x): x is Interval => !!x);
  return (list.length ? list : DEFAULT_INTERVALS).sort((a, b) => a.to - b.to);
}
/** The first interval whose `to` the value does not exceed, else the last. */
export const intervalFor = (list: Interval[], v: number): Interval => list.find((i) => v <= i.to) ?? list[list.length - 1]!;

/** The columns of the card: `columns` (each with the single-card options), or the legacy single config. */
export function columnsOf(c: Obj): Obj[] {
  if (Array.isArray(c.columns) && c.columns.some(isObj)) return c.columns.filter(isObj).slice(0, 6);
  return c.entity ? [c] : [];
}

/** Fill fraction 0–1. */
export const fraction = (v: number, min: number, max: number) => (max === min ? 0 : clamp((v - min) / (max - min), 0, 1));

export interface Therm { outline: string; liquid: string[]; bulb: string; w: number; h: number; ticks: number[] }
/**
 * A thermometer in a `w`×`h` box: a tube with a bulb at one end. Vertical: bulb at the bottom, the liquid rises.
 * Horizontal: bulb at the left. Returns path strings in that box.
 */
export function thermometer(vertical: boolean, f: number, tubeLen: number, bulbR = 17, tubeW = 14): Therm {
  const half = tubeW / 2;
  const join = Math.sqrt(bulbR * bulbR - half * half);
  const cx = bulbR + 4; // across
  const top = 4;
  const bulbC = top + tubeLen;
  const joinAt = bulbC - join;
  const size = bulbC + bulbR + 4;
  const P = (a: number, c: number) => (vertical ? `${r1(c)} ${r1(a)}` : `${r1(size - a)} ${r1(c)}`);
  const outline = `M${P(joinAt, cx - half)}L${P(top + half, cx - half)}A${half} ${half} 0 0 1 ${P(top + half, cx + half)}L${P(joinAt, cx + half)}A${bulbR} ${bulbR} 0 1 1 ${P(joinAt, cx - half)}Z`;
  const levelA = joinAt - f * (joinAt - top - half);
  const liquidTube = `M${P(joinAt + 1, cx - half + 2)}L${P(levelA, cx - half + 2)}L${P(levelA, cx + half - 2)}L${P(joinAt + 1, cx + half - 2)}Z`;
  const r = bulbR - 3;
  const bulb = `M${P(bulbC - r, cx)}A${r} ${r} 0 1 1 ${P(bulbC + r, cx)}A${r} ${r} 0 1 1 ${P(bulbC - r, cx)}Z`;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => joinAt - t * (joinAt - top - half));
  return { outline, liquid: [liquidTube], bulb, w: vertical ? cx * 2 : size, h: vertical ? size : cx * 2, ticks };
}
const r1 = (n: number) => Math.round(n * 10) / 10;

export interface Stats { min: number; avg: number; max: number; samples: number }
export function statsOf(values: number[]): Stats | undefined {
  const v = values.filter((x) => Number.isFinite(x));
  if (!v.length) return undefined;
  return { min: Math.min(...v), max: Math.max(...v), avg: v.reduce((a, b) => a + b, 0) / v.length, samples: v.length };
}

export type Period = "hours" | "today" | "yesterday" | "7d" | "30d";
export const periodOf = (v: unknown): Period => (v === "today" || v === "yesterday" || v === "7d" || v === "30d" ? v : "hours");
/** The history window of a period: rolling hours, or a day boundary pair. */
export function windowOf(period: Period, hours: number, now: number): { hours?: number; start?: number; end?: number } {
  const d = new Date(now);
  const sod = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  switch (period) {
    case "today": return { start: sod, end: now };
    case "yesterday": return { start: sod - 86400000, end: sod };
    case "7d": return { hours: 168 };
    case "30d": return { hours: 720 };
    default: return { hours: clamp(hours, 1, 720) };
  }
}

export const fmt = (v: number, decimals: number, language: string) => {
  try { return new Intl.NumberFormat(language, { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(v); } catch { return v.toFixed(decimals); }
};
