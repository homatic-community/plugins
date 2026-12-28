// Pure helpers of the room climate card: metrics, profiles, classification, rooms.
import type { JSONValue } from "@homatic/sdk";
import { colourOf } from "./colors.ts";

export type Obj = Record<string, JSONValue>;
export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
export const str = (v: unknown) => (typeof v === "string" && v.trim() !== "" ? v.trim() : undefined);
export const numOf = (v: unknown): number | undefined => {
  if (typeof v === "number") return Number.isFinite(v) ? v : undefined;
  if (typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v))) return Number(v);
  return undefined;
};
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export type Metric = "temperature" | "humidity" | "co2" | "pm1" | "pm25" | "pm4" | "pm10" | "co";
export const METRICS: Metric[] = ["temperature", "humidity", "co2", "pm1", "pm25", "pm4", "pm10", "co"];
const CLASS: Record<string, Metric> = { temperature: "temperature", humidity: "humidity", carbon_dioxide: "co2", pm1: "pm1", pm25: "pm25", pm4: "pm4", pm10: "pm10", carbon_monoxide: "co" };

/** The measurement of a sensor from its `device_class`, else from its unit. */
export function metricOf(deviceClass: unknown, unit: unknown): Metric | undefined {
  const d = str(deviceClass);
  if (d && CLASS[d]) return CLASS[d];
  const u = str(unit);
  if (u === "°C" || u === "°F" || u === "K") return "temperature";
  if (u === "%") return "humidity";
  return undefined;
}

export interface Level { to: number; key: string; color: string }
export interface Profile { scale: [number, number]; optimal: [number, number]; comfort: [number, number]; levels: Level[]; anchor: boolean }
const P = (scale: [number, number], optimal: [number, number], comfort: [number, number], levels: [number, string, string][], anchor = true): Profile => ({ scale, optimal, comfort, levels: levels.map(([to, key, color]) => ({ to, key, color })), anchor });
const PASTEL = { blue: "#7fb4e8", teal: "#7fd1c7", green: "#86d19a", yellow: "#f2d675", orange: "#f2a766", red: "#ea7d7d" };

/** Built-in profiles per measurement (temperature in °C). */
export const PROFILES: Record<string, Profile> = {
  temperature: P([14, 30], [20, 23], [18, 26], [[18, "cold", PASTEL.blue], [20, "cool", PASTEL.teal], [23, "optimal", PASTEL.green], [26, "warm", PASTEL.yellow], [Infinity, "hot", PASTEL.red]]),
  outdoor: P([-10, 35], [18, 22], [14, 26], [[0, "freezing", PASTEL.blue], [14, "cold", PASTEL.teal], [18, "cool", PASTEL.teal], [22, "optimal", PASTEL.green], [26, "warm", PASTEL.yellow], [Infinity, "hot", PASTEL.red]], false),
  fridge: P([0, 8], [3, 5], [1, 6], [[1, "too_cold", PASTEL.blue], [3, "cold", PASTEL.teal], [5, "optimal", PASTEL.green], [6, "warm", PASTEL.yellow], [Infinity, "too_warm", PASTEL.red]], false),
  freezer: P([-30, -6], [-21, -18], [-24, -15], [[-24, "too_cold", PASTEL.blue], [-21, "cold", PASTEL.teal], [-18, "optimal", PASTEL.green], [-15, "warm", PASTEL.yellow], [Infinity, "too_warm", PASTEL.red]], false),
  humidity: P([0, 100], [40, 50], [30, 60], [[30, "dry", PASTEL.orange], [40, "slightly_dry", PASTEL.yellow], [50, "optimal", PASTEL.green], [60, "slightly_humid", PASTEL.yellow], [Infinity, "humid", PASTEL.blue]]),
  co2: P([400, 2000], [400, 800], [400, 1000], [[800, "optimal", PASTEL.green], [1000, "good", PASTEL.yellow], [1400, "elevated", PASTEL.orange], [Infinity, "poor", PASTEL.red]]),
  pm1: P([0, 50], [0, 5], [0, 15], [[5, "optimal", PASTEL.green], [15, "good", PASTEL.yellow], [25, "elevated", PASTEL.orange], [Infinity, "poor", PASTEL.red]]),
  pm25: P([0, 50], [0, 5], [0, 15], [[5, "optimal", PASTEL.green], [15, "good", PASTEL.yellow], [25, "elevated", PASTEL.orange], [Infinity, "poor", PASTEL.red]]),
  pm4: P([0, 80], [0, 10], [0, 25], [[10, "optimal", PASTEL.green], [25, "good", PASTEL.yellow], [37.5, "elevated", PASTEL.orange], [Infinity, "poor", PASTEL.red]]),
  pm10: P([0, 100], [0, 15], [0, 45], [[15, "optimal", PASTEL.green], [45, "good", PASTEL.yellow], [75, "elevated", PASTEL.orange], [Infinity, "poor", PASTEL.red]]),
  co: P([0, 50], [0, 4], [0, 9], [[4, "optimal", PASTEL.green], [9, "good", PASTEL.yellow], [35, "elevated", PASTEL.orange], [Infinity, "poor", PASTEL.red]]),
};

