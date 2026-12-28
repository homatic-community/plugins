// Pure helpers of the air quality card: metric tables, tiers, unit conversion, recommendations.
import type { JSONValue } from "@homatic/sdk";

export type Obj = Record<string, JSONValue>;
export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
export const str = (v: unknown) => (typeof v === "string" && v.trim() !== "" ? v.trim() : undefined);
export const numOf = (v: unknown): number | undefined => {
  if (typeof v === "number") return Number.isFinite(v) ? v : undefined;
  if (typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v))) return Number(v);
  return undefined;
};

const AQ = ["#4caf50", "#8bc34a", "#ffc107", "#ff9800", "#f44336"];
const TEMP = ["#2196f3", "#03a9f4", "#4caf50", "#ff9800", "#f44336"];
const BELL = ["#ff9800", "#8bc34a", "#4caf50", "#8bc34a", "#ff9800"];
const O2 = ["#f44336", "#ff9800", "#4caf50", "#ff9800", "#f44336"];

export interface Def { thresholds: number[]; colors: string[]; labels: string[] }
const G5 = ["excellent", "good", "moderate", "elevated", "poor"];
const DEFS: Record<string, Def> = {
  co: { thresholds: [4, 9, 35, 100], colors: AQ, labels: ["safe", "low", "moderate", "high", "dangerous"] },
  co2: { thresholds: [600, 800, 1000, 1500], colors: AQ, labels: G5 },
  pm25: { thresholds: [5, 15, 25, 35], colors: AQ, labels: G5 },
  pm10: { thresholds: [15, 45, 75, 150], colors: AQ, labels: G5 },
  pm1: { thresholds: [5, 15, 25, 35], colors: AQ, labels: G5 },
  pm03: { thresholds: [500, 1000, 3000, 5000], colors: AQ, labels: ["clean", "good", "moderate", "elevated", "poor"] },
  pm4: { thresholds: [10, 25, 37.5, 50], colors: AQ, labels: G5 },
  hcho: { thresholds: [20, 50, 100, 200], colors: AQ, labels: G5 },
  no2: { thresholds: [10, 25, 40, 200], colors: AQ, labels: G5 },
  o3: { thresholds: [60, 100, 180, 240], colors: AQ, labels: G5 },
  c3h8: { thresholds: [0.05, 0.21, 0.42, 1.05], colors: AQ, labels: ["safe", "low", "moderate", "high", "dangerous"] },
  o2: { thresholds: [16, 19.5, 23.5, 25], colors: O2, labels: ["dangerous", "low", "normal", "enriched", "dangerous"] },
  nox_ppb: { thresholds: [20, 53, 100, 360], colors: AQ, labels: G5 },
  nox_index: { thresholds: [5, 20, 150, 300], colors: AQ, labels: G5 },
  radon: { thresholds: [48, 100, 148, 300], colors: AQ, labels: ["excellent", "good", "elevated", "high", "dangerous"] },
  humidity: { thresholds: [30, 40, 50, 60], colors: BELL, labels: ["too_dry", "dry", "comfortable", "humid", "too_humid"] },
  pressure: { thresholds: [990, 1005, 1025, 1040], colors: BELL, labels: ["low", "slightly_low", "normal", "slightly_high", "high"] },
  noise: { thresholds: [35, 45, 55, 70], colors: AQ, labels: ["quiet", "moderate", "elevated", "loud", "very_loud"] },
  tvoc_ppb: { thresholds: [100, 300, 500, 1000], colors: AQ, labels: G5 },
  tvoc_index: { thresholds: [100, 150, 250, 400], colors: AQ, labels: G5 },
  temp_c: { thresholds: [18, 20, 22, 24], colors: TEMP, labels: ["cold", "cool", "comfortable", "warm", "hot"] },
  temp_f: { thresholds: [65, 68, 72, 76], colors: TEMP, labels: ["cold", "cool", "comfortable", "warm", "hot"] },
};

