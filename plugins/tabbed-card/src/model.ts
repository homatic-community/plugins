import type { JSONValue } from "@homatic/sdk";

export interface Attributes {
  label?: string;
  icon?: string;
  isFadingIndicator?: boolean;
  minWidth?: boolean;
  isMinWidthIndicator?: boolean;
  stacked?: boolean;
}
export type Styles = Record<string, JSONValue>;
export interface Tab { card?: JSONValue; styles?: Styles; attributes?: Attributes }
export interface Config {
  options?: { defaultTabIndex?: number };
  styles?: Styles;
  attributes?: Attributes;
  tabs?: JSONValue;
}

/** The tab bar is one row; more tabs than this don't fit the node budget with their content. */
export const MAX_TABS = 20;

const obj = (v: unknown): Record<string, JSONValue> => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, JSONValue>) : {});

/** The attributes of a tab: the card's own, overridden by the tab's. */
export function attributesOf(config: Config, tab: Tab): Attributes {
  return { ...obj(config.attributes), ...obj(tab.attributes) };
}

/** The CSS custom properties of a tab: the card's own, overridden by the tab's. */
export function stylesOf(config: Config, tab: Tab): Styles {
  return { ...obj(config.styles), ...obj(tab.styles) };
}

export const hasCard = (t: Tab): boolean => {
  const c = obj(t.card);
  return typeof c.type === "string" && c.type !== "";
};

/** `defaultTabIndex`, kept inside the tabs (0 when it isn't a whole number). */
export function startIndex(config: Config, count: number): number {
  const i = config.options?.defaultTabIndex;
  return typeof i === "number" && Number.isInteger(i) && i >= 0 && i < count ? i : 0;
}

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const RGB = /^rgba?\(\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*(?:[,/]\s*([\d.]+%?)\s*)?\)$/i;
const h2 = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");

/** A CSS colour the primitives take: `#rgb`, `#rrggbb`, `#rrggbbaa` and `rgb()`/`rgba()`; undefined for anything else
 *  (named colours and `var()` have no meaning in the app). */
export function cssColor(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  const s = v.trim();
  if (HEX.test(s)) {
    if (s.length === 4) return `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`.toLowerCase();
    return s.toLowerCase();
  }
  const m = RGB.exec(s);
  if (!m) return undefined;
  let a = 1;
  if (m[4] !== undefined) a = m[4].endsWith("%") ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
  return `#${h2(+m[1]!)}${h2(+m[2]!)}${h2(+m[3]!)}${a >= 1 ? "" : h2(a * 255)}`;
}

/** `14px` or `14` as a point size. */
export function cssSize(v: unknown): number | undefined {
  const n = typeof v === "number" ? v : typeof v === "string" && /^\s*\d+(\.\d+)?(px)?\s*$/.test(v) ? parseFloat(v) : NaN;
  return n >= 8 && n <= 96 ? n : undefined;
}
