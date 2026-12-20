import type { HassEntity } from "@homatic/sdk";
import { boolOf, clamp, isObj, numOf, str, type Obj } from "./util.ts";

export type Ents = Record<string, HassEntity>;

/** Entities the original reads by default; the manifest grants them so a config that only sets the changed ones works. */
export const DEFAULT_ENTITIES: Record<string, string> = {
  day_pv_energy_108: "sensor.sunsynk_day_pv_energy", pv1_power_186: "sensor.sunsynk_pv1_power", pv2_power_187: "sensor.sunsynk_pv2_power", pv3_power_188: "sensor.sunsynk_pv3_power", pv4_power_189: "sensor.sunsynk_pv4_power",
  pv5_power: "sensor.sunsynk_pv5_power", pv6_power: "sensor.sunsynk_pv6_power",
  day_battery_discharge_71: "sensor.sunsynk_day_battery_discharge", day_battery_charge_70: "sensor.sunsynk_day_battery_charge", battery_power_190: "sensor.sunsynk_battery_power", battery_soc_184: "sensor.sunsynk_battery_soc",
  battery_voltage_183: "sensor.sunsynk_battery_voltage", battery_current_191: "sensor.sunsynk_battery_current", battery_temp_182: "sensor.sunsynk_battery_temperature",
  inverter_status_59: "sensor.sunsynk_overall_state", inverter_power_175: "sensor.sunsynk_inverter_power", grid_power_169: "sensor.sunsynk_grid_power", load_frequency_192: "sensor.sunsynk_load_frequency",
  inverter_voltage_154: "sensor.sunsynk_inverter_voltage", inverter_current_164: "sensor.sunsynk_inverter_current", radiator_temp_91: "sensor.sunsynk_radiator_temperature", dc_transformer_temp_90: "sensor.sunsynk_dc_transformer_temperature",
  use_timer_248: "switch.sunsynk_toggle_system_timer", priority_load_243: "switch.sunsynk_toggle_priority_load", solar_sell_247: "switch.sunsynk_toggle_solar_sell",
  day_load_energy_84: "sensor.sunsynk_day_load_energy", aux_power_166: "sensor.sunsynk_aux_power", day_grid_import_76: "sensor.sunsynk_day_grid_import", day_grid_export_77: "sensor.sunsynk_day_grid_export",
  grid_ct_power_172: "sensor.sunsynk_grid_ct_power", grid_connected_status_194: "binary_sensor.sunsynk_grid_connected_status",
};

export interface Reading { id: string; e?: HassEntity; state: string; num?: number; w?: number; unit: string; zero?: boolean }
const HIDE = new Set(["none", "no", "false"]);
/** Reads `entities.<key>`: a missing key uses the default entity, `none` hides, `zero` gives a placeholder 0. */
export function reading(cfg: Obj, ents: Ents, key: string): Reading | undefined {
  const E = isObj(cfg.entities) ? cfg.entities : {};
  let v: unknown = E[key];
  if (v === undefined) v = DEFAULT_ENTITIES[key];
  if (v === false || v === undefined || v === null) return undefined;
  const s = String(v);
  if (HIDE.has(s.toLowerCase())) return undefined;
  if (s.toLowerCase() === "zero") return { id: "", state: "0", num: 0, w: 0, unit: "", zero: true };
  const e = ents[s];
  if (!e) return { id: s, state: "unavailable", unit: "" };
  const n = numOf(e.state);
  const unit = String(e.attributes.unit_of_measurement ?? "");
  const w = n === undefined ? undefined : unit === "kW" ? n * 1000 : unit === "MW" ? n * 1e6 : n;
  return { id: s, e, state: e.state, num: n, w, unit };
}
export const rw = (r: Reading | undefined): number => r?.w ?? 0;
/** A number, or the number in a sensor. */
export function numOrEntity(v: unknown, ents: Ents): number | undefined {
  const n = numOf(v);
  if (n !== undefined) return n;
  const id = str(v);
  return id && ents[id] ? numOf(ents[id]!.state) : undefined;
}
/** A name given as text, or as the state of a sensor. */
export function textOrEntity(v: unknown, ents: Ents): string | undefined {
  const t = str(v);
  if (!t) return undefined;
  return ents[t] ? ents[t]!.state : t;
}
export const truthy = (s: string | undefined): boolean | undefined => {
  if (s === undefined) return undefined;
  const t = s.toLowerCase().replace(/[-_ ]/g, "");
  if (["on", "1", "true", "ongrid", "connected", "yes"].includes(t)) return true;
  if (["off", "0", "false", "offgrid", "disconnected", "no"].includes(t)) return false;
  return undefined;
};

