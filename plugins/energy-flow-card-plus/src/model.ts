import type { HassEntity } from "@homatic/sdk";
import { clamp, colourOf, isObj, numOf, objs, str, type Obj } from "./util.ts";

export type Ents = Record<string, HassEntity>;

/** Watts from an entity: kW and MW are converted, other units are used as they are. */
export function watts(e: HassEntity | undefined, attribute?: string): number | undefined {
  if (!e) return undefined;
  const v = numOf(attribute ? e.attributes[attribute] : e.state);
  if (v === undefined) return undefined;
  return toWh(v, String(e.attributes.unit_of_measurement ?? "Wh"));
}
/** Watt-hours from a value in Wh, kWh or MWh (other units, e.g. m³, are used as they are). */
export const toWh = (v: number, unit: string): number => (unit === "kWh" ? v * 1000 : unit === "MWh" ? v * 1e6 : unit === "GWh" ? v * 1e9 : v);
export const entityId = (v: unknown): string | undefined => (typeof v === "string" ? str(v) : undefined);

export interface Fmt { kiloThreshold: number; baseDecimals: number; kiloDecimals: number; megaDecimals: number; trailing: boolean }
/** `1.5 kWh` / `300 Wh`: scale by `unit_of_measurement` when set, else dynamically. */
export function formatPower(w: number, f: Fmt, language: string, o: { unit?: string; space?: boolean; decimals?: number } = {}): string {
  const sp = o.space === false ? "" : " ";
  const num = (n: number, d: number) => {
    try { return new Intl.NumberFormat(language, { minimumFractionDigits: f.trailing ? d : 0, maximumFractionDigits: d }).format(n); } catch { return n.toFixed(d); }
  };
  const u = o.unit;
  if (u === "Wh") return `${num(w, o.decimals ?? f.baseDecimals)}${sp}Wh`;
  if (u === "kWh") return `${num(w / 1000, o.decimals ?? f.kiloDecimals)}${sp}kWh`;
  if (u === "MWh") return `${num(w / 1e6, o.decimals ?? f.megaDecimals)}${sp}MWh`;
  if (u) return `${num(w, o.decimals ?? f.baseDecimals)}${sp}${u}`;
  const abs = Math.abs(w);
  if (abs >= 1e6) return `${num(w / 1e6, o.decimals ?? f.megaDecimals)}${sp}MWh`;
  if (abs >= (f.kiloThreshold > 0 ? f.kiloThreshold : 1000)) return `${num(w / 1000, o.decimals ?? f.kiloDecimals)}${sp}kWh`;
  return `${num(w, o.decimals ?? f.baseDecimals)}${sp}Wh`;
}

export interface Flows {
  solarToHome: number; solarToGrid: number; solarToBattery: number;
  gridToHome: number; gridToBattery: number;
  batteryToHome: number; batteryToGrid: number;
  home: number;
}
export type Topology = "standard" | "battery_hub" | "isolated_battery";
/** Splits solar, grid and battery readings into the lines between them. Positive grid / battery = consumption (battery: charging). */
export function computeFlows(r: { gridIn: number; gridOut: number; solar: number; batIn: number; batOut: number }, topology: Topology, homeOverride?: number): Flows {
  const gridIn = Math.max(r.gridIn, 0), gridOut = Math.max(r.gridOut, 0), batIn = Math.max(r.batIn, 0), batOut = Math.max(r.batOut, 0), sun = Math.max(r.solar, 0);
  const home = homeOverride ?? Math.max(0, gridIn + sun + batOut - gridOut - batIn);
  const f: Flows = { solarToHome: 0, solarToGrid: 0, solarToBattery: 0, gridToHome: 0, gridToBattery: 0, batteryToHome: 0, batteryToGrid: 0, home };
  if (topology === "battery_hub") {
    f.solarToBattery = sun; f.gridToBattery = gridIn; f.batteryToGrid = gridOut; f.batteryToHome = home;
    return f;
  }
  if (topology === "isolated_battery") {
    f.solarToBattery = Math.min(sun, batIn); f.batteryToHome = batOut;
    f.solarToGrid = Math.min(sun - f.solarToBattery, gridOut);
    f.solarToHome = Math.max(0, sun - f.solarToBattery - f.solarToGrid);
    f.gridToHome = gridIn;
    return f;
  }
  f.solarToGrid = Math.min(sun, gridOut);
  f.batteryToGrid = Math.min(batOut, gridOut - f.solarToGrid);
  f.solarToBattery = Math.min(sun - f.solarToGrid, batIn);
  f.gridToBattery = Math.min(gridIn, batIn - f.solarToBattery);
  f.solarToHome = Math.max(0, sun - f.solarToGrid - f.solarToBattery);
  f.batteryToHome = Math.max(0, batOut - f.batteryToGrid);
  f.gridToHome = Math.max(0, gridIn - f.gridToBattery);
  return f;
}

export interface FlowRate { min: number; max: number }
/** Seconds per dot on a 175 px line. `total` is the sum of all lines (relative model). */
export function flowDuration(value: number, r: FlowRate, total: number): number {
  const v = Math.abs(value);
  return clamp(r.max - (total > 0 ? v / total : 0) * (r.max - r.min), r.min, r.max);
}
/** Dot speed in pt/s. The phone draws the lines on a calmer scale than the web card: 0.6 × the original pace. */
export const dotSpeed = (duration: number): number => Math.round(((175 * 0.6) / Math.max(0.2, duration)) * 10) / 10;

export function colorsOf(o: unknown, defIn: string, defOut: string): { production: string; consumption: string; idle?: string } {
  const c = isObj(o) ? o : {};
  return { production: colourOf(c.production) ?? defIn, consumption: colourOf(c.consumption) ?? defOut, idle: colourOf(c.idle) };
}

// ---- visibility conditions ---------------------------------------------------------------------------------------

export function conditionHolds(c: unknown, ents: Ents, viewport: number): boolean {
  if (!isObj(c)) return true;
  const t = str(c.condition);
  if (t === "and") return objs(c.conditions).every((x) => conditionHolds(x, ents, viewport));
  if (t === "or") return objs(c.conditions).some((x) => conditionHolds(x, ents, viewport));
  if (t === "not") return !objs(c.conditions).every((x) => conditionHolds(x, ents, viewport));
  if (t === "screen") {
    const q = String(c.media_query ?? "");
    const min = /min-width:\s*(\d+)/.exec(q), max = /max-width:\s*(\d+)/.exec(q);
    return (!min || viewport >= Number(min[1])) && (!max || viewport <= Number(max[1]));
  }
  const id = str(c.entity), e = id ? ents[id] : undefined;
  if (t === "state") {
    if (!e) return false;
    const want = (v: unknown) => (Array.isArray(v) ? v.map(String) : v === undefined ? [] : [String(v)]);
    const st = c.state !== undefined ? want(c.state) : [];
    const not = c.state_not !== undefined ? want(c.state_not) : [];
    return (!st.length || st.includes(e.state)) && !not.includes(e.state);
  }
  if (t === "numeric_state") {
    const v = numOf(e?.state);
    if (v === undefined) return false;
    const ref = (x: unknown) => (typeof x === "string" && ents[x] ? numOf(ents[x]!.state) : numOf(x));
    const a = ref(c.above), b = ref(c.below);
    return (a === undefined || v > a) && (b === undefined || v < b);
  }
  return true;
}
