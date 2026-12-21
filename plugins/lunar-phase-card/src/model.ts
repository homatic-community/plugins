import { arcPath } from "@homatic/sdk";
import type { JSONValue } from "@homatic/sdk";

export type Obj = Record<string, JSONValue>;
export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
export const str = (v: unknown): string | undefined => (typeof v === "string" && v.trim() !== "" ? v.trim() : undefined);
export const numOf = (v: unknown): number | undefined => {
  if (typeof v === "number") return Number.isFinite(v) ? v : undefined;
  if (typeof v === "string" && v.trim() !== "") { const n = Number(v); return Number.isFinite(n) ? n : undefined; }
  return undefined;
};
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const round1 = (n: number) => Math.round(n * 10) / 10;
export const round2 = (n: number) => Math.round(n * 100) / 100;

export const SECTIONS = ["base", "calendar", "horizon", "full_calendar"] as const;
export type Section = (typeof SECTIONS)[number];

/** Data items of the base view, in display order, with the spellings the config may use. */
export const FIELDS = ["moonAge", "moonFraction", "azimuth", "altitude", "distance", "position", "moonRise", "moonSet", "moonHighest", "nextFullMoon", "nextNewMoon", "nextPhase"] as const;
export type Field = (typeof FIELDS)[number] | "phaseName";

const flat = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const ALIASES: Record<string, Field> = {
  phasename: "phaseName", phase: "phaseName", moonage: "moonAge", age: "moonAge", moonfraction: "moonFraction", illumination: "moonFraction", fraction: "moonFraction",
  azimuthdegress: "azimuth", azimuthdegrees: "azimuth", azimuth: "azimuth", altitudedegrees: "altitude", altitude: "altitude", distance: "distance", position: "position",
  moonrise: "moonRise", moonset: "moonSet", moonhighest: "moonHighest", highest: "moonHighest", nextfullmoon: "nextFullMoon", nextnewmoon: "nextNewMoon", nextphase: "nextPhase",
};
export const fieldOf = (v: unknown): Field | undefined => (typeof v === "string" ? ALIASES[flat(v)] : undefined);

export const FONT_SIZES = ["auto", "small", "medium", "large", "x-large", "xx-large"] as const;
const HEADER_PT: Record<string, number> = { auto: 22, small: 15, medium: 18, large: 21, "x-large": 25, "xx-large": 30 };
const LABEL_PT: Record<string, number> = { auto: 12, small: 11, medium: 13, large: 15, "x-large": 17, "xx-large": 20 };
export const headerSize = (v: unknown) => HEADER_PT[typeof v === "string" && v in HEADER_PT ? v : "x-large"]!;
export const labelSize = (v: unknown) => LABEL_PT[typeof v === "string" && v in LABEL_PT ? v : "auto"]!;

export function transform(text: string, style: unknown): string {
  switch (style) {
    case "uppercase": return text.toUpperCase();
    case "lowercase": return text.toLowerCase();
    case "capitalize": return text.replace(/(^|\s)(\S)/g, (_, a: string, b: string) => a + b.toUpperCase());
    default: return text;
  }
}

const NAMED: Record<string, string> = {
  red: "#ff0000", green: "#008000", blue: "#0000ff", yellow: "#ffff00", orange: "#ffa500", purple: "#800080", pink: "#ffc0cb", white: "#ffffff", black: "#000000",
  grey: "#808080", gray: "#808080", cyan: "#00ffff", magenta: "#ff00ff", lime: "#00ff00", gold: "#ffd700", silver: "#c0c0c0",
};
export function colourOf(v: unknown): string | undefined {
  const t = str(v)?.toLowerCase();
  if (!t) return undefined;
  if (["primary", "secondary", "accent", "on", "off", "success", "warning", "error"].includes(t)) return t;
  if (/^#[0-9a-f]{6}([0-9a-f]{2})?$/.test(t)) return t;
  const s = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(t);
  if (s) return `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`;
  const rgb = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/.exec(t);
  if (rgb) return "#" + [rgb[1], rgb[2], rgb[3]].map((x) => clamp(Number(x), 0, 255).toString(16).padStart(2, "0")).join("");
  return NAMED[t];
}

export const localPath = (v: string | undefined): string | undefined => (v && /^\/local\/(?!.*\.\.)[A-Za-z0-9._~/-]+$/.test(v) ? v : undefined);

/** Local midnight of the day holding `ms`. */
export const dayStart = (ms: number) => { const d = new Date(ms); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
export const addDays = (ms: number, n: number) => { const d = new Date(ms); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, d.getHours(), d.getMinutes()).getTime(); };

export const EMOJI = ["🌑", "🌒", "🌓", "🌔", "🌕", "🌖", "🌗", "🌘"];
export const ICONS = ["mdi:moon-new", "mdi:moon-waxing-crescent", "mdi:moon-first-quarter", "mdi:moon-waxing-gibbous", "mdi:moon-full", "mdi:moon-waning-gibbous", "mdi:moon-last-quarter", "mdi:moon-waning-crescent"];

/** A deterministic starfield: tiny zero-length strokes (round caps make them dots). */
export function starfield(w: number, h: number, count = 46): string {
  let seed = 7;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  let d = "";
  for (let i = 0; i < count; i++) { const x = round1(rnd() * w), y = round1(rnd() * h); d += `M${x} ${y}L${round1(x + 0.1)} ${y}`; }
  return d;
}

/** The moon's lit part as a path on a disc of radius `r` at (cx, cy), for an elongation in degrees; `south` mirrors it. */
export function litPath(cx: number, cy: number, r: number, elong: number, south: boolean): string {
  const e = ((elong % 360) + 360) % 360;
  const waxing = e <= 180;
  const k = Math.cos((e * Math.PI) / 180); // 1 new, 0 quarter, -1 full
  const rx = Math.abs(k) * r;
  const sign = (waxing ? 1 : -1) * (south ? -1 : 1); // +1: lit limb on the right
  const top = `${round2(cx)} ${round2(cy - r)}`, bottom = `${round2(cx)} ${round2(cy + r)}`;
  if (e < 0.5 || e > 359.5) return "";
  const limbSweep = sign > 0 ? 1 : 0;
  // The terminator bulges towards the lit side for a crescent (k > 0), away from it for a gibbous moon.
  const termSweep = (k > 0 ? sign > 0 : sign < 0) ? 0 : 1;
  return `M${top}A${round2(r)} ${round2(r)} 0 0 ${limbSweep} ${bottom}A${round2(Math.max(rx, 0.01))} ${round2(r)} 0 0 ${termSweep} ${top}Z`;
}

export function circlePath(cx: number, cy: number, r: number): string {
  return arcPath(cx, cy, r, 0, 360);
}