/** The profile for a metric and the `classification` option (`outdoor`, `fridge`, `freezer`, or an object with `profile`). */
export function profileFor(metric: Metric, classification: unknown): { profile: Profile; name: string } {
  const wanted = typeof classification === "string" ? classification : isObj(classification) ? str(classification.profile) : undefined;
  if (wanted && metric === "temperature" && (wanted === "outdoor" || wanted === "fridge" || wanted === "freezer")) return { profile: PROFILES[wanted]!, name: wanted };
  return { profile: PROFILES[metric]!, name: metric };
}

export const levelOf = (p: Profile, v: number): Level => p.levels.find((l) => v < l.to) ?? p.levels[p.levels.length - 1]!;

/** The palette's colour for a level; `vivid` and a single CSS colour are supported. */
const VIVID: Record<string, string> = { [PASTEL.blue]: "#2f80ed", [PASTEL.teal]: "#14b8a6", [PASTEL.green]: "#22c55e", [PASTEL.yellow]: "#eab308", [PASTEL.orange]: "#f97316", [PASTEL.red]: "#ef4444" };
export function paletteColour(color: string, palette: unknown): string {
  if (palette === "vivid") return VIVID[color] ?? color;
  const own = typeof palette === "string" && palette !== "pastel" ? colourOf(palette) : undefined;
  return own ?? color;
}

export interface Room { name: string; short: string; entity: string; value: number | undefined; cfg: Obj }
export function roomsOf(raw: unknown): { name: string; short: string; entity: string; cfg: Obj }[] {
  const out: { name: string; short: string; entity: string; cfg: Obj }[] = [];
  for (const r of Array.isArray(raw) ? raw : []) {
    if (!isObj(r)) continue;
    const entity = str(r.entity);
    if (!entity || out.some((x) => x.entity === entity)) continue;
    out.push({ entity, name: str(r.name) ?? str(r.short) ?? entity, short: str(r.short) ?? str(r.name) ?? entity, cfg: r });
  }
  return out;
}

export function sortRooms<T extends { name: string; value: number | undefined }>(rooms: T[], mode: unknown): T[] {
  const list = [...rooms];
  const num = (r: T, d: number) => r.value ?? d;
  if (mode === "configured") return list;
  if (mode === "name") return list.sort((a, b) => a.name.localeCompare(b.name));
  if (mode === "value_desc") return list.sort((a, b) => num(b, -Infinity) - num(a, -Infinity));
  return list.sort((a, b) => num(a, Infinity) - num(b, Infinity));
}

/** Scale extents: the profile's base scale, stretched to fit every value. */
export function scaleFor(p: Profile, values: number[]): [number, number] {
  let [lo, hi] = p.scale;
  for (const v of values) { if (v < lo) lo = v; if (v > hi) hi = v; }
  if (hi - lo < 1) { lo -= 0.5; hi += 0.5; }
  return [lo, hi];
}

export const toC = (v: number, unit: string | undefined) => (unit === "°F" ? ((v - 32) * 5) / 9 : unit === "K" ? v - 273.15 : v);
export const decimalsDefault = (m: Metric) => (m === "temperature" || m === "pm1" || m === "pm25" || m === "pm4" || m === "pm10" ? 1 : 0);
export const decimalsOf = (v: unknown, m: Metric) => { const n = numOf(v); return n !== undefined ? clamp(Math.round(n), 0, 2) : decimalsDefault(m); };
