import type { HassEntity } from "@homatic/sdk";

export const num = (v: unknown): number | undefined => {
  if (v === null || v === undefined || v === "" || typeof v === "boolean") return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
};
export function watts(e: HassEntity): number | undefined {
  const n = num(e.state);
  if (n === undefined) return undefined;
  return /^kW/.test(String(e.attributes.unit_of_measurement ?? "")) ? n * 1000 : n;
}

export interface Power { solar?: number; home?: number; grid?: number; battery?: number; car?: number }
export interface Split { solarToBattery: number; solarToHome: number; solarToGrid: number; gridToHome: number; gridToBattery: number; batteryToHome: number; batteryToGrid: number; homeToCar: number; homeOnly?: number }

/**
 * Who feeds whom. Battery: + discharging, − charging; grid: + import, − export. Solar feeds the battery first
 * when it charges, then the house, the rest goes to the grid; the house → battery path carries a charge the sun
 * can't cover. `home` includes the car unless `homeIncludesCar` is false.
 */
export function split(p: Power, homeIncludesCar = true): Split {
  const solar = Math.max(0, p.solar ?? 0);
  const charge = Math.max(0, -(p.battery ?? 0));
  const discharge = Math.max(0, p.battery ?? 0);
  const imp = Math.max(0, p.grid ?? 0);
  const exp = Math.max(0, -(p.grid ?? 0));
  const car = Math.max(0, p.car ?? 0);
  const solarToBattery = Math.min(solar, charge);
  const solarToGrid = Math.min(solar - solarToBattery, exp);
  const solarToHome = Math.max(0, solar - solarToBattery - solarToGrid);
  const gridToBattery = Math.max(0, charge - solarToBattery);
  const batteryToGrid = Math.max(0, exp - solarToGrid);
  const batteryToHome = Math.max(0, discharge - batteryToGrid);
  const gridToHome = Math.max(0, imp - gridToBattery);
  const total = p.home ?? solar + discharge + imp - charge - exp;
  const homeOnly = p.home === undefined && p.solar === undefined && p.grid === undefined && p.battery === undefined ? undefined : Math.max(0, total - (homeIncludesCar ? car : 0));
  return { solarToBattery, solarToHome, solarToGrid, gridToHome, gridToBattery, batteryToHome, batteryToGrid, homeToCar: car, homeOnly };
}

export function fmtW(v: number, language: string): string {
  const loc = language.toLowerCase().startsWith("hu") ? "hu-HU" : "en-US";
  return Math.abs(v) >= 1000 ? `${(v / 1000).toLocaleString(loc, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} kW` : `${Math.round(v).toLocaleString(loc)} W`;
}

/** Sky from a weather entity and sun.sun: sun, moon, clouds, rain or snow. */
export function sky(weather: HassEntity, sun: HassEntity): "sun" | "moon" | "cloud" | "rain" | "snow" | undefined {
  const s = String(weather.state ?? "");
  if (!s || s === "unavailable" || s === "unknown") return undefined;
  if (/snow/.test(s)) return "snow";
  if (/rain|pour|lightning|hail/.test(s)) return "rain";
  const night = s === "clear-night" || sun.state === "below_horizon";
  if (/cloud|fog|partly/.test(s)) return night && s === "partlycloudy" ? "moon" : "cloud";
  return night ? "moon" : "sun";
}

/** A face colour darkened by `f` (0–1). */
export function shade(hex: string, f: number): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const n = Number.parseInt(m[1]!, 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((x) => Math.max(0, Math.min(255, Math.round(x * (1 - f)))));
  return `#${c.map((x) => x.toString(16).padStart(2, "0")).join("")}`;
}