/** Graphs in their default order. */
export const ORDER = ["co", "radon", "co2", "pm25", "pm10", "pm1", "pm03", "hcho", "tvoc", "pm4", "nox", "c3h8", "o2", "no2", "o3", "noise", "humidity", "temperature", "pressure"];
export const SHORT: Record<string, string> = { co: "CO", radon: "Radon", co2: "CO₂", pm25: "PM2.5", pm10: "PM10", pm1: "PM1", pm03: "PM0.3", hcho: "HCHO", tvoc: "tVOC", pm4: "PM4", nox: "NOx", c3h8: "Propane", o2: "O₂", no2: "NO₂", o3: "O₃", noise: "Noise", humidity: "Humidity", temperature: "Temperature", pressure: "Pressure" };
export const ICON: Record<string, string> = { co: "mdi:molecule-co", radon: "mdi:radioactive", co2: "mdi:molecule-co2", pm25: "mdi:blur", pm10: "mdi:blur", pm1: "mdi:blur", pm03: "mdi:blur", hcho: "mdi:molecule", tvoc: "mdi:molecule", pm4: "mdi:blur", nox: "mdi:molecule", c3h8: "mdi:propane-tank", o2: "mdi:lungs", no2: "mdi:molecule", o3: "mdi:molecule", noise: "mdi:volume-high", humidity: "mdi:water-percent", temperature: "mdi:thermometer", pressure: "mdi:gauge" };
export const DEFAULT_UNIT: Record<string, string> = { co: "ppm", co2: "ppm", pm25: "µg/m³", pm10: "µg/m³", pm1: "µg/m³", pm4: "µg/m³", pm03: "/0.1L", hcho: "ppb", no2: "µg/m³", o3: "µg/m³", c3h8: "%", o2: "%", radon: "Bq/m³", humidity: "%", pressure: "hPa", noise: "dB" };

/** The metrics whose reading also names an outdoor sensor. */
export const entityKey = (m: string, outdoor = false) => `${outdoor ? "outdoor_" : ""}${m}_entity`;
export const configKeys = (): string[] => {
  const keys: string[] = ["radon_longterm_entity", "outdoor_radon_longterm_entity", "air_quality_entity", "tap_action.entity", "hold_action.entity", "double_tap_action.entity", "recommendation_action.entity", "recommendation_action.target.entity_id", "tap_action.target.entity_id", "hold_action.target.entity_id", "double_tap_action.target.entity_id"];
  for (const m of ORDER) keys.push(entityKey(m), entityKey(m, true));
  return keys;
};

const norm = (u: string | undefined) => (u ?? "").replace(/μ/g, "µ").replace(/\s+/g, "").toLowerCase();
const MOL: Record<string, number> = { co: 28.01, hcho: 30.03, no2: 46.0055, o3: 48 };
const V = 24.45; // molar volume at 25 °C, L/mol

/** The factor taking a reading in `unit` to the threshold unit of the metric (1 when unknown). */
export function unitFactor(metric: string, unit: string | undefined): number {
  const u = norm(unit);
  const m = MOL[metric];
  if (metric === "radon") return u === "pci/l" ? 37 : 1;
  if (!m) return 1;
  // Thresholds: CO ppm, HCHO ppb, NO2 and O3 µg/m³.
  const toPpm: Record<string, number> = { ppm: 1, ppb: 0.001, "µg/m³": V / m / 1000, "mg/m³": V / m };
  const toPpb: Record<string, number> = { ppm: 1000, ppb: 1, "µg/m³": V / m, "mg/m³": (V / m) * 1000 };
  const toUg: Record<string, number> = { ppm: (m / V) * 1000, ppb: m / V, "µg/m³": 1, "mg/m³": 1000 };
  const t = metric === "co" ? toPpm : metric === "hcho" ? toPpb : toUg;
  const key = Object.keys(t).find((k) => norm(k) === u);
  return key ? t[key]! : 1;
}

export interface Cfg { c: Obj }
/** Four ascending numbers, else undefined. */
export function overrideOf(raw: unknown): number[] | undefined {
  if (!Array.isArray(raw) || raw.length !== 4) return undefined;
  const n = raw.map(numOf);
  if (n.some((x) => x === undefined)) return undefined;
  return n as number[];
}

/** Whether a tVOC/NOx sensor reports the unitless Sensirion index (config `<m>_unit`, else the sensor's unit). */
export function isIndex(cfgUnit: unknown, sensorUnit: string | undefined): boolean {
  const c = str(cfgUnit);
  if (c === "index") return true;
  if (c === "ppb") return false;
  const u = norm(sensorUnit);
  return u === "" || u === "index";
}

export function defKey(metric: string, c: Obj, units: { tvoc?: string; nox?: string; temperature?: string }): string {
  if (metric === "tvoc") return isIndex(c.tvoc_unit, units.tvoc) ? "tvoc_index" : "tvoc_ppb";
  if (metric === "nox") return isIndex(c.nox_unit, units.nox) ? "nox_index" : "nox_ppb";
  if (metric === "temperature") {
    const cu = str(c.temperature_unit)?.toUpperCase();
    const su = (units.temperature ?? "").toUpperCase();
    return cu === "F" || (cu !== "C" && su.includes("F")) ? "temp_f" : "temp_c";
  }
  return metric;
}

export function thresholdsOf(metric: string, key: string, c: Obj): number[] {
  return overrideOf(c[`${metric}_thresholds`]) ?? DEFS[key]!.thresholds;
}
export const defOf = (key: string) => DEFS[key]!;

/** The tier (0–4): the number of boundaries the value has reached. */
export function tierOf(value: number, thresholds: number[]): number {
  let t = 0;
  for (const b of thresholds) if (value >= b) t++;
  return t;
}

