// Pure helpers of the weather forecast card: attributes, grouping, colours, actions.
import { clamp, compassPoint, convertSpeed, convertTemp, fmtNumber, isObj, numOf, str, type Obj } from "./weather.ts";

export const ATTRS = ["humidity", "pressure", "wind_speed", "wind_gust_speed", "visibility", "ozone", "uv_index", "dew_point", "apparent_temperature", "cloud_coverage"] as const;
export const ATTR_ICONS: Record<string, string> = {
  humidity: "mdi:water-percent", pressure: "mdi:gauge", wind_speed: "mdi:weather-windy", wind_gust_speed: "mdi:weather-windy-variant", visibility: "mdi:eye", ozone: "mdi:molecule",
  uv_index: "mdi:weather-sunny-alert", dew_point: "mdi:thermometer-water", apparent_temperature: "mdi:thermometer", cloud_coverage: "mdi:cloud",
};

/** Colour of a temperature (°C) for the thresholds option: the colour of the highest threshold it reaches. */
export const TEMP_STEPS: [number, string][] = [[-10, "#2196f3"], [0, "#4fb3ff"], [8, "#ffeb3b"], [18, "#4caf50"], [26, "#ff9800"], [34, "#f44336"]];
export function tempColour(celsius: number): string {
  let c = TEMP_STEPS[0]![1];
  for (const [at, col] of TEMP_STEPS) if (celsius >= at) c = col;
  return c;
}
export const UV_STEPS: [number, string][] = [[0, "#289500"], [3, "#f7e400"], [6, "#f85900"], [8, "#d8001d"], [11, "#6b49c8"]];
export function uvColour(v: number): string {
  let c = UV_STEPS[0]![1];
  for (const [at, col] of UV_STEPS) if (v >= at) c = col;
  return c;
}

/** A normalised `show_attributes` entry. */
export interface AttrItem { name?: string; entity?: string; label?: string; icon?: string }
/** `true` = all available, a string, a list of strings/objects. */
export function attrItems(raw: unknown, available: (n: string) => boolean): AttrItem[] {
  if (raw === false || raw === undefined || raw === null) return [];
  if (raw === true) return ATTRS.filter(available).map((name) => ({ name }));
  const list = Array.isArray(raw) ? raw : [raw];
  const out: AttrItem[] = [];
  for (const it of list) {
    if (typeof it === "string" && it.trim()) out.push({ name: it.trim() });
    else if (isObj(it) && (str(it.name) || str(it.entity))) out.push({ name: str(it.name), entity: str(it.entity), label: str(it.label), icon: str(it.icon) });
  }
  return out.slice(0, 12);
}

export interface Slot { t: number; condition?: string; temperature?: number; templow?: number; precipitation?: number; precipitation_probability?: number; wind_speed?: number; wind_bearing?: number; uv_index?: number; humidity?: number; raw: Obj; hours: number }

/** Groups `size` consecutive hourly entries: temperature averaged, precipitation summed, probability and UV maxed, the commonest condition. */
export function groupSlots(items: (Obj & { t: number })[], size: number): Slot[] {
  const n = clamp(Math.round(size), 1, 24);
  const out: Slot[] = [];
  const avg = (xs: (number | undefined)[]) => { const v = xs.filter((x): x is number => x !== undefined); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : undefined; };
  const sum = (xs: (number | undefined)[]) => { const v = xs.filter((x): x is number => x !== undefined); return v.length ? v.reduce((a, b) => a + b, 0) : undefined; };
  const max = (xs: (number | undefined)[]) => { const v = xs.filter((x): x is number => x !== undefined); return v.length ? Math.max(...v) : undefined; };
  for (let i = 0; i < items.length; i += n) {
    const g = items.slice(i, i + n);
    const counts = new Map<string, number>();
    for (const it of g) { const c = str(it.condition); if (c) counts.set(c, (counts.get(c) ?? 0) + 1); }
    const condition = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    const f = (k: string) => g.map((x) => numOf(x[k]));
    out.push({
      t: g[0]!.t, condition, temperature: avg(f("temperature")), templow: numOf(g[0]!.templow), precipitation: sum(f("precipitation")), precipitation_probability: max(f("precipitation_probability")),
      wind_speed: avg(f("wind_speed")), wind_bearing: numOf(g[0]!.wind_bearing), uv_index: max(f("uv_index")), humidity: avg(f("humidity")), raw: g[0]!, hours: g.length,
    });
  }
  return out;
}

export const slotOf = (it: Obj & { t: number }): Slot => groupSlots([it], 1)[0]!;

/** The part list of `name`: text parts and the entity's name; device/area/floor can't be resolved by a plugin. */
export function nameOf(raw: unknown, friendly: string): string {
  if (typeof raw === "string") return raw.trim() || friendly;
  if (!Array.isArray(raw)) return friendly;
  const parts = raw.map((p) => (isObj(p) ? (p.type === "text" ? str(p.text) ?? "" : p.type === "entity" ? friendly : "") : "")).filter((x) => x !== "");
  return parts.join(" ").replace(/\s+/g, " ").trim() || friendly;
}

export function windText(speed: number | undefined, bearing: number | undefined, unit: string | undefined, locale: string, language: string): string | undefined {
  if (speed === undefined) return undefined;
  const dir = bearing !== undefined ? ` ${compassPoint(bearing, language)}` : "";
  return `${fmtNumber(speed, locale, 1)}${unit ? ` ${unit}` : ""}${dir}`;
}
export { convertSpeed, convertTemp };
export const precision = (v: unknown, fallback: number) => clamp(Math.round(numOf(v) ?? fallback), 0, 2);
