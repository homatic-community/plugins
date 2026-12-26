// Entity resolution for BMS cards: device prefix + key, presets per BMS model, aliases and overrides.
// Written for this plugin from the original card's documented configuration; no third-party code.
import type { HassEntity } from "@homatic/sdk";

export type Obj = Record<string, unknown>;
export type Domain = "sensor" | "switch" | "binary_sensor" | "number";
export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
export const str = (v: unknown): string | undefined => (typeof v === "string" && v.trim() !== "" ? v.trim() : undefined);
export const MAX_CELLS = 48;
export const MAX_PACKS = 8;
export const MAX_TEMPS = 4;
const GONE = new Set(["", "unknown", "unavailable", "none", "null", "nan"]);
export const isGone = (s: unknown) => s === undefined || s === null || GONE.has(String(s).trim().toLowerCase());
export const numOf = (e: HassEntity | undefined): number | undefined => {
  if (!e || isGone(e.state)) return undefined;
  const n = Number(e.state);
  return Number.isFinite(n) ? n : undefined;
};

/** Older ESPHome names tried after the key's own name. */
const ALIASES: Record<string, string[]> = {
  power_tube_temperature: ["mosfet_temperature"],
  total_battery_capacity_setting: ["full_charge_capacity"],
  balance_starting_voltage: ["balancing_start_voltage"],
  balance_trigger_voltage: ["balancing_trigger_voltage"],
  capacity_remaining: ["remaining_capacity"],
  total_charging_cycle_capacity: ["total_battery_cycle_capacity"],
  balancing_current: ["balance_current"],
  balancing: ["balancer_status"],
};

interface Preset { prefix: string; temps?: number; buttons?: boolean; cells?: number; entities: Record<string, string> }
const seplosBleCells = Object.fromEntries(Array.from({ length: 16 }, (_, i) => [`cell_voltage_${i + 1}`, `pack_{pack}_cell_${i + 1}_voltage`]));
const seplosBleTemps = Object.fromEntries(Array.from({ length: 4 }, (_, i) => [`temperature_sensor_${i + 1}`, `pack_{pack}_temperature_${i + 1}`]));
export const PRESETS: Record<string, Preset> = {
  jk: { prefix: "jk_bms", entities: {} },
  seplos_v3_modbus: {
    prefix: "seplos_bms", temps: 4, buttons: false,
    entities: {
      capacity_remaining: "remaining_capacity", total_battery_capacity_setting: "total_capacity", total_charging_cycle_capacity: "total_discharge_capacity",
      charging_cycles: "cycle", power_tube_temperature: "mosfet_temperature",
      temperature_sensor_1: "cell_temperature_1", temperature_sensor_2: "cell_temperature_2", temperature_sensor_3: "cell_temperature_3", temperature_sensor_4: "cell_temperature_4",
    },
  },
  seplos_v3_ble: {
    prefix: "seplos_bms_v3_ble", temps: 4, cells: 16,
    entities: {
      total_voltage: "pack_{pack}_voltage", current: "pack_{pack}_current", state_of_charge: "pack_{pack}_battery_level", charging_cycles: "pack_{pack}_cycles",
      power_tube_temperature: "pack_{pack}_mosfet_temperature", delta_cell_voltage: "delta_voltage", total_battery_capacity_setting: "total_capacity",
      errors: "problem_code", software_version: "firmware_version",
      charging: "binary_sensor.{prefix}_charging", discharging: "binary_sensor.{prefix}_discharging", heater: "binary_sensor.{prefix}_heating",
      power: "", balancing_current: "", balancer: "", capacity_remaining: "", total_charging_cycle_capacity: "", hardware_version: "", total_runtime_formatted: "",
      ...seplosBleCells, ...seplosBleTemps,
    },
  },
};
export const presetOf = (c: Obj): Preset => PRESETS[str(c.bmsModel) ?? "jk"] ?? PRESETS.jk!;

/** The device prefix without a domain (`sensor.jk_bms` → `jk_bms`). */
export const prefixOf = (c: Obj): string => {
  const p = str(c.prefix) ?? presetOf(c).prefix;
  return p.includes(".") ? p.slice(p.indexOf(".") + 1) : p;
};
const packIndex = (c: Obj): number => {
  const n = Number(c.packIndex ?? c.batteryNumber ?? 1);
  return Number.isInteger(n) && n >= 1 ? n - 1 : 0;
};
const expand = (v: string, c: Obj) => v.replace(/\{prefix\}/g, prefixOf(c)).replace(/\{pack\}/g, String(packIndex(c)));
const withDomain = (v: string, d: Domain) => (v.includes(".") ? v : `${d}.${v}`);
const prefixed = (c: Obj, suffix: string, d: Domain): string | undefined => {
  const v = expand(suffix, c);
  if (!v) return undefined;
  if (v.includes(".")) return v;
  const p = prefixOf(c);
  return p ? `${d}.${p}_${v}` : undefined;
};
const listItem = (v: unknown, i: number) => (Array.isArray(v) ? str(v[i - 1]) : undefined);
const entitiesOf = (c: Obj): Obj => (isObj(c.entities) ? c.entities : {});