export const SEVERITY: Record<string, number> = { "#4caf50": 0, "#8bc34a": 1, "#03a9f4": 1, "#ffc107": 2, "#2196f3": 2, "#ff9800": 3, "#f44336": 4 };
export const PRIORITY: Record<string, number> = { co: 10, c3h8: 10, o2: 10, radon: 5 };

export interface Reading { metric: string; key: string; value: number; unit: string; tier: number; color: string; label: string; thresholds: number[]; severity: number }
export const LIFE_SAFETY = ["co", "c3h8", "o2"];

/** Recommendation key from the readings (`value` per metric in threshold units). */
export function recommendation(r: Record<string, Reading | undefined>, outdoorWorse: { pm25: boolean; co2: boolean }): string {
  const above = (m: string, tier: number) => { const x = r[m]; return !!x && x.value >= x.thresholds[tier]!; };
  const co = r.co, c3 = r.c3h8, o2 = r.o2;
  if (co && above("co", 3)) return "co_danger";
  if (co && above("co", 2)) return "co_warning";
  if (c3 && above("c3h8", 2)) return "propane_danger";
  if (c3 && above("c3h8", 1)) return "propane_warning";
  if (o2 && o2.value < o2.thresholds[0]!) return "o2_danger";
  if (o2 && o2.value < o2.thresholds[1]!) return "o2_warning";
  if (co && above("co", 1)) return "co_elevated";
  let key = "all_good";
  if (above("co2", 3)) key = "ventilate_now";
  else if (above("pm25", 3) || above("pm10", 3)) key = "run_air_purifier";
  else if (above("hcho", 2)) key = "ventilate_formaldehyde";
  else if (above("no2", 3)) key = "ventilate_no2";
  else if (above("o3", 3)) key = "ventilate_o3";
  else if (above("tvoc", 2)) key = "ventilate_vocs";
  else if (above("pm25", 2) && above("co2", 2)) key = "air_purifier_ventilate";
  else if (above("pm25", 2)) key = "run_air_purifier";
  else if (above("pm10", 2)) key = "consider_air_purifier";
  else if (above("co2", 2)) key = "open_window";
  else if (r.humidity && r.humidity.value < r.humidity.thresholds[0]!) key = "too_dry";
  else if (above("humidity", 3)) key = "too_humid";
  else if (above("noise", 3)) key = "reduce_noise";
  else if (above("co2", 1) || above("pm25", 1)) key = "consider_ventilating";
  const ventilation = ["ventilate_now", "open_window", "consider_ventilating", "air_purifier_ventilate", "ventilate_formaldehyde", "ventilate_vocs", "ventilate_no2", "ventilate_o3"];
  if ((outdoorWorse.pm25 || outdoorWorse.co2) && ventilation.includes(key)) return above("pm25", 2) ? "run_air_purifier" : "keep_windows_closed";
  return key;
}

export const REC_SEVERITY: Record<string, "good" | "moderate" | "poor" | "critical"> = {
  all_good: "good", co_danger: "critical", co_warning: "critical", propane_danger: "critical", propane_warning: "critical", o2_danger: "critical", o2_warning: "critical",
  co_elevated: "poor", ventilate_now: "poor", run_air_purifier: "poor", air_purifier_ventilate: "poor", open_window: "poor", keep_windows_closed: "poor", ventilate_formaldehyde: "poor",
  ventilate_vocs: "poor", ventilate_no2: "poor", ventilate_o3: "poor", consider_air_purifier: "poor", consider_ventilating: "moderate", too_dry: "moderate", too_humid: "moderate", reduce_noise: "moderate",
};
export const REC_ICON: Record<string, string> = {
  all_good: "mdi:check-circle", consider_ventilating: "mdi:information", open_window: "mdi:window-open-variant", run_air_purifier: "mdi:air-purifier", consider_air_purifier: "mdi:air-purifier",
  air_purifier_ventilate: "mdi:alert", ventilate_now: "mdi:alert-circle", ventilate_formaldehyde: "mdi:alert-circle", ventilate_vocs: "mdi:alert-circle", ventilate_no2: "mdi:alert-circle",
  ventilate_o3: "mdi:alert-circle", co_danger: "mdi:alert-octagon", co_warning: "mdi:alert-octagon", co_elevated: "mdi:alert", propane_danger: "mdi:propane-tank", propane_warning: "mdi:propane-tank",
  o2_danger: "mdi:lungs", o2_warning: "mdi:lungs", keep_windows_closed: "mdi:window-closed-variant", reduce_noise: "mdi:volume-high", too_dry: "mdi:water-off", too_humid: "mdi:water-alert",
};
export const SEV_COLOR = { good: "#4caf50", moderate: "#ffc107", poor: "#ff9800", critical: "#f44336" };
