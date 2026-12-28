// Pure helpers of the heat pump card: readings, modes, colours, geometry.
import type { HassEntity, JSONValue } from "@homatic/sdk";

export type Obj = Record<string, JSONValue>;
export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
export const str = (v: unknown) => (typeof v === "string" && v.trim() !== "" ? v.trim() : undefined);
export const numOf = (v: unknown): number | undefined => {
  if (typeof v === "number") return Number.isFinite(v) ? v : undefined;
  if (typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v))) return Number(v);
  return undefined;
};
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Entity ids of a mapping value: one id, a list, or none (`null` removes). */
export const idsOf = (v: unknown): string[] => (typeof v === "string" ? [v] : Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

const GONE = ["unavailable", "unknown", ""];
/** A number from an entity: its state, or `current_temperature` for climate and water heaters. */
export function readNumber(e: HassEntity | undefined): number | undefined {
  if (!e || GONE.includes(e.state)) return undefined;
  const d = e.entity_id.split(".")[0];
  if (d === "climate" || d === "water_heater") return numOf(e.attributes.current_temperature);
  return numOf(e.state);
}
/** Watts from a power entity (W, kW, MW); undefined for energy counters and unknown units. */
export function readPower(e: HassEntity | undefined): number | undefined {
  const n = readNumber(e);
  if (n === undefined || !e) return undefined;
  const u = str(e.attributes.unit_of_measurement);
  if (u === "kW") return n * 1000;
  if (u === "MW") return n * 1e6;
  if (u === "Wh" || u === "kWh" || u === "MWh") return undefined;
  return n;
}
/** Sum of the members that report a number. */
export const sumOf = (vals: (number | undefined)[]): number | undefined => {
  const v = vals.filter((x): x is number => x !== undefined);
  return v.length ? v.reduce((a, b) => a + b, 0) : undefined;
};
/** Temperature in °C from an entity in °C or °F. */
export function readTemp(e: HassEntity | undefined): number | undefined {
  const n = readNumber(e);
  if (n === undefined || !e) return undefined;
  const u = str(e.attributes.unit_of_measurement) ?? str(e.attributes.temperature_unit);
  return u === "°F" ? ((n - 32) * 5) / 9 : u === "K" ? n - 273.15 : n;
}

export type Mode = "heating" | "dhw" | "cooling" | "defrost" | "idle" | "blocked" | "frost" | "circulate" | "off";
export const MODES: Mode[] = ["heating", "dhw", "cooling", "defrost", "idle", "blocked", "frost", "circulate", "off"];
const ALIASES: Record<string, Mode> = {
  heating: "heating", heat: "heating", heizen: "heating", space_heating: "heating", ch: "heating", dhw: "dhw", hot_water: "dhw", warm_water: "dhw", warmwasser: "dhw", water: "dhw", cooling: "cooling", cool: "cooling",
  kuehlen: "cooling", defrost: "defrost", defrosting: "defrost", abtauen: "defrost", idle: "idle", standby: "idle", stand_by: "idle", ready: "idle", blocked: "blocked", locked: "blocked", frost: "frost",
  circulate: "circulate", circulation: "circulate", off: "off", aus: "off",
};
const key = (s: string) => s.trim().toLowerCase().replace(/[\s-]+/g, "_");
export function modeOf(state: string | undefined, map: unknown): Mode | undefined {
  if (state === undefined || GONE.includes(state)) return undefined;
  if (isObj(map)) {
    const hit = Object.entries(map).find(([k]) => key(k) === key(state));
    if (hit && typeof hit[1] === "string" && (MODES as string[]).includes(hit[1])) return hit[1] as Mode;
  }
  return ALIASES[key(state)];
}

/** Pipe colour from a temperature: cold-orange to hot-red for flow, light to dark blue for return. */
export function flowColour(t: number | undefined): string {
  if (t === undefined) return "#94a3b8";
  const f = clamp((t - 25) / 30, 0, 1);
  return mixHex("#fb923c", "#dc2626", f);
}
export function returnColour(t: number | undefined): string {
  if (t === undefined) return "#94a3b8";
  return mixHex("#7dd3fc", "#2563eb", clamp((t - 20) / 25, 0, 1));
}
export function tankColour(t: number | undefined, scale: [number, number] = [20, 58]): string {
  if (t === undefined) return "#94a3b8";
  const f = clamp((t - scale[0]) / (scale[1] - scale[0]), 0, 1);
  const stops = ["#3b82f6", "#22d3ee", "#f97316", "#ef4444"];
  const p = f * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(p));
  return mixHex(stops[i]!, stops[i + 1]!, p - i);
}
function mixHex(a: string, b: string, t: number): string {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const x = p(a), y = p(b);
  return `#${x.map((v, i) => Math.round(v + (y[i]! - v) * t).toString(16).padStart(2, "0")).join("")}`;
}

/** Power sources: the share of the heat pump's power each covers, in W (only the sources that report a number). */
export interface Flow { key: "pv" | "battery" | "grid"; watts: number }
export const flowsOf = (pv: number | undefined, battery: number | undefined, grid: number | undefined): Flow[] =>
  ([["pv", pv], ["battery", battery], ["grid", grid]] as const).flatMap(([k, v]) => (v !== undefined ? [{ key: k, watts: v }] : []));
/** Dash speed (viewBox units per second) from a power in W; 0 below 10 W. */
export const speedOf = (w: number) => (Math.abs(w) < 10 ? 0 : clamp(12 + Math.abs(w) / 120, 12, 60) * (w < 0 ? -1 : 1));
