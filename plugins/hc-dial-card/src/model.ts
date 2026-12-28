// Pure helpers of the dial card: features, angles, room following.
import type { JSONValue } from "@homatic/sdk";

export type Obj = Record<string, JSONValue>;
export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
export const str = (v: unknown) => (typeof v === "string" && v.trim() !== "" ? v.trim() : undefined);
export const numOf = (v: unknown): number | undefined => {
  if (typeof v === "number") return Number.isFinite(v) ? v : undefined;
  if (typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v))) return Number(v);
  return undefined;
};

/** ClimateEntityFeature bits. */
export const F_TEMP = 1, F_RANGE = 2, F_PRESET = 16, F_OFF = 128, F_ON = 256;

export const SWEEP_START = -135;
export const SWEEP = 270;

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
/** Accent, case and separator insensitive comparison key. */
export const norm = (v: unknown) => String(v ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim().replace(/[\s_-]+/g, "_");

/** Ring angle (degrees from 12 o'clock) of a value in min..max. */
export const angleOf = (v: number, min: number, max: number) => SWEEP_START + SWEEP * clamp((v - min) / (max - min || 1), 0, 1);

/** A drag point (0–1 in the dial's frame) to a value in min..max, snapped to `step`. */
export function valueAt(x: number, y: number, min: number, max: number, step: number): number {
  const deg = (Math.atan2(x - 0.5, -(y - 0.5)) * 180) / Math.PI; // -180..180, 0 = up, clockwise
  let f = (deg - SWEEP_START) / SWEEP;
  if (deg > 135) f = deg < 157.5 ? 1 : 0;
  else if (deg < -135) f = deg > -157.5 ? 0 : 1;
  const raw = min + clamp(f, 0, 1) * (max - min);
  const snapped = Math.round((raw - min) / step) * step + min;
  return Math.round(clamp(snapped, min, max) * 100) / 100;
}

export interface Candidate { name: string; entity: string; label?: string; step?: number; heating?: string; humidity?: string; window: string[]; trv: boolean }

/** `rooms`: `{room: entity}`, `{room: {entity, label, step, heating, humidity, window}}`, `{room: [..]}` or a list of those. */
export function roomsOf(raw: unknown): { room: string; items: Candidate[] }[] {
  const out: { room: string; items: Candidate[] }[] = [];
  const one = (room: string, v: unknown): Candidate | undefined => {
    if (typeof v === "string") return { name: room, entity: v, window: [], trv: false };
    if (isObj(v) && str(v.entity)) {
      const w = v.window;
      return { name: room, entity: str(v.entity)!, label: str(v.label), step: numOf(v.step), heating: str(v.heating), humidity: str(v.humidity), window: typeof w === "string" ? [w] : Array.isArray(w) ? w.filter((x): x is string => typeof x === "string") : [], trv: v.trv === true };
    }
    return undefined;
  };
  const entries: [string, unknown][] = Array.isArray(raw)
    ? raw.map((v, i) => [isObj(v) && str(v.room) ? str(v.room)! : isObj(v) && str(v.name) ? str(v.name)! : `room${i}`, v] as [string, unknown])
    : isObj(raw) ? Object.entries(raw) : [];
  for (const [room, v] of entries) {
    const list = Array.isArray(v) ? v : [v];
    const items = list.map((x) => one(room, x)).filter((x): x is Candidate => !!x);
    if (items.length) out.push({ room, items });
  }
  return out;
}

export const AWAY = ["unknown", "unavailable", "not_home", "away", "none", ""];

export const MODE_ICON: Record<string, [string, string]> = {
  heat: ["mdi:fire", "#ff7a1a"], cool: ["mdi:snowflake", "#2f8cff"], heat_cool: ["mdi:sun-snowflake-variant", "#8e6cf0"],
  auto: ["mdi:thermostat-auto", "#3bb54a"], dry: ["mdi:water-percent", "#26a69a"], fan_only: ["mdi:fan", "#00acc1"], off: ["mdi:power", "#888888"],
};
export const ACTION_ICON: Record<string, [string, string]> = {
  heating: ["mdi:fire", "#ff8a1f"], cooling: ["mdi:snowflake", "#4fb3ff"], preheating: ["mdi:fire-alert", "#ffb74d"],
  defrosting: ["mdi:snowflake-melt", "#80deea"], drying: ["mdi:water-percent", "#26a69a"], fan: ["mdi:fan", "#00acc1"],
};
export const PRESET_ICON: Record<string, [string, string]> = {
  eco: ["mdi:leaf", "#7bc043"], away: ["mdi:home-export-outline", "#90a4ae"], vacation: ["mdi:palm-tree", "#ffb300"], sleep: ["mdi:bed", "#9fa8da"],
  night: ["mdi:weather-night", "#9fa8da"], comfort: ["mdi:sofa", "#ff8a65"], home: ["mdi:home", "#4fc3f7"], boost: ["mdi:rocket-launch", "#ff5252"],
  activity: ["mdi:run", "#ffd54f"], auto: ["mdi:calendar-clock", "#81c784"],
};