// ---- formatting ---------------------------------------------------------------------------------------------------

export function fmtPower(w: number, o: { autoScale: boolean; decimals: number; unit?: string; language: string; abs?: boolean }): string {
  const v = o.abs ? Math.abs(w) : w;
  const nf = (n: number, d: number) => { try { return new Intl.NumberFormat(o.language, { minimumFractionDigits: d, maximumFractionDigits: d }).format(n); } catch { return n.toFixed(d); } };
  if (!o.autoScale) return `${nf(v, 0)}${o.unit ? ` ${o.unit}` : " W"}`;
  return Math.abs(v) >= 1000 ? `${nf(v / 1000, o.decimals)} kW` : `${nf(v, 0)} W`;
}
export function fmtValue(r: Reading | undefined, decimals: number, language: string, fallback = ""): string {
  if (!r) return fallback;
  if (r.num === undefined) return r.state === "unavailable" || r.state === "unknown" ? "–" : r.state;
  try { return `${new Intl.NumberFormat(language, { minimumFractionDigits: 0, maximumFractionDigits: decimals }).format(r.num)}${r.unit ? ` ${r.unit}` : ""}`; } catch { return `${r.num}`; }
}
export function fmtDuration(hours: number): string {
  const h = Math.floor(hours), m = Math.round((hours - h) * 60);
  return h >= 48 ? `${Math.floor(h / 24)}d ${h % 24}h` : `${h}h ${String(m === 60 ? 59 : m).padStart(2, "0")}m`;
}

// ---- inverter status ----------------------------------------------------------------------------------------------

