import { clamp, numOf } from "./util.ts";

const RAD = Math.PI / 180;
/** Solar azimuth (0° = north, clockwise) and elevation in degrees for a place and time (NOAA's low-precision formulas). */
export function sunPosition(lat: number, lon: number, t: number): { az: number; el: number } {
  const d = new Date(t);
  const doy = Math.floor((Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - Date.UTC(d.getUTCFullYear(), 0, 0)) / 86_400_000);
  const hours = d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600;
  const g = ((2 * Math.PI) / 365) * (doy - 1 + (hours - 12) / 24);
  const eqTime = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const tst = hours * 60 + eqTime + 4 * lon;
  const ha = (tst / 4 - 180) * RAD;
  const la = lat * RAD;
  const cosZ = Math.sin(la) * Math.sin(decl) + Math.cos(la) * Math.cos(decl) * Math.cos(ha);
  const zen = Math.acos(clamp(cosZ, -1, 1));
  const el = 90 - zen / RAD;
  const az = ((Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(la) - Math.tan(decl) * Math.cos(la)) / RAD + 180) % 360 + 360) % 360;
  return { az: Math.round(az * 10) / 10, el: Math.round(el * 10) / 10 };
}

/** Moon age as a fraction of the synodic month (0 = new, 0.5 = full). */
export const moonPhase = (t: number): number => { const synodic = 29.530588853; const days = (t - Date.UTC(2000, 0, 6, 18, 14)) / 86_400_000; return ((days % synodic) + synodic) % synodic / synodic; };
/** The lit part of the moon disc as a Path `d` (centre, radius). */
export function moonPath(cx: number, cy: number, r: number, phase: number): string {
  const lit = (1 - Math.cos(phase * 2 * Math.PI)) / 2;
  if (lit < 0.02) return "";
  if (lit > 0.98) return `M${cx - r} ${cy}A${r} ${r} 0 1 1 ${cx + r} ${cy}A${r} ${r} 0 1 1 ${cx - r} ${cy}Z`;
  const waxing = phase < 0.5, k = Math.abs(1 - 2 * lit) * r;
  const sweepOuter = waxing ? 1 : 0, gibbous = lit > 0.5;
  const inner = gibbous ? (waxing ? 1 : 0) : (waxing ? 0 : 1);
  return `M${cx} ${cy - r}A${r} ${r} 0 0 ${sweepOuter} ${cx} ${cy + r}A${k} ${r} 0 0 ${inner} ${cx} ${cy - r}Z`;
}

export type Cfg = Record<string, unknown>;
/** Reads a key in kebab-case or snake_case. */
export const opt = (cfg: Cfg, key: string): unknown => cfg[key] ?? cfg[key.replace(/-/g, "_")];

export function fmtPower(w: number, unit: string, decimals: number, language: string): string {
  const nf = (n: number, d: number) => { try { return new Intl.NumberFormat(language, { minimumFractionDigits: d, maximumFractionDigits: d }).format(n); } catch { return n.toFixed(d); } };
  if (unit === "W") return `${nf(w, 0)} W`;
  if (unit === "adaptive") return Math.abs(w) < 1000 ? `${nf(w, 0)} W` : `${nf(w / 1000, decimals)} kW`;
  return `${nf(w / 1000, decimals)} kW`;
}
export function fmtEnergy(wh: number, unit: string, powerUnit: string, decimals: number, language: string): string {
  const nf = (n: number, d: number) => { try { return new Intl.NumberFormat(language, { minimumFractionDigits: d, maximumFractionDigits: d }).format(n); } catch { return n.toFixed(d); } };
  const u = unit === "auto" ? (powerUnit === "W" ? "Wh" : powerUnit === "adaptive" ? "adaptive" : "kWh") : unit;
  if (u === "Wh") return `${nf(wh, 0)} Wh`;
  if (u === "adaptive") return Math.abs(wh) < 1000 ? `${nf(wh, 0)} Wh` : `${nf(wh / 1000, decimals)} kWh`;
  return `${nf(wh / 1000, decimals)} kWh`;
}
export function fmtIrradiance(wm2: number, unit: string, decimals: number, language: string): string {
  const v = unit === "kW/m²" ? wm2 / 1000 : unit === "W/ft²" ? wm2 / 10.7639 : wm2;
  const d = unit === "kW/m²" ? Math.max(decimals, 2) : 0;
  try { return `${new Intl.NumberFormat(language, { minimumFractionDigits: d, maximumFractionDigits: d }).format(v)} ${unit}`; } catch { return `${v.toFixed(d)} ${unit}`; }
}
export const toCelsius = (v: number, unit: string): number => (unit === "°F" ? ((v - 32) * 5) / 9 : unit === "K" ? v - 273.15 : v);

/** Cloud cover (0-100), rain and snow intensity (0-1) and storm flag from a weather entity's condition. */
export function sky(condition: string | undefined): { cloud: number; rain: number; snow: number; storm: boolean; clear: boolean } {
  switch (condition) {
    case "sunny": case "clear-night": return { cloud: 5, rain: 0, snow: 0, storm: false, clear: true };
    case "partlycloudy": return { cloud: 45, rain: 0, snow: 0, storm: false, clear: false };
    case "cloudy": return { cloud: 85, rain: 0, snow: 0, storm: false, clear: false };
    case "fog": return { cloud: 90, rain: 0, snow: 0, storm: false, clear: false };
    case "rainy": return { cloud: 90, rain: 0.6, snow: 0, storm: false, clear: false };
    case "pouring": return { cloud: 100, rain: 1, snow: 0, storm: false, clear: false };
    case "snowy": case "snowy-rainy": case "hail": return { cloud: 90, rain: condition === "snowy" ? 0 : 0.4, snow: 0.7, storm: false, clear: false };
    case "lightning": case "lightning-rainy": return { cloud: 100, rain: condition === "lightning" ? 0.2 : 0.8, snow: 0, storm: true, clear: false };
    default: return { cloud: 20, rain: 0, snow: 0, storm: false, clear: false };
  }
}
export const num = numOf;
