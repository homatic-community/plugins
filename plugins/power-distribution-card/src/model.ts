import type { HassEntity } from "@homatic/sdk";
import type { Strings } from "./strings.ts";
import { boolOf, clamp, colourOf, isObj, numOf, str, type Obj } from "./util.ts";

export interface Preset { icon: string; name: keyof Strings; producer: boolean; consumer: boolean }
export const PRESETS: Record<string, Preset> = {
  battery: { icon: "mdi:battery-outline", name: "battery", producer: true, consumer: true },
  car_charger: { icon: "mdi:car-electric", name: "car", producer: false, consumer: true },
  consumer: { icon: "mdi:lightbulb", name: "consumer", producer: false, consumer: true },
  grid: { icon: "mdi:transmission-tower", name: "grid", producer: true, consumer: true },
  home: { icon: "mdi:home-assistant", name: "home", producer: false, consumer: true },
  hydro: { icon: "mdi:hydro-power", name: "hydro", producer: true, consumer: false },
  pool: { icon: "mdi:pool", name: "pool", producer: false, consumer: true },
  producer: { icon: "mdi:lightning-bolt-outline", name: "producer", producer: true, consumer: false },
  solar: { icon: "mdi:solar-power", name: "solar", producer: true, consumer: false },
  wind: { icon: "mdi:wind-turbine", name: "wind", producer: true, consumer: false },
  heating: { icon: "mdi:radiator", name: "heating", producer: false, consumer: true },
};

export interface Item {
  idx: number; def: Obj; entity?: string; placeholder: boolean; preset?: string; name: string; icon: string; value: number | undefined; raw: number | undefined;
  producer: boolean; consumer: boolean; excluded: boolean; unit: string;
}

/** Watts (or the value as it is for other units) from a state, with `invert_value`, `threshold` and `display_abs` applied by the caller. */
export function readValue(e: HassEntity | undefined, def: Obj): number | undefined {
  if (!e) return undefined;
  const attr = str(def.attribute);
  const n = numOf(attr ? e.attributes[attr] : e.state);
  if (n === undefined) return undefined;
  const unit = str(def.unit_of_measurement) ?? String(e.attributes.unit_of_measurement ?? "W");
  const w = unit === "kW" ? n * 1000 : unit === "MW" ? n * 1e6 : n;
  return boolOf(def.invert_value, false) ? -w : w;
}

export function formatValue(w: number, def: Obj, language: string, opts: { abs: boolean }): { text: string; unit: string } {
  const decimals = clamp(Math.round(numOf(def.decimals) ?? 2), 0, 6);
  let v = opts.abs ? Math.abs(w) : w;
  const mode = str(def.unit_of_display) ?? "W";
  let unit = "W";
  if (mode === "kW" || (mode === "adaptive" && Math.abs(v) >= 1000)) { v /= 1000; unit = "kW"; }
  else if (mode !== "W" && mode !== "adaptive") unit = mode;
  let text: string;
  try { text = new Intl.NumberFormat(language, { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(v); } catch { text = v.toFixed(decimals); }
  return { text, unit };
}

/** Colour for a value compared with `color_threshold` (`bigger`, `equal`, `smaller`). */
export function compareColor(spec: unknown, value: number, threshold: number): string | undefined {
  if (!isObj(spec)) return undefined;
  const key = value > threshold ? "bigger" : value < threshold ? "smaller" : "equal";
  return colourOf(spec[key]);
}

export interface Totals { production: number; consumption: number; autarky: number; ratio: number }
/** Autarky and ratio from the entities' signs: positive = production, negative = consumption. */
export function totals(items: Item[]): Totals {
  let production = 0, consumption = 0;
  for (const it of items) {
    if (it.excluded || it.value === undefined) continue;
    if (it.producer && it.value > 0) production += it.value;
    if (it.consumer && it.value < 0) consumption += -it.value;
  }
  const autarky = consumption === 0 ? 0 : Math.min(100, Math.round((production / consumption) * 100));
  const ratio = production === 0 ? 0 : Math.min(100, Math.round((consumption / production) * 100));
  return { production, consumption, autarky, ratio };
}

export const batteryIcon = (pct: number): string => { const l = clamp(Math.round(pct / 10) * 10, 0, 100); return l >= 100 ? "mdi:battery" : l <= 0 ? "mdi:battery-outline" : `mdi:battery-${l}`; };
