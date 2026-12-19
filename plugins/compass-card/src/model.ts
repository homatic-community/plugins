import { arcPath } from "@homatic/sdk";
import type { HassEntity, JSONValue } from "@homatic/sdk";

export type Obj = Record<string, JSONValue>;
export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
export const str = (v: unknown): string | undefined => (typeof v === "string" && v.trim() !== "" ? v.trim() : undefined);
export const numOf = (v: unknown): number | undefined => {
  if (typeof v === "number") return Number.isFinite(v) ? v : undefined;
  if (typeof v === "string" && v.trim() !== "") { const n = Number(v); return Number.isFinite(n) ? n : undefined; }
  return undefined;
};
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const round2 = (n: number) => Math.round(n * 100) / 100;

/** The sixteen wind-rose points, N first, clockwise. */
export const ENGLISH = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
const rose = (s: string) => s.split(" ");
/** Abbreviations in the languages of the original card that follow the same 16-point scheme. */
export const ROSES: Record<string, string[]> = {
  en: ENGLISH,
  nl: rose("N NNO NO ONO O OZO ZO ZZO Z ZZW ZW WZW W WNW NW NNW"),
  de: rose("N NNO NO ONO O OSO SO SSO S SSW SW WSW W WNW NW NNW"),
  hu: rose("É ÉÉK ÉK KÉK K KDK DK DDK D DDNy DNy NyDNy Ny NyÉNy ÉNy ÉÉNy"),
  fr: rose("N NNE NE ENE E ESE SE SSE S SSO SO OSO O ONO NO NNO"),
  es: rose("N NNE NE ENE E ESE SE SSE S SSO SO OSO O ONO NO NNO"),
  it: rose("N NNE NE ENE E ESE SE SSE S SSO SO OSO O ONO NO NNO"),
  pt: rose("N NNE NE ENE L ESE SE SSE S SSO SO OSO O ONO NO NNO"),
  da: rose("N NNØ NØ ØNØ Ø ØSØ SØ SSØ S SSV SV VSV V VNV NV NNV"),
  no: rose("N NNØ NØ ØNØ Ø ØSØ SØ SSØ S SSV SV VSV V VNV NV NNV"),
  sv: rose("N NNO NO ONO O OSO SO SSO S SSV SV VSV V VNV NV NNV"),
  pl: ENGLISH,
  cz: rose("S SSV SV VSV V VJV JV JJV J JJZ JZ ZJZ Z ZSZ SZ SSZ"),
  sk: rose("S SSV SV VSV V VJV JV JJV J JJZ JZ ZJZ Z ZSZ SZ SSZ"),
  sl: rose("S SSV SV VSV V VJV JV JJV J JJZ JZ ZJZ Z ZSZ SZ SSZ"),
  ru: rose("С ССВ СВ ВСВ В ВЮВ ЮВ ЮЮВ Ю ЮЮЗ ЮЗ ЗЮЗ З ЗСЗ СЗ ССЗ"),
};
export const LANGUAGES = Object.keys(ROSES);
export const roseFor = (lang: string | undefined, fallback: string): string[] => {
  for (const l of [lang, fallback]) {
    if (!l) continue;
    const k = l.toLowerCase().replace("_", "-");
    if (ROSES[k]) return ROSES[k]!;
    const short = k.split("-")[0]!;
    if (ROSES[short]) return ROSES[short]!;
  }
  return ENGLISH;
};

/** Degrees of a direction state: a number (any size, wrapped to 0-360), or a rose abbreviation. */
export function directionOf(raw: unknown, rose: string[]): number | undefined {
  const n = numOf(raw);
  if (n !== undefined) return ((n % 360) + 360) % 360;
  if (typeof raw !== "string") return undefined;
  const t = raw.trim().toUpperCase();
  for (const list of [rose, ENGLISH]) {
    const i = list.findIndex((a) => a.toUpperCase() === t);
    if (i >= 0) return i * 22.5;
  }
  return undefined;
}
export const abbreviation = (deg: number, rose: string[]) => rose[Math.round(deg / 22.5) % 16]!;

/** The part of a style a dynamic style can change. */
export interface Style { color?: string; show?: boolean; image?: string; size?: number; radius?: number; opacity?: number; background_image?: string }
const STYLE_KEYS = ["color", "show", "image", "size", "radius", "opacity", "background_image"] as const;

