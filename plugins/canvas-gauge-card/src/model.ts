import { arcPath } from "@homatic/sdk";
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
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const round2 = (n: number) => Math.round(n * 100) / 100;

const NAMED: Record<string, string> = {
  red: "#ff0000", green: "#008000", blue: "#0000ff", yellow: "#ffff00", orange: "#ffa500", purple: "#800080", pink: "#ffc0cb", white: "#ffffff", black: "#000000",
  grey: "#808080", gray: "#808080", cyan: "#00ffff", magenta: "#ff00ff", lime: "#00ff00", gold: "#ffd700", teal: "#008080", silver: "#c0c0c0", navy: "#000080", brown: "#a52a2a", transparent: "#00000000",
  lightgray: "#d3d3d3", lightgrey: "#d3d3d3", darkgray: "#a9a9a9", darkgrey: "#a9a9a9", whitesmoke: "#f5f5f5", gainsboro: "#dcdcdc", lightcoral: "#f08080", lightsalmon: "#ffa07a",
};
const hex2 = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, "0");
/** A CSS colour (hex, rgb(a), a common name) as `#rrggbb` or `#rrggbbaa`. Theme tokens pass through. */
export function cssColor(v: unknown): string | undefined {
  const t = str(v)?.toLowerCase();
  if (!t) return undefined;
  if (["primary", "secondary", "accent", "on", "off", "success", "warning", "error"].includes(t)) return t;
  let m = /^#([0-9a-f]{3,4})$/.exec(t);
  if (m) return "#" + m[1]!.split("").map((c) => c + c).join("");
  if (/^#[0-9a-f]{6}([0-9a-f]{2})?$/.test(t)) return t;
  m = /^rgba?\(([^)]*)\)$/.exec(t);
  if (m) {
    const p = m[1]!.split(/[\s,/]+/).filter(Boolean);
    if (p.length >= 3) {
      const ch = (x: string) => (x.endsWith("%") ? (Number(x.slice(0, -1)) * 255) / 100 : Number(x));
      const a = p[3] !== undefined ? (p[3].endsWith("%") ? Number(p[3].slice(0, -1)) / 100 : Number(p[3])) : 1;
      if ([ch(p[0]!), ch(p[1]!), ch(p[2]!)].every(Number.isFinite)) return "#" + [ch(p[0]!), ch(p[1]!), ch(p[2]!)].map(hex2).join("") + (a < 1 ? hex2(a * 255) : "");
    }
  }
  return NAMED[t];
}
/** The opacity inside an `#rrggbbaa` colour, and the colour without it. */
export const splitAlpha = (c: string | undefined): { color: string | undefined; alpha: number } =>
  c && /^#[0-9a-f]{8}$/.test(c) ? { color: c.slice(0, 7), alpha: parseInt(c.slice(7), 16) / 255 } : { color: c, alpha: 1 };

export const pt = (cx: number, cy: number, r: number, deg: number): [number, number] => { const a = (deg * Math.PI) / 180; return [cx + r * Math.sin(a), cy - r * Math.cos(a)]; };
export function arcD(cx: number, cy: number, r: number, start: number, sweep: number): string {
  return sweep <= 0 ? "" : arcPath(cx, cy, r, start, start + sweep);
}
export function circle(cx: number, cy: number, r: number): string {
  return arcPath(cx, cy, r, 0, 360);
}

/** canvas-gauges' value box text: integer digits padded with zeros, `dec` decimals. */
export function boxText(v: number, int: number, dec: number): string {
  const fixed = Math.abs(v).toFixed(dec);
  const [i, d] = fixed.split(".");
  return `${v < 0 ? "-" : ""}${i!.padStart(int, "0")}${d ? "." + d : ""}`;
}

export interface Highlight { from: number; to: number; color: string }
export const DEFAULT_HIGHLIGHTS = [{ from: 20, to: 60, color: "#eeeeee" }, { from: 60, to: 80, color: "#cccccc" }, { from: 80, to: 100, color: "#999999" }];
export function highlightsOf(raw: unknown): Highlight[] | undefined {
  if (raw === false) return [];
  if (!Array.isArray(raw)) return undefined;
  const out: Highlight[] = [];
  for (const h of raw) {
    if (!isObj(h)) continue;
    const from = numOf(h.from), to = numOf(h.to), color = cssColor(h.color);
    if (from !== undefined && to !== undefined && color) out.push({ from, to, color });
  }
  return out;
}

/** A card dimension: `125`, `"125"`, `"125px"`; percentages and em are resolved by the caller. */
export function lengthOf(v: unknown, whole: number, emPt = 14): number | undefined {
  if (typeof v === "number") return Number.isFinite(v) ? v : undefined;
  const t = str(v);
  if (!t) return undefined;
  const m = /^(-?\d*\.?\d+)\s*(px|%|em|rem|pt)?$/.exec(t);
  if (!m) return undefined;
  const n = Number(m[1]);
  return m[2] === "%" ? (n * whole) / 100 : m[2] === "em" || m[2] === "rem" ? n * emPt : n;
}

/** Arcs of one circle that stay above the line y = `limit` (the card height crops the gauge: a plugin cannot clip drawings). */
export function clippedArcs(cx: number, cy: number, r: number, start: number, sweep: number, limit: number): string {
  const c = (cy - limit) / r; // cos(a) must be at least this for y = cy - r cos(a) <= limit
  if (c >= 1) return "";
  if (c <= -1) return arcD(cx, cy, r, start, sweep);
  const theta = (Math.acos(c) * 180) / Math.PI;
  let d = "";
  for (let k = -2; k <= 2; k++) {
    const lo = Math.max(start, -theta + 360 * k), hi = Math.min(start + sweep, theta + 360 * k);
    if (hi - lo > 0.05) d += arcD(cx, cy, r, lo, hi - lo);
  }
  return d;
}
/** A disc cut at `limit` (everything below that y is dropped). */
export function clippedDisc(cx: number, cy: number, r: number, limit: number): string {
  if (limit >= cy + r) return circle(cx, cy, r);
  if (limit <= cy - r) return "";
  const dy = limit - cy, dx = Math.sqrt(r * r - dy * dy);
  return `M${round2(cx - dx)} ${round2(limit)}A${round2(r)} ${round2(r)} 0 ${dy > 0 ? 1 : 0} 1 ${round2(cx + dx)} ${round2(limit)}Z`;
}
