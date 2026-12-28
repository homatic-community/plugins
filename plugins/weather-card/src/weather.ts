// Shared weather helpers: conditions, units, small value helpers. Written for these plugins; no third-party code.
export type Obj = Record<string, unknown>;
export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
export const str = (v: unknown): string | undefined => (typeof v === "string" && v.trim() !== "" ? v.trim() : undefined);
export const numOf = (v: unknown): number | undefined => {
  if (typeof v === "number") return Number.isFinite(v) ? v : undefined;
  if (typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v))) return Number(v);
  return undefined;
};
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const round1 = (v: number) => Math.round(v * 10) / 10;
export const round2 = (v: number) => Math.round(v * 100) / 100;
export const isGone = (s: unknown) => s === undefined || s === null || s === "unavailable" || s === "unknown";

/** HA weather condition -> [day icon, night icon]. */
const ICONS: Record<string, [string, string]> = {
  "clear-night": ["mdi:weather-night", "mdi:weather-night"],
  cloudy: ["mdi:weather-cloudy", "mdi:weather-cloudy"],
  exceptional: ["mdi:alert-circle-outline", "mdi:alert-circle-outline"],
  fog: ["mdi:weather-fog", "mdi:weather-fog"],
  hail: ["mdi:weather-hail", "mdi:weather-hail"],
  lightning: ["mdi:weather-lightning", "mdi:weather-lightning"],
  "lightning-rainy": ["mdi:weather-lightning-rainy", "mdi:weather-lightning-rainy"],
  partlycloudy: ["mdi:weather-partly-cloudy", "mdi:weather-night-partly-cloudy"],
  pouring: ["mdi:weather-pouring", "mdi:weather-pouring"],
  rainy: ["mdi:weather-rainy", "mdi:weather-rainy"],
  snowy: ["mdi:weather-snowy", "mdi:weather-snowy"],
  "snowy-rainy": ["mdi:weather-snowy-rainy", "mdi:weather-snowy-rainy"],
  sunny: ["mdi:weather-sunny", "mdi:weather-night"],
  windy: ["mdi:weather-windy", "mdi:weather-windy"],
  "windy-variant": ["mdi:weather-windy-variant", "mdi:weather-windy-variant"],
};
export const CONDITIONS = Object.keys(ICONS);
export const conditionIcon = (c: string | undefined, night = false): string => (c && ICONS[c] ? ICONS[c]![night ? 1 : 0] : "mdi:help-circle-outline");

const COLORS: Record<string, string> = {
  sunny: "#f5a623", "clear-night": "#7986cb", partlycloudy: "#e0a93b", cloudy: "#90a4ae", fog: "#b0bec5", rainy: "#4a90d9", pouring: "#2f6fbf",
  snowy: "#81d4fa", "snowy-rainy": "#6fb3e0", hail: "#80cbc4", lightning: "#ffc107", "lightning-rainy": "#5c6bc0", windy: "#78909c", "windy-variant": "#78909c", exceptional: "#e53935",
};
export const conditionColor = (c: string | undefined, night = false): string => (night && c === "sunny" ? COLORS["clear-night"]! : (c && COLORS[c]) || "#90a4ae");

const LABEL_EN: Record<string, string> = {
  "clear-night": "Clear, night", cloudy: "Cloudy", exceptional: "Exceptional", fog: "Fog", hail: "Hail", lightning: "Lightning", "lightning-rainy": "Lightning, rainy",
  partlycloudy: "Partly cloudy", pouring: "Pouring", rainy: "Rainy", snowy: "Snowy", "snowy-rainy": "Snowy, rainy", sunny: "Sunny", windy: "Windy", "windy-variant": "Windy, cloudy",
};
const LABEL_HU: Record<string, string> = {
  "clear-night": "Tiszta éjszaka", cloudy: "Felhős", exceptional: "Rendkívüli", fog: "Köd", hail: "Jégeső", lightning: "Villámlás", "lightning-rainy": "Zivatar",
  partlycloudy: "Részben felhős", pouring: "Szakadó eső", rainy: "Esős", snowy: "Havazás", "snowy-rainy": "Havas eső", sunny: "Napos", windy: "Szeles", "windy-variant": "Szeles, felhős",
};
/** The condition's name in `language` (English and Hungarian; others show English); unknown states are shown as they are. */
export const conditionLabel = (c: string | undefined, language: string): string => {
  if (!c) return "";
  const table = language.toLowerCase().startsWith("hu") ? LABEL_HU : LABEL_EN;
  return table[c] ?? LABEL_EN[c] ?? c;
};

export const isNumber = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** Temperature between Celsius and Fahrenheit (units as HA writes them, `°C` / `°F`). */
export const toC = (v: number, unit: string | undefined) => (unit?.includes("F") ? (v - 32) * 5 / 9 : v);
export const fromC = (c: number, unit: string | undefined) => (unit?.includes("F") ? c * 9 / 5 + 32 : c);
export const convertTemp = (v: number, from: string | undefined, to: string | undefined) => (to && from && to !== from && /[CF]/.test(to) && /[CF]/.test(from) ? fromC(toC(v, from), to) : v);

const MS = { "m/s": 1, "km/h": 1 / 3.6, mph: 0.44704, kn: 0.514444, "ft/s": 0.3048, "in/s": 0.0254, "mm/d": 1 } as Record<string, number>;
/** Wind speed between HA's speed units; unknown units are left alone. */
export const convertSpeed = (v: number, from: string | undefined, to: string | undefined) => (from && to && MS[from] !== undefined && MS[to] !== undefined ? (v * MS[from]!) / MS[to]! : v);

const POINTS = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
const POINTS_HU = ["É", "ÉÉK", "ÉK", "KÉK", "K", "KDK", "DK", "DDK", "D", "DDNY", "DNY", "NYDNY", "NY", "NYÉNY", "ÉNY", "ÉÉNY"];
/** 16-point compass name of a bearing in degrees. */
export const compassPoint = (deg: number, language = "en") => (language.toLowerCase().startsWith("hu") ? POINTS_HU : POINTS)[Math.round((((deg % 360) + 360) % 360) / 22.5) % 16]!;

/** A localised number, at most `max` fraction digits. */
export const fmtNumber = (v: number, locale: string, max = 1, min = 0): string => {
  try { return new Intl.NumberFormat(locale, { maximumFractionDigits: max, minimumFractionDigits: min }).format(v); } catch { return String(round2(v)); }
};