export function pickStyle(o: unknown): Style {
  const out: Style = {};
  if (!isObj(o)) return out;
  if (str(o.color)) out.color = str(o.color);
  if (typeof o.show === "boolean") out.show = o.show;
  if (typeof o.image === "string") out.image = o.image;
  if (typeof o.background_image === "string") out.background_image = o.background_image;
  for (const k of ["size", "radius", "opacity"] as const) { const n = numOf(o[k]); if (n !== undefined) out[k] = n; }
  return out;
}

export interface Band { from: number; style: Style }
export interface Dynamic { sensor?: string; attribute?: string; bands: Band[]; unknown?: Style }

/** `dynamic_style` is an object, or a list of objects. */
export function dynamicsOf(raw: unknown): Dynamic[] {
  const list = Array.isArray(raw) ? raw : raw === undefined ? [] : [raw];
  const out: Dynamic[] = [];
  for (const d of list) {
    if (!isObj(d)) continue;
    const bands: Band[] = [];
    if (Array.isArray(d.bands)) for (const b of d.bands) { const from = isObj(b) ? numOf(b.from_value) : undefined; if (from !== undefined) bands.push({ from, style: pickStyle(b) }); }
    bands.sort((a, b) => a.from - b.from);
    out.push({ sensor: str(d.sensor), attribute: str(d.attribute), bands, unknown: isObj(d.unknown) ? pickStyle(d.unknown) : undefined });
  }
  return out;
}

/** The base style with each dynamic style laid over it: the highest band at or below the value, or `unknown`. */
export function resolveStyle(base: Style, dyns: Dynamic[], valueOf: (d: Dynamic) => number | undefined): Style {
  let out = { ...base };
  for (const d of dyns) {
    const v = valueOf(d);
    let over: Style | undefined;
    if (v === undefined) over = d.unknown;
    else for (const b of d.bands) if (v >= b.from) over = b.style;
    if (over) for (const k of STYLE_KEYS) if (over[k] !== undefined) (out as Record<string, unknown>)[k] = over[k];
  }
  return out;
}

export const readValue = (e: HassEntity, attribute: string | undefined): JSONValue | undefined => (attribute ? e.attributes[attribute] : e.state);
const GONE = new Set(["unavailable", "unknown", "none", ""]);
export const isGone = (v: unknown) => v === undefined || v === null || (typeof v === "string" && GONE.has(v.toLowerCase()));

/** The number text of a value sensor: `decimals` places (default 0), the raw text when it isn't a number. */
export function valueText(raw: JSONValue | undefined, decimals: number): string {
  const n = numOf(raw);
  if (n !== undefined && typeof raw !== "boolean") return n.toFixed(clamp(Math.round(decimals), 0, 10));
  return raw === undefined || raw === null ? "" : String(raw);
}

/** A colour the app takes: a theme token or a hex value. Named CSS colours and `var(--x)` are mapped or dropped. */
const NAMED: Record<string, string> = {
  red: "#ff0000", green: "#008000", blue: "#0000ff", yellow: "#ffff00", orange: "#ffa500", purple: "#800080", pink: "#ffc0cb", white: "#ffffff", black: "#000000",
  grey: "#808080", gray: "#808080", cyan: "#00ffff", magenta: "#ff00ff", lime: "#00ff00", brown: "#a52a2a", teal: "#008080", navy: "#000080", gold: "#ffd700", silver: "#c0c0c0",
};
export function colourOf(v: string | undefined): string | undefined {
  if (!v) return undefined;
  const t = v.trim().toLowerCase();
  if (["primary", "secondary", "accent", "on", "off", "success", "warning", "error"].includes(t)) return t;
  if (/^#[0-9a-f]{6}([0-9a-f]{2})?$/.test(t)) return t;
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(t);
  if (short) return `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`;
  const rgb = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/.exec(t);
  if (rgb) return "#" + [rgb[1], rgb[2], rgb[3]].map((x) => clamp(Number(x), 0, 255).toString(16).padStart(2, "0")).join("");
  if (t === "var(--primary-color)") return "accent";
  if (t === "var(--primary-text-color)") return "primary";
  if (t === "var(--secondary-text-color)") return "secondary";
  return NAMED[t];
}

export const localPath = (v: string | undefined): string | undefined => (v && /^\/local\/(?!.*\.\.)[A-Za-z0-9._~/-]+$/.test(v) ? v : undefined);

export function circlePath(cx: number, cy: number, r: number, startDeg = 0): string {
  return arcPath(cx, cy, r, startDeg, startDeg + 360);
}