function cellEntity(c: Obj, key: string, d: Domain): string | undefined {
  const m = /^cell_(voltage|resistance)_(\d+)$/.exec(key);
  if (!m) return undefined;
  const i = Number(m[2]);
  const voltage = m[1] === "voltage";
  const manual = listItem(voltage ? c.cells : c.cellResistances ?? c.cell_resistances, i);
  if (manual) return withDomain(expand(manual, c), d);
  const pre = str(entitiesOf(c)[voltage ? "cell_prefix" : "cell_resistance_prefix"]) ?? str(voltage ? c.cellPrefix : c.cellResistancePrefix);
  return pre ? withDomain(`${expand(pre, c)}${i}`, d) : undefined;
}

/** Entity ids tried for `key`, best first: cell lists/prefixes, `entities` override, preset, aliases, the key's own name. */
export function candidates(c: Obj, key: string, d: Domain = "sensor"): string[] {
  const cell = cellEntity(c, key, d);
  if (cell) return [cell];
  const manual = str(entitiesOf(c)[key]);
  const preset = presetOf(c).entities[key];
  const out: (string | undefined)[] = [];
  if (manual) out.push(prefixed(c, manual, d));
  if (preset === "") return out.filter((x): x is string => !!x);
  if (preset !== undefined) out.push(prefixed(c, preset, d));
  for (const a of ALIASES[key] ?? []) out.push(prefixed(c, a, d));
  out.push(prefixed(c, key, d));
  return [...new Set(out.filter((x): x is string => !!x))];
}

export type States = Record<string, HassEntity>;
export interface Resolved { id: string | undefined; e: HassEntity | undefined }
/** The first candidate that exists, else the first candidate's id (for more-info) with no entity. */
export function resolve(states: States, c: Obj, key: string, d: Domain = "sensor"): Resolved {
  const ids = candidates(c, key, d);
  for (const id of ids) if (states[id] && !isGone(states[id]!.state)) return { id, e: states[id] };
  for (const id of ids) if (states[id]) return { id, e: states[id] };
  return { id: ids[0], e: undefined };
}

export const cellCountOf = (c: Obj): number => {
  const n = Number(c.cellCount ?? presetOf(c).cells ?? (Array.isArray(c.cells) ? c.cells.length : 16));
  return Number.isInteger(n) ? Math.min(MAX_CELLS, Math.max(1, n)) : 16;
};
export const tempCountOf = (c: Obj): number => {
  const n = Number(c.tempSensorsCount ?? presetOf(c).temps ?? 0);
  return Number.isInteger(n) ? Math.min(MAX_TEMPS, Math.max(0, n)) : 0;
};
export const flag = (v: unknown, dflt: boolean): boolean => (v === undefined || v === null ? dflt : v === true || v === 1 || v === "1" || v === "true");

/** Balancer bitmask (`0b…`, a 0/1 string of cellCount digits, `0x…` or a decimal) → is cell `i` (1-based) balancing. */
export function maskOf(state: string | undefined, cells: number): bigint {
  const v = state?.trim() ?? "";
  if (!v || isGone(v)) return 0n;
  try {
    if (/^0b[01]+$/i.test(v) || /^0x[0-9a-f]+$/i.test(v)) return BigInt(v);
    if (/^[01]+$/.test(v) && v.length === cells) return BigInt(`0b${v}`);
    if (/^\d+$/.test(v)) return BigInt(v);
  } catch { /* not a mask */ }
  return 0n;
}
export const isBalancingCell = (mask: bigint, i: number) => mask !== 0n && i >= 1 && (mask & (1n << BigInt(i - 1))) !== 0n;

type U = "V" | "mV" | "Ω" | "mΩ";
const unitOf = (u: string | undefined): U | undefined => {
  switch (u?.trim().toLowerCase()) {
    case "v": return "V";
    case "mv": return "mV";
    case "ω": case "ohm": case "ohms": return "Ω";
    case "mω": case "mohm": case "mohms": return "mΩ";
    default: return undefined;
  }
};
/** A value converted from its sensor unit into the configured one (V↔mV, Ω↔mΩ): `0.012 V` → `12 mV`. */
export function convert(v: number, from: string | undefined, to: string | undefined): { v: number; unit: string; digits: number } {
  const f = unitOf(from), t = unitOf(to);
  if (!f || !t || (f.endsWith("V") !== t.endsWith("V"))) return { v, unit: to ?? from ?? "", digits: 3 };
  const base = f.startsWith("m") ? v / 1000 : v;
  return { v: t.startsWith("m") ? base * 1000 : base, unit: t, digits: t.startsWith("m") ? 0 : 3 };
}

/** Cell numbers in display order. `bankMode`: column k holds cells k·rows+1…, read across rows; `incremental`: 1, 2, 3… */
export function cellOrder(count: number, columns: number, bank: boolean): number[] {
  if (!bank || columns <= 1) return Array.from({ length: count }, (_, i) => i + 1);
  const rows = Math.ceil(count / columns);
  const out: number[] = [];
  for (let r = 0; r < rows; r++) for (let k = 0; k < columns; k++) { const n = k * rows + r + 1; if (n <= count) out.push(n); }
  return out;
}
