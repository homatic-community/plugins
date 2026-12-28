// Pure helpers of the compact power card: units, thresholds and the home calculation. Written from the card's documentation.
import type { JSONValue } from "@homatic/sdk";

export type Obj = Record<string, JSONValue>;
export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
export const str = (v: unknown) => (typeof v === "string" && v.trim() !== "" ? v.trim() : undefined);
export const numOf = (v: unknown): number | undefined => {
  if (typeof v === "number") return Number.isFinite(v) ? v : undefined;
  if (typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v))) return Number(v);
  return undefined;
};
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const list = (v: unknown): Obj[] => (Array.isArray(v) ? v.filter(isObj) : isObj(v) ? [v] : []);

/** Watts from a reading in `unit` (W, kW, MW, mW); other units are returned as they are. */
export function toWatts(value: number, unit: string | undefined): number {
  switch ((unit ?? "").trim()) {
    case "kW": return value * 1000;
    case "MW": return value * 1e6;
    case "mW": return value / 1000;
    default: return value;
  }
}

/** A threshold `0` suppresses zero and negative values; a value below it counts as 0 (calculations) or only dims. */
export const belowThreshold = (w: number, threshold: number | undefined) => threshold !== undefined && (threshold === 0 ? w <= 0 : Math.abs(w) < threshold);

/** "1.2 kW" from watts: W below 1000 (0 decimals), kW above, unless the unit is forced. */
export function formatPower(w: number, forced: string | undefined, decimals: number | undefined, language: string): { text: string; unit: string } {
  const unit = forced === "W" || forced === "kW" || forced === "mW" ? forced : Math.abs(w) >= 1000 ? "kW" : "W";
  const v = unit === "kW" ? w / 1000 : unit === "mW" ? w / 1e6 : w;
  const d = unit === "W" ? 0 : decimals ?? 1;
  try { return { text: new Intl.NumberFormat(language, { minimumFractionDigits: d, maximumFractionDigits: d }).format(v), unit }; } catch { return { text: v.toFixed(d), unit }; }
}

export interface Battery { watts: number; soc: number | undefined; capacity: number | undefined }
/** Charge-weighted state of charge over several batteries: by capacity when known, else the average. */
export function combinedSoc(items: Battery[]): number | undefined {
  const withSoc = items.filter((b) => b.soc !== undefined);
  if (!withSoc.length) return undefined;
  const cap = withSoc.filter((b) => b.capacity !== undefined && b.capacity > 0);
  if (cap.length === withSoc.length) return cap.reduce((a, b) => a + b.soc! * b.capacity!, 0) / cap.reduce((a, b) => a + b.capacity!, 0);
  return withSoc.reduce((a, b) => a + b.soc!, 0) / withSoc.length;
}

export interface Flows { home: number; pv: number; gridImport: number; gridExport: number; batteryDischarge: number; batteryCharge: number }
/**
 * Home = PV + battery discharge - grid export (grid is positive when exporting, battery positive when discharging, as
 * most inverter integrations report them) minus the devices that are subtracted. A given home sensor is shown as it is.
 */
export function flowsOf(pv: number, grid: number, battery: number, home: number | undefined, devices: number): Flows {
  const inferred = pv + battery - grid;
  const h = Math.max(0, (home ?? inferred) - devices);
  return { home: h, pv, gridImport: Math.max(0, -grid), gridExport: Math.max(0, grid), batteryDischarge: Math.max(0, battery), batteryCharge: Math.max(0, -battery) };
}

/** Rounded corner path from (x0, y0) straight down then across to (x1, y1); `factor` 0 draws a straight line. */
export function elbow(x0: number, y0: number, x1: number, y1: number, factor: number): string {
  if (factor <= 0 || x0 === x1) return `M${x0} ${y0}L${x1} ${y1}`;
  const r = Math.min(Math.abs(x1 - x0), Math.abs(y1 - y0), 24 * factor);
  const dir = x1 > x0 ? 1 : -1;
  return `M${x0} ${y0}L${x0} ${y1 - r}Q${x0} ${y1} ${x0 + dir * r} ${y1}L${x1} ${y1}`;
}
