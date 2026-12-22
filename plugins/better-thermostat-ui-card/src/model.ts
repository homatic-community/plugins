import type { JSONValue } from "@homatic/sdk";

export type Obj = Record<string, JSONValue>;
export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
export const str = (v: unknown): string | undefined => (typeof v === "string" && v !== "" ? v : undefined);
export const num = (v: unknown): number => (typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN);
export const finite = (...v: number[]) => v.every(Number.isFinite);
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const round3 = (v: number) => Math.round(v * 1000) / 1000;

export const MODE_ICON: Record<string, string> = {
  none: "mdi:auto-mode", auto: "mdi:thermostat-auto", cool: "mdi:snowflake", dry: "mdi:water-percent", fan_only: "mdi:fan", heat: "mdi:fire",
  heat_cool: "mdi:sun-snowflake-variant", off: "mdi:power", eco: "mdi:leaf", away: "mdi:account-arrow-right", boost: "mdi:rocket-launch",
  sleep: "mdi:bed", comfort: "mdi:sofa", activity: "mdi:motion-sensor", home: "mdi:home",
};
export const modeIcon = (m: string) => MODE_ICON[m] ?? "mdi:thermostat";
export const ACTION_ICON: Record<string, string> = {
  cooling: "mdi:snowflake", drying: "mdi:water-percent", heating: "mdi:fire", idle: "mdi:clock-outline", off: "mdi:power", fan: "mdi:fan", preheating: "mdi:fire", defrosting: "mdi:fire",
};
export const ACTION_MODE: Record<string, string> = { cooling: "cool", defrosting: "heat", drying: "dry", fan: "fan_only", heating: "heat", idle: "off", off: "off", preheating: "heat" };

export const COLOR_KEYS = ["auto", "cool", "dry", "fan_only", "heat", "heat_cool", "off", "eco", "away", "boost", "sleep", "comfort", "activity", "home"] as const;
export const DEFAULT_COLORS: Record<string, string> = {
  auto: "#4caf50", cool: "#2196f3", dry: "#ff9800", fan_only: "#00bcd4", heat: "#f4636c", heat_cool: "#8bc34a", off: "#9e9e9e", idle: "#9e9e9e",
  eco: "#66bb6a", away: "#ab47bc", boost: "#ef5350", sleep: "#5c6bc0", comfort: "#ffa726", activity: "#29b6f6", home: "#26c6da",
  grey: "#9e9e9e", summer: "#ffb300", info: "#039be5", warning: "#ffc107", error: "#f44336",
};
/** Home Assistant's colour names (the `colors:` option takes them too). */
const NAMED: Record<string, string> = {
  red: "#f44336", pink: "#e91e63", purple: "#9c27b0", "deep-purple": "#673ab7", indigo: "#3f51b5", blue: "#2196f3", "light-blue": "#03a9f4",
  cyan: "#00bcd4", teal: "#009688", green: "#4caf50", "light-green": "#8bc34a", lime: "#cddc39", yellow: "#ffeb3b", amber: "#ffc107",
  orange: "#ff9800", "deep-orange": "#ff5722", brown: "#795548", "light-grey": "#bdbdbd", grey: "#9e9e9e", "dark-grey": "#616161",
  "blue-grey": "#607d8b", black: "#000000", white: "#ffffff", disabled: "#bdbdbd",
};
export function color(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  const t = v.trim().toLowerCase();
  if (NAMED[t]) return NAMED[t];
  if (/^#[0-9a-f]{3}$/.test(t)) return `#${t.slice(1).split("").map((c) => c + c).join("")}`;
  return /^#[0-9a-f]{6}([0-9a-f]{2})?$/.test(t) ? t : undefined;
}
export function colorsOf(cfg: unknown): Record<string, string> {
  const out = { ...DEFAULT_COLORS };
  if (isObj(cfg)) for (const k of COLOR_KEYS) { const c = color(cfg[k]); if (c) out[k] = c; }
  return out;
}
export const withAlpha = (hex: string, a: number) => (/^#[0-9a-f]{6}$/i.test(hex) ? `${hex}${Math.round(a * 255).toString(16).padStart(2, "0")}` : hex);

/** Better Thermostat entities always carry `call_for_heat`. */
export const isBt = (attrs: Record<string, JSONValue>) => attrs.call_for_heat !== undefined;
const OPEN = ["on", "open", "true"];
export const isOpenAttr = (v: unknown) => v === true || (typeof v === "string" && OPEN.includes(v.toLowerCase()));

/** `batteries` is a JSON object keyed by name; `battery` is a percentage string or on/off (low flag). */
export function lowBattery(raw: unknown, threshold: number): string | undefined {
  if (typeof raw !== "string") return undefined;
  try {
    const o = JSON.parse(raw) as Record<string, { battery?: string }>;
    for (const [name, d] of Object.entries(o)) {
      const b = d?.battery === "on" ? threshold - 1 : d?.battery === "off" ? 100 : parseFloat(String(d?.battery));
      if (b < threshold) return name;
    }
  } catch { /* not JSON */ }
  return undefined;
}
export function errorEntity(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  try {
    const a = JSON.parse(raw) as unknown;
    if (!Array.isArray(a) || a.length === 0) return undefined;
    const f = a[0] as unknown;
    if (typeof f === "string") return f;
    if (isObj(f)) return str(f.entity_id) ?? str(f.entity) ?? str(f.name);
  } catch { /* not JSON */ }
  return undefined;
}

/** Hvac modes with `off` last, then the presets button before the last one. */
export function buttonModes(hvac: string[], withPresets: boolean): string[] {
  const modes = [...hvac.filter((m) => m !== "off"), ...(hvac.includes("off") ? ["off"] : [])];
  if (!withPresets) return modes;
  const at = Math.max(modes.length - 1, 0);
  return [...modes.slice(0, at), "presets", ...modes.slice(at)];
}

export function snap(v: number, min: number, max: number, step: number): number {
  const s = step > 0 ? min + Math.round((v - min) / step) * step : v;
  return clamp(round3(s), min, max);
}
export function fmt(v: number, step: number): string {
  const digits = (String(step).split(".")[1] ?? "").length;
  return v.toFixed(digits);
}
