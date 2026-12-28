// Pure helpers of the power wheel card: the three-view calculation of solar, grid, home and battery.
import type { JSONValue } from "@homatic/sdk";

export type Obj = Record<string, JSONValue>;
export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
export const str = (v: unknown) => (typeof v === "string" && v.trim() !== "" ? v.trim() : undefined);
export const numOf = (v: unknown): number | undefined => {
  if (typeof v === "number") return Number.isFinite(v) ? v : undefined;
  if (typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v))) return Number(v);
  return undefined;
};

export type View = "power" | "energy" | "money";

export interface Values {
  solar: number;
  /** Net grid: positive = consuming from the grid. */
  grid: number;
  home: number;
  /** Positive = charging. */
  battery?: number;
  soc?: number;
  /** Grid split when the card knows both directions. */
  gridConsumed?: number;
  gridProduced?: number;
}

export interface Arrows { solarHome: number; solarGrid: number; gridHome: number; solarBattery: number; batteryHome: number }

/**
 * Splits the flows between solar, grid, home and battery with the original's rules: solar is consumed by the home first,
 * what is left charges the battery, and the rest goes to the grid; the home takes what is missing from the battery and the grid.
 */
export function arrowsOf(v: Values): Arrows {
  const bat = v.battery ?? 0;
  const charge = Math.max(0, bat), discharge = Math.max(0, -bat);
  const solarHome = Math.min(v.solar, v.home);
  const leftAfterHome = Math.max(0, v.solar - solarHome);
  const solarBattery = Math.min(leftAfterHome, charge);
  const solarGrid = v.gridProduced !== undefined ? Math.max(0, v.gridProduced) : Math.max(0, -v.grid);
  const batteryHome = Math.min(discharge, Math.max(0, v.home - solarHome));
  const gridHome = v.gridConsumed !== undefined ? Math.max(0, v.gridConsumed) : Math.max(0, v.grid);
  return { solarHome, solarGrid, gridHome, solarBattery, batteryHome };
}

export interface Inputs {
  solar: number | undefined;
  /** Net grid power with the sign normalised to "consuming is positive". */
  grid: number | undefined;
  consumed?: number;
  produced?: number;
  /** A given home value (energy view without separate grid sensors). */
  home?: number;
  battery?: number;
  soc?: number;
}

/** Home = solar + grid - battery charging, as in the original; undefined while solar or grid is unknown. */
export function valuesOf(i: Inputs): Values | undefined {
  if (i.solar === undefined) return undefined;
  let grid = i.grid;
  if (grid === undefined && i.consumed !== undefined && i.produced !== undefined) grid = i.consumed - i.produced;
  if (grid === undefined) return undefined;
  const home = i.home ?? i.solar + grid - (i.battery ?? 0);
  return { solar: i.solar, grid, home, battery: i.battery, soc: i.soc, gridConsumed: i.consumed, gridProduced: i.produced };
}

/** Net grid with the polarity option: `production_is_positive` (default true) flips the sign of a net sensor. */
export const netGrid = (raw: number | undefined, productionIsPositive: boolean) => (raw === undefined ? undefined : productionIsPositive ? -raw : raw);

export function moneyOf(v: Values, consumptionRate: number, productionRate: number): Values {
  const consumed = v.gridConsumed ?? Math.max(0, v.grid);
  const produced = v.gridProduced ?? Math.max(0, -v.grid);
  const hasSplit = v.gridConsumed !== undefined && v.gridProduced !== undefined;
  const grid = hasSplit ? consumed * consumptionRate - produced * productionRate : v.grid * (v.grid >= 0 ? consumptionRate : productionRate);
  return { solar: v.solar * consumptionRate, grid, home: v.home * consumptionRate, battery: undefined, gridConsumed: hasSplit ? consumed * consumptionRate : undefined, gridProduced: hasSplit ? produced * productionRate : undefined };
}

export const fmt = (n: number, decimals: number, language: string) => {
  try { return new Intl.NumberFormat(language, { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(n); } catch { return n.toFixed(decimals); }
};
