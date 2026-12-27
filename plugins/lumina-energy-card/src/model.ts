import type { HassEntity } from "@homatic/sdk";

export type Cfg = Record<string, unknown>;
export const num = (v: unknown): number | undefined => {
  if (v === null || v === undefined || v === "" || typeof v === "boolean") return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
};
/** Watts from a W / kW / MW entity. */
export function watts(e: HassEntity | undefined): number | undefined {
  if (!e) return undefined;
  const n = num(e.state);
  if (n === undefined) return undefined;
  const u = String(e.attributes.unit_of_measurement ?? "W");
  return u === "kW" ? n * 1000 : u === "MW" ? n * 1e6 : n;
}

export interface Flows {
  pv?: number; battery?: number; soc?: number; grid?: number; home?: number; car?: number; carSoc?: number; heatPump?: number;
}

/**
 * The flows the card draws, in W. Battery: positive = charging (`invert_battery` flips; or separate charge /
 * discharge sensors). Grid: positive = import (`invert_grid` flips; or separate import / export sensors).
 * Home: the load sensor, else what balances the others.
 */
export function flows(cfg: Cfg, get: (key: string) => HassEntity | undefined): Flows {
  const w = (k: string) => watts(get(k));
  const pvParts = ["sensor_pv1", "sensor_pv2", "sensor_pv3", "sensor_pv4", "sensor_pv5", "sensor_pv6", "sensor_pv7", "sensor_pv8", "sensor_pv9", "sensor_pv_array2_1", "sensor_pv_array2_2", "sensor_pv_array2_3"].map(w).filter((x): x is number => x !== undefined);
  const pvTotal = w("sensor_pv_total");
  const pvSecondary = w("sensor_pv_total_secondary");
  const pv = pvTotal !== undefined ? pvTotal + (pvSecondary ?? 0) : pvParts.length ? pvParts.reduce((a, b) => a + b, 0) : undefined;
  let battery: number | undefined;
  if (cfg.battery_power_mode === "charge_discharge") {
    const c = w("sensor_battery_charge"), d = w("sensor_battery_discharge");
    battery = c === undefined && d === undefined ? undefined : (c ?? 0) - (d ?? 0);
  } else {
    const parts = ["sensor_battery_flow", "sensor_bat1_power", "sensor_bat2_power", "sensor_bat3_power", "sensor_bat4_power"].map(w).filter((x): x is number => x !== undefined);
    battery = w("sensor_battery_flow") ?? (parts.length ? parts.reduce((a, b) => a + b, 0) : undefined);
  }
  if (battery !== undefined && cfg.invert_battery === true) battery = -battery;
  const socs = ["sensor_bat1_soc", "sensor_bat2_soc", "sensor_bat3_soc", "sensor_bat4_soc"].map((k) => num(get(k)?.state)).filter((x): x is number => x !== undefined);
  const soc = socs.length ? socs.reduce((a, b) => a + b, 0) / socs.length : undefined;
  let grid = w("sensor_grid_power");
  if (grid === undefined) {
    const i = w("sensor_grid_import"), x = w("sensor_grid_export");
    grid = i === undefined && x === undefined ? undefined : (i ?? 0) - (x ?? 0);
  } else if (cfg.invert_grid === true) grid = -grid;
  const homeSensor = w("sensor_home_load");
  const home = homeSensor !== undefined ? homeSensor + (w("sensor_home_load_secondary") ?? 0)
    : pv === undefined && grid === undefined && battery === undefined ? undefined : Math.max(0, (pv ?? 0) + (grid ?? 0) - (battery ?? 0));
  return { pv, battery, soc, grid, home, car: w("sensor_car_power"), carSoc: num(get("sensor_car_soc")?.state), heatPump: w("sensor_heat_pump_consumption") };
}

export function fmtW(v: number, unit: unknown, language: string): string {
  const kw = unit === "kW" || (unit !== "W" && Math.abs(v) >= 1000);
  const loc = language.toLowerCase().startsWith("hu") ? "hu-HU" : "en-US";
  return kw ? `${(v / 1000).toLocaleString(loc, { minimumFractionDigits: 1, maximumFractionDigits: 2 })} kW` : `${Math.round(v).toLocaleString(loc)} W`;
}

/** Dash pattern and width of an `animation_style`. */
export function dashFor(style: unknown): { dash: number[]; width: number } {
  switch (style) {
    case "dots": return { dash: [0.5, 7], width: 3.2 };
    case "shimmer": case "plasma": return { dash: [18, 26], width: 3 };
    case "comet": return { dash: [10, 50], width: 3 };
    case "lightning": case "arrows": return { dash: [4, 3], width: 2.4 };
    default: return { dash: [6, 6], width: 2.4 };
  }
}
