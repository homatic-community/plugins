import type { JSONValue } from "@homatic/sdk";

export interface Config {
  title?: string;
  icon?: string;
  expanded?: boolean;
  "auto-close"?: number;
  "storage-id"?: string;
  "arrow-color"?: string;
  "icon-rotate-degree"?: string;
  "header-color"?: string;
  "button-background"?: string;
  "expander-card-background"?: string;
  "expander-card-background-expanded"?: string;
  padding?: string | number;
  "expanded-gap"?: string | number;
  "child-padding"?: string | number;
  "child-margin-top"?: string | number;
  cards?: JSONValue;
}

export const DEFAULT_ICON = "mdi:chevron-down";
/** The node budget is 500; this many children is plenty. */
export const MAX_CARDS = 100;
export const STORAGE_KEY = "expanded";
export const STORAGE_BYTES = 2048;

export const isCard = (c: unknown): boolean =>
  typeof c === "object" && c !== null && !Array.isArray(c) && typeof (c as { type?: unknown }).type === "string" && (c as { type: string }).type !== "";

/** expander-card's own templates are JavaScript (`[[[ … ]]]`); other text, Jinja-looking or not, is shown as written. */
export const isTemplate = (v: unknown): boolean => typeof v === "string" && v.includes("[[[");

/** A CSS length (`1em`, `0.6em`, `8px`, `12`) as points; undefined when it isn't one. `em`/`rem` count 16 points. */
export function cssLength(v: unknown, max: number): number | undefined {
  let n = NaN;
  if (typeof v === "number") n = v;
  else if (typeof v === "string") {
    const m = /^\s*(-?\d*\.?\d+)\s*(px|em|rem)?\s*$/.exec(v);
    if (m) n = parseFloat(m[1]!) * (m[2] === "em" || m[2] === "rem" ? 16 : 1);
  }
  return Number.isFinite(n) ? Math.max(0, Math.min(max, Math.round(n * 10) / 10)) : undefined;
}

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const RGB = /^rgba?\(\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*(?:[,/]\s*([\d.]+%?)\s*)?\)$/i;
const h2 = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");

/** A CSS colour the primitives take (`#rgb`, `#rrggbb`, `#rrggbbaa`, `rgb()`/`rgba()`); undefined for the rest. */
export function cssColor(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  const s = v.trim();
  if (HEX.test(s)) return s.length === 4 ? `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`.toLowerCase() : s.toLowerCase();
  const m = RGB.exec(s);
  if (!m) return undefined;
  let a = 1;
  if (m[4] !== undefined) a = m[4].endsWith("%") ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
  return `#${h2(+m[1]!)}${h2(+m[2]!)}${h2(+m[3]!)}${a >= 1 ? "" : h2(a * 255)}`;
}

/** Seconds of `auto-close` as milliseconds (0 = off). */
export function autoCloseMs(v: unknown): number {
  return typeof v === "number" && v > 0 ? Math.min(v, 86400) * 1000 : 0;
}

/** Whether the default chevron is turned over: `icon-rotate-degree` defaults to 180deg, and 180 turns a chevron-down
 *  into a chevron-up. Other angles can't be drawn. */
export function rotates(c: Config): boolean {
  const d = c["icon-rotate-degree"];
  const deg = d === undefined ? 180 : typeof d === "string" ? parseFloat(d) : NaN;
  return deg === 180 || deg === -180;
}