const SUNSYNK = ["Standby", "Self-test", "Normal", "Alarm", "Fault"];
const GOODWE = ["Wait mode", "Normal (On-Grid)", "Normal (Off-Grid)", "Fault mode", "Flash mode", "Check mode"];
const GOODWE_GRID = ["Idle", "Exporting", "Importing"];
const LUX: Record<number, string> = { 0: "Standby", 1: "Fault", 2: "Programming", 4: "PV on-grid", 5: "PV charge", 7: "PV charge on-grid", 8: "Battery on-grid", 9: "PV + battery on-grid", 10: "AC charge", 11: "PV + AC charge", 12: "Battery off-grid", 16: "PV off-grid", 17: "PV + battery off-grid", 20: "PV charge off-grid", 32: "AC bypass", 40: "PV + AC bypass", 64: "Bypass", 136: "PV charge + bypass", 192: "PV + battery + bypass" };
/** The text shown under the inverter: the model's code table, or the sensor's own text. */
export function inverterStatus(model: string, raw: string | undefined): string {
  if (raw === undefined) return "";
  if (raw === "unavailable" || raw === "unknown") return raw;
  const n = Number(raw);
  const isNum = raw.trim() !== "" && Number.isFinite(n);
  if (model === "lux" && isNum) return LUX[n] ?? raw;
  if ((model === "goodwe") && isNum) return GOODWE[n] ?? raw;
  if (model === "goodwe_gridmode" && isNum) return GOODWE_GRID[n] ?? raw;
  if (["sunsynk", "deye", "azzurro", "powmr"].includes(model) && isNum) return SUNSYNK[n] ?? raw;
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

// ---- computed values ------------------------------------------------------------------------------------------------

export interface Computed {
  pv: { i: number; w: number; v?: Reading; a?: Reading; name: string; max?: number }[]; solar: number;
  bat: { n: 1 | 2; w: number; soc?: number; energyWh: number; shutdown: number; endCharge: number }[];
  gridW: number; gridCT: number; aux: number; essential: number; nonEssential: number; inverterW: number;
}
export function compute(cfg: Obj, ents: Ents): Computed {
  const solarCfg = isObj(cfg.solar) ? cfg.solar : {}, batCfg = isObj(cfg.battery) ? cfg.battery : {}, gridCfg = isObj(cfg.grid) ? cfg.grid : {}, loadCfg = isObj(cfg.load) ? cfg.load : {}, invCfg = isObj(cfg.inverter) ? cfg.inverter : {};
  const three = boolOf(invCfg.three_phase, false);
  const mppts = clamp(Math.round(numOf(solarCfg.mppts) ?? 2), 1, 6);
  const keys = ["pv1_power_186", "pv2_power_187", "pv3_power_188", "pv4_power_189", "pv5_power", "pv6_power"];
  const pv = keys.slice(0, mppts).map((k, i) => ({
    i: i + 1, w: rw(reading(cfg, ents, k)),
    v: reading(cfg, ents, `pv${i + 1}_voltage${i < 4 ? ["_109", "_111", "_113", "_115"][i] : ""}`), a: reading(cfg, ents, `pv${i + 1}_current${i < 4 ? ["_110", "_112", "_114", "_116"][i] : ""}`),
    name: str(solarCfg[`pv${i + 1}_name`]) ?? `PV${i + 1}`, max: numOrEntity(solarCfg[`pv${i + 1}_max_power`], ents),
  }));
  const pvTotal = reading(cfg, ents, "pv_total");
  const solar = pvTotal?.w ?? pv.reduce((a, p) => a + p.w, 0);
  const bsign = (c: Obj) => (boolOf(c.invert_power, false) ? -1 : 1);
  const b1 = isObj(batCfg.battery_one) ? batCfg.battery_one : {}, b2 = isObj(batCfg.battery_two) ? batCfg.battery_two : {};
  const bats: Computed["bat"] = [{ n: 1, w: rw(reading(cfg, ents, "battery_power_190")) * bsign({ ...batCfg, ...b1 }), soc: reading(cfg, ents, "battery_soc_184")?.num, energyWh: numOrEntity(b1.energy ?? batCfg.energy, ents) ?? 0, shutdown: numOrEntity(b1.shutdown_soc ?? batCfg.shutdown_soc, ents) ?? 20, endCharge: clamp(numOrEntity(b1.soc_end_of_charge ?? batCfg.soc_end_of_charge, ents) ?? 100, 50, 100) }];
  if ((numOf(batCfg.count) ?? 1) >= 2) bats.push({ n: 2, w: rw(reading(cfg, ents, "battery2_power_190")) * bsign({ ...batCfg, ...b2 }), soc: reading(cfg, ents, "battery2_soc_184")?.num, energyWh: numOrEntity(b2.energy, ents) ?? 0, shutdown: numOrEntity(b2.shutdown_soc, ents) ?? 20, endCharge: clamp(numOrEntity(b2.soc_end_of_charge, ents) ?? 100, 50, 100) });
  const gsign = boolOf(gridCfg.invert_grid, false) ? -1 : 1;
  const gridW = rw(reading(cfg, ents, "grid_power_169")) * gsign;
  const ct = reading(cfg, ents, "grid_ct_power_total");
  const gridCT = (ct?.w ?? rw(reading(cfg, ents, "grid_ct_power_172")) + (three ? rw(reading(cfg, ents, "grid_ct_power_L2")) + rw(reading(cfg, ents, "grid_ct_power_L3")) : 0)) * gsign;
  const aux = rw(reading(cfg, ents, "aux_power_166")) * (boolOf(loadCfg.invert_aux, false) ? -1 : 1);
  const inverterW = rw(reading(cfg, ents, "inverter_power_175"));
  const ePow = reading(cfg, ents, "essential_power");
  let essential = ePow?.w ?? (three ? rw(reading(cfg, ents, "load_power_L1")) + rw(reading(cfg, ents, "load_power_L2")) + rw(reading(cfg, ents, "load_power_L3")) : inverterW + gridW - aux);
  if (boolOf(loadCfg.invert_load, false)) essential = -essential;
  const nPow = reading(cfg, ents, "nonessential_power");
  const nonEssential = nPow?.w ?? (nPow === undefined && isObj(cfg.entities) && HIDE.has(String(cfg.entities.nonessential_power ?? "").toLowerCase()) ? 0 : gridCT - gridW);
  return { pv, solar, bat: bats, gridW, gridCT, aux, essential: Math.max(essential, 0), nonEssential: Math.max(nonEssential, 0), inverterW };
}

/** Time to the shutdown SOC (discharging) or to the charge cut-off (charging), in hours, and the energy left. */
export function runtime(b: Computed["bat"][number], toShutdown: boolean): { hours?: number; kwh?: number; charging: boolean } {
  if (!b.energyWh || b.soc === undefined) return { charging: b.w < 0 };
  const floor = toShutdown ? b.shutdown : 0;
  const kwh = (b.energyWh * Math.max(b.soc - floor, 0)) / 100 / 1000;
  if (b.w > 10) return { hours: (b.energyWh * Math.max(b.soc - b.shutdown, 0)) / 100 / b.w, kwh, charging: false };
  if (b.w < -10) return { hours: (b.energyWh * Math.max(b.endCharge - b.soc, 0)) / 100 / -b.w, kwh, charging: true };
  return { kwh, charging: false };
}

/** Percentage each source supplies of the load: solar, battery discharge, grid import. */
export function shares(c: Computed): { solar: number; battery: number; grid: number } {
  const bat = Math.max(c.bat.reduce((a, b) => a + b.w, 0), 0), grid = Math.max(c.gridW, 0), sun = Math.max(c.solar, 0);
  const total = bat + grid + sun;
  return total > 0 ? { solar: (sun / total) * 100, battery: (bat / total) * 100, grid: (grid / total) * 100 } : { solar: 0, battery: 0, grid: 0 };
}

export function autarkyRatio(c: Computed, cfg: Obj, ents: Ents, mode: string): { autarky: number; ratio: number } | undefined {
  if (mode === "no") return undefined;
  let loads: number, imp: number, sun: number, exp: number;
  if (mode === "energy") {
    loads = rw(reading(cfg, ents, "day_load_energy_84")); imp = rw(reading(cfg, ents, "day_grid_import_76")); sun = rw(reading(cfg, ents, "day_pv_energy_108")); exp = rw(reading(cfg, ents, "day_grid_export_77"));
    // daily values are in kWh: keep the same unit for all four
  } else { loads = c.essential + c.nonEssential + Math.max(c.aux, 0); imp = Math.max(c.gridW, 0); sun = Math.max(c.solar, 0); exp = Math.max(-c.gridW, 0); }
  const autarky = loads > 0 ? clamp(Math.round(((loads - imp) / loads) * 100), 0, 100) : 0;
  const ratio = sun > 0 ? clamp(Math.round(((sun - exp) / sun) * 100), 0, 100) : 0;
  return { autarky, ratio };
}
export const batteryIcon = (soc: number | undefined, charging: boolean): string => {
  if (soc === undefined) return "mdi:battery-unknown";
  const l = clamp(Math.round(soc / 10) * 10, 0, 100);
  return charging ? (l >= 100 ? "mdi:battery-charging-100" : l <= 0 ? "mdi:battery-charging-outline" : `mdi:battery-charging-${l}`) : l >= 100 ? "mdi:battery" : l <= 0 ? "mdi:battery-outline" : `mdi:battery-${l}`;
};
