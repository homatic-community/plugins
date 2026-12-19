// Pure helpers of the weather chart card: colours, unit conversion, column geometry.
import { clamp, convertSpeed, isObj, numOf, str } from "./weather.ts";

const VARS: Record<string, string> = { "--primary-text-color": "primary", "--secondary-text-color": "secondary", "--primary-color": "accent", "--accent-color": "accent", "--warning-color": "warning", "--error-color": "error", "--success-color": "success" };
const h2 = (n: number) => Math.round(clamp(n, 0, 255)).toString(16).padStart(2, "0");

/** A CSS colour (hex, rgb(a), theme variable) as a hex or token; undefined when not understood. Alpha is returned as part of the hex. */
export function cssColour(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  const s = v.trim().toLowerCase();
  const variable = /^var\(\s*(--[a-z-]+)/.exec(s);
  if (variable) return VARS[variable[1]!];
  let m = /^#([0-9a-f]{3})$/.exec(s);
  if (m) return `#${[...m[1]!].map((c) => c + c).join("")}`;
  m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/.exec(s);
  if (m) return `#${m[1]}${m[2] ?? ""}`;
  const r = /^rgba?\(\s*([0-9.]+)[ ,]+([0-9.]+)[ ,]+([0-9.]+)(?:[ ,/]+([0-9.]+))?\s*\)$/.exec(s);
  if (r) { const a = r[4] === undefined ? 1 : Number(r[4]); return `#${h2(Number(r[1]))}${h2(Number(r[2]))}${h2(Number(r[3]))}${a < 1 ? h2(a * 255) : ""}`; }
  return undefined;
}

export const PRESSURE_UNITS = ["hPa", "mmHg", "inHg"] as const;
const TO_HPA: Record<string, number> = { hpa: 1, mbar: 1, kpa: 10, pa: 0.01, mmhg: 1.33322, inhg: 33.8639, mbar_: 1 };
export function convertPressure(v: number, from: string | undefined, to: string | undefined): { value: number; unit: string | undefined } {
  const f = from?.toLowerCase(), t = to?.toLowerCase();
  if (!to || !f || TO_HPA[f] === undefined || TO_HPA[t!] === undefined) return { value: v, unit: from };
  return { value: (v * TO_HPA[f]!) / TO_HPA[t!]!, unit: to };
}

const BEAUFORT = [0.3, 1.6, 3.4, 5.5, 8, 10.8, 13.9, 17.2, 20.8, 24.5, 28.5, 32.7];
export const beaufort = (ms: number) => { const i = BEAUFORT.findIndex((x) => ms < x); return i === -1 ? 12 : i; };
export function convertWind(v: number, from: string | undefined, to: string | undefined): { value: number; unit: string | undefined } {
  if (!to) return { value: v, unit: from };
  if (to === "Bft") return { value: beaufort(convertSpeed(v, from ?? "km/h", "m/s")), unit: "Bft" };
  if (to === "km/h" || to === "m/s" || to === "mph") return { value: convertSpeed(v, from ?? "km/h", to), unit: to };
  return { value: v, unit: from };
}

export function readNum(entityState: unknown): number | undefined { return numOf(entityState); }

/** Rounded integer count of columns: `number_of_forecasts` or as many as fit. */
export function columnsFor(width: number, wanted: unknown, available: number, minCol = 46): number {
  const n = Math.round(numOf(wanted) ?? 0);
  const auto = Math.max(1, Math.floor(width / minCol));
  return clamp(n > 0 ? n : auto, 1, Math.max(1, available));
}

/** Point positions: centre of each column, y from the value range. */
export function plotPoints(values: (number | undefined)[], colW: number, height: number, lo: number, hi: number, pad = 18): ([number, number] | null)[] {
  const span = hi - lo || 1;
  return values.map((v, i) => (v === undefined ? null : [Math.round((i + 0.5) * colW * 10) / 10, Math.round((pad + (1 - (v - lo) / span) * (height - 2 * pad)) * 10) / 10] as [number, number]));
}
export { isObj, str };
