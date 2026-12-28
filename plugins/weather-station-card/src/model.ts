// Pure helpers of the weather station card: station series, rain per day, live condition, units.
import type { HistoryPoint } from "@homatic/sdk";
import { numOf, str, isObj, type Obj } from "./weather.ts";

export type View = "daily" | "hourly" | "today";
export const viewOf = (v: unknown): View => (v === "hourly" || v === "today" ? v : "daily");
export const nextView = (v: View): View => (v === "daily" ? "today" : v === "today" ? "hourly" : "daily");

const DAY = 86_400_000;
/** Local midnight of a time. */
export const dayStart = (t: number) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };

/** Mean of a station value per bucket (day or hour) over its points: `[bucketStart, mean]`. */
export function bucketMeans(points: HistoryPoint[], bucket: "day" | "hour"): [number, number][] {
  const size = bucket === "day" ? DAY : 3_600_000;
  const groups = new Map<number, number[]>();
  for (const p of points) {
    if (p.v === undefined) continue;
    const k = bucket === "day" ? dayStart(p.t) : Math.floor(p.t / size) * size;
    groups.set(k, [...(groups.get(k) ?? []), p.v]);
  }
  return [...groups.entries()].sort((a, b) => a[0] - b[0]).map(([k, v]) => [k, v.reduce((a, b) => a + b, 0) / v.length]);
}
/** Daily high and low of a station value. */
export function dailyRange(points: HistoryPoint[]): { day: number; max: number; min: number }[] {
  const groups = new Map<number, number[]>();
  for (const p of points) if (p.v !== undefined) groups.set(dayStart(p.t), [...(groups.get(dayStart(p.t)) ?? []), p.v]);
  return [...groups.entries()].sort((a, b) => a[0] - b[0]).map(([day, v]) => ({ day, max: Math.max(...v), min: Math.min(...v) }));
}
/** Rain per bucket from a cumulative counter: the sum of its positive steps (a reset adds nothing). */
export function counterIncrements(points: HistoryPoint[], bucket: "day" | "hour"): [number, number][] {
  const size = bucket === "day" ? DAY : 3_600_000;
  const out = new Map<number, number>();
  let prev: number | undefined;
  for (const p of points) {
    if (p.v === undefined) continue;
    if (prev !== undefined && p.v > prev) {
      const k = bucket === "day" ? dayStart(p.t) : Math.floor(p.t / size) * size;
      out.set(k, (out.get(k) ?? 0) + (p.v - prev));
    }
    prev = p.v;
  }
  return [...out.entries()].sort((a, b) => a[0] - b[0]);
}

export interface Live { temp?: number; rainRate?: number; windMs?: number; gustMs?: number; humidity?: number; dew?: number; sunny?: boolean }
/** A weather condition from measurements, like the original's classifier (rain, fog, wind; the rest by cloudiness). */
export function liveCondition(l: Live, cloud: number | undefined, night: boolean, cfg: Obj = {}): string {
  const m = isObj(cfg) ? cfg : {};
  const th = (k: string, d: number) => numOf(m[k]) ?? d;
  if ((l.gustMs ?? 0) >= th("exceptional_gust_ms", 24.5)) return "exceptional";
  const rate = l.rainRate ?? 0;
  if (rate >= th("pouring_threshold_mm", 10)) return "pouring";
  if (rate >= th("rainy_threshold_mm", 0.5)) return l.temp !== undefined && l.temp <= th("snow_max_c", 0) ? "snowy" : l.temp !== undefined && l.temp <= th("snow_rain_max_c", 3) ? "snowy-rainy" : "rainy";
  if (l.humidity !== undefined && l.humidity >= th("fog_humidity_pct", 95) && l.temp !== undefined && l.dew !== undefined && l.temp - l.dew <= th("fog_dewpoint_spread_c", 1) && (l.windMs ?? 0) < th("fog_wind_max_ms", 3)) return "fog";
  const windy = (l.gustMs ?? 0) >= th("windy_threshold_ms", 10.8) || (l.windMs ?? 0) >= th("windy_mean_threshold_ms", 8);
  const clear = cloud === undefined ? undefined : cloud <= 1 - th("sunny_cloud_ratio", 0.7);
  if (windy) return clear === false ? "windy-variant" : "windy";
  if (cloud === undefined) return night ? "clear-night" : "sunny";
  return cloud > 0.75 ? "cloudy" : cloud > 0.3 ? "partlycloudy" : night ? "clear-night" : "sunny";
}

/** Cloud ratio 0–1 from the illuminance (lx) against a clear-sky estimate, or irradiance (W/m²). */
export function cloudRatio(value: number | undefined, unit: string | undefined, clearSky = 100_000): number | undefined {
  if (value === undefined) return undefined;
  const max = unit === "W/m²" ? 1000 : clearSky;
  return Math.min(1, Math.max(0, 1 - value / max));
}

/** A speed in m/s from km/h, mph, kn, m/s. */
export const toMs = (v: number, unit: string | undefined) => (unit === "km/h" ? v / 3.6 : unit === "mph" ? v * 0.44704 : unit === "kn" ? v * 0.514444 : v);
export const sensorOf = (c: Obj, key: string) => { const s = isObj(c.sensors) ? c.sensors : {}; return str(s[key]); };
