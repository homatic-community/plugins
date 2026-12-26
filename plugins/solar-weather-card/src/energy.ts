// Power readings, battery ETA, tiered pricing and forecast parsing for the solar card. Written for this plugin.
import type { HassEntity } from "@homatic/sdk";
import { isGone, numOf } from "./weather.ts";

export type Unit = "auto" | "W" | "kW";
/** A power sensor in W: `unit` W/kW forces the scale, `auto` reads `unit_of_measurement` (kW, kilowatt → ×1000). */
export function watts(e: HassEntity | undefined, unit: unknown = "auto"): number | undefined {
  if (!e || isGone(e.state)) return undefined;
  const v = numOf(e.state);
  if (v === undefined) return undefined;
  if (unit === "kW") return v * 1000;
  if (unit === "W") return v;
  const u = String(e.attributes.unit_of_measurement ?? "").toLowerCase();
  return u === "kw" || u === "kilowatt" ? v * 1000 : u === "mw" ? v * 1e6 : v;
}
export const value = (e: HassEntity | undefined): number | undefined => (e && !isGone(e.state) ? numOf(e.state) : undefined);

/** "1.2 kW" / "640 W" in `locale`. */
export function fmtPower(w: number | undefined, locale: string): string {
  if (w === undefined) return "–";
  const a = Math.abs(w);
  const nf = (v: number, d: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: d, minimumFractionDigits: d }).format(v);
  return a >= 1000 ? `${nf(w / 1000, a >= 10000 ? 1 : 2)} kW` : `${nf(w, 0)} W`;
}

/** Battery capacity in Wh: manual Wh, else Ah × V, else 560 Ah × 48 V like the original. */
export function capacityWh(manualWh: unknown, ah: number | undefined, volts: number | undefined): number {
  const m = Number(manualWh);
  if (Number.isFinite(m) && m > 0) return m;
  if (ah !== undefined && ah > 0) return ah * (volts && volts > 0 ? volts : 48);
  return 560 * 48;
}
/** Hours to full (charging, w > 0) or to empty (w < 0), or undefined when idle. */
export function etaHours(soc: number | undefined, w: number | undefined, capWh: number): number | undefined {
  if (soc === undefined || w === undefined || Math.abs(w) < 20) return undefined;
  return w > 0 ? ((100 - soc) / 100) * capWh / w : (soc / 100) * capWh / -w;
}

export interface Tier { limit: number; rate: number }
/** `"50:1984, 100:2050, ∞:3460"` → tiers (cumulative kWh limits). Empty/invalid → the EVN 2024 tiers. */
export function tiersOf(raw: unknown): Tier[] {
  const out: Tier[] = [];
  for (const part of String(raw ?? "").split(",")) {
    const [a, b] = part.split(":").map((x) => x.trim());
    if (!a || !b) continue;
    const limit = /^(∞|inf|infinity)$/i.test(a) ? Infinity : Number(a), rate = Number(b);
    if ((Number.isFinite(limit) || limit === Infinity) && Number.isFinite(rate)) out.push({ limit, rate });
  }
  out.sort((x, y) => x.limit - y.limit);
  return out.length ? out : [{ limit: 50, rate: 1984 }, { limit: 100, rate: 2050 }, { limit: 200, rate: 2380 }, { limit: 300, rate: 2998 }, { limit: 400, rate: 3350 }, { limit: Infinity, rate: 3460 }];
}
/** The price of `kwh` billed through the tiers (each tier's rate up to its limit). */
export function tieredCost(kwh: number, tiers: Tier[]): number {
  let cost = 0, prev = 0;
  for (const t of tiers) {
    if (kwh <= prev) break;
    const part = Math.min(kwh, t.limit) - prev;
    cost += part * t.rate;
    prev = t.limit;
  }
  return cost;
}

/** Solcast `detailedForecast` → [hour (0–24, local), W] between 06 and 18 h of today. */
export function solcastCurve(e: HassEntity | undefined, hourOf: (ms: number) => number, dayOf: (ms: number) => number, today: number): [number, number][] {
  const list = e?.attributes.detailedForecast;
  if (!Array.isArray(list)) return [];
  const out: [number, number][] = [];
  for (const it of list) {
    if (!it || typeof it !== "object") continue;
    const o = it as Record<string, unknown>;
    const t = Date.parse(String(o.period_start ?? ""));
    const kw = Number(o.pv_estimate);
    if (!Number.isFinite(t) || !Number.isFinite(kw) || dayOf(t) !== today) continue;
    const h = hourOf(t);
    if (h >= 6 && h <= 18) out.push([h, kw * 1000]);
  }
  return out.sort((a, b) => a[0] - b[0]);
}
/** The live curve an automation writes into an input_text: `"6:120,7.5:900,…"` → [hour, W]. */
export function liveCurve(state: string | undefined): [number, number][] {
  if (!state || isGone(state)) return [];
  return state.split(",").map((p) => p.split(":").map(Number)).filter((p) => p.length === 2 && p.every(Number.isFinite) && p[0]! >= 0 && p[0]! <= 24).map((p) => [p[0]!, p[1]!] as [number, number]).sort((a, b) => a[0] - b[0]);
}

/** Tomorrow.io weather codes → HA conditions. */
const CODES: Record<number, string> = { 1000: "sunny", 1100: "partlycloudy", 1101: "partlycloudy", 1102: "cloudy", 1001: "cloudy", 2000: "fog", 2100: "fog", 4000: "rainy", 4001: "rainy", 4200: "rainy", 4201: "pouring", 8000: "lightning", 8001: "lightning", 8002: "lightning", 5000: "snowy", 5001: "snowy", 5100: "snowy", 5101: "snowy", 6000: "snowy-rainy", 7000: "hail" };
export interface HourItem { t: number; temp?: number; condition?: string }
/** A Tomorrow.io raw hourly sensor (`timelines[0].intervals[]`) → hours. */
export function tomorrowIoHours(e: HassEntity | undefined): HourItem[] {
  const tl = e?.attributes.timelines;
  const iv = Array.isArray(tl) && tl[0] && typeof tl[0] === "object" ? (tl[0] as Record<string, unknown>).intervals : undefined;
  if (!Array.isArray(iv)) return [];
  return iv.flatMap((x) => {
    const o = x as Record<string, unknown>;
    const v = (o?.values ?? {}) as Record<string, unknown>;
    const t = Date.parse(String(o?.startTime ?? ""));
    return Number.isFinite(t) ? [{ t, temp: numOf(v.temperature), condition: CODES[Number(v.weatherCode)] }] : [];
  });
}
