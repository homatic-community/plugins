// Pure helpers: details items, values, conditions, calculations, service data and colours.
import type { HassEntity, JSONValue } from "@homatic/sdk";

export type Obj = Record<string, JSONValue>;
export interface Item {
  entity_id?: string; attribute?: string; text?: string; unit?: string; unit_show?: boolean; unit_showontext?: boolean; service?: string;
  service_data?: Obj; icon?: string; round?: number | boolean; type?: string; dropdownitems?: (number | string)[]; calc_function?: string;
  calc_entities?: { entity_id?: string; attribute?: string }[]; conditional_entity?: string; conditional_attribute?: string; conditional_invert?: boolean;
}
export interface Details {
  name?: Item; location?: Item; status?: Item; substatus?: Item; smartcharging?: Item;
  info_left?: Item[]; info_right?: Item[]; group1?: Item[]; group2?: Item[]; group3?: Item[];
  stats?: Record<string, Item[]>; toolbar_left?: Record<string, Item[]>; toolbar_right?: Record<string, Item[]>;
  currentlimits?: number[]; statetext?: Record<string, string>;
  collapsiblebuttons?: Record<string, { text?: string; icon?: string }>;
}
export interface Config {
  entity?: string; name?: string; brand?: string; customCardTheme?: string; chargerImage?: string; customImage?: string;
  compact_view?: boolean; show_name?: boolean; show_leds?: boolean; show_status?: boolean; show_collapsibles?: boolean; show_toolbar?: boolean; show_stats?: boolean;
  localize?: boolean; details?: Details; tap_action?: Obj; hold_action?: Obj; double_tap_action?: Obj;
}

export const DEFAULT_LIMITS = [8, 10, 16, 20, 25, 32];
export const MAX_CALC = 8;
export const DEFAULT_PRECISION = 1;

const DEVICE_CLASS_ICONS: Record<string, string> = {
  voltage: "mdi:sine-wave", lock: "mdi:lock", connectivity: "mdi:wifi", current: "mdi:sine-wave", energy: "mdi:flash", power: "mdi:flash", plug: "mdi:power-plug", monetary: "mdi:cash",
};

/** `hass:play` is the old spelling of `mdi:play`. */
export const iconName = (v: unknown, fallback: string): string => {
  if (typeof v !== "string" || v === "") return fallback;
  return v.startsWith("hass:") ? `mdi:${v.slice(5)}` : v;
};

export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
export const asItems = (v: unknown): Item[] => (Array.isArray(v) ? (v.filter(isObj) as Item[]) : []);

/** A single entity item (`name`, `status`, ...): needs an `entity_id` or a `text`. */
export const asItem = (v: unknown): Item | undefined => (isObj(v) && ("entity_id" in v || "text" in v) ? (v as Item) : undefined);

/** `stats` / `toolbar_*`: the list for the charger's state, else `default`. */
export function forState(map: unknown, state: string): Item[] {
  if (!isObj(map)) return [];
  const list = map[state] ?? map.default;
  return asItems(list);
}

export function entityValue(e: HassEntity | undefined, attribute: string | undefined): string | null {
  if (!e || (e.state === "unavailable" && Object.keys(e.attributes).length === 0)) return null;
  if (attribute && attribute in e.attributes) {
    const v = e.attributes[attribute];
    return v === null || v === undefined ? "null" : typeof v === "object" ? JSON.stringify(v) : String(v);
  }
  return e.state;
}

export function calc(fn: string | undefined, values: (string | null)[]): number | undefined {
  const nums = values.map((v) => (v === null ? NaN : Number(v)));
  switch (fn) {
    case "max": return Math.max(...nums);
    case "min": return Math.min(...nums);
    case "sum": return nums.reduce((a, b) => a + b, 0);
    case "mean": return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : undefined;
    default: return undefined;
  }
}

/** Numbers are rounded (`round` digits, else one decimal); everything else stays as it is. */
export function roundValue(v: string | number | null, round: Item["round"]): string | null {
  if (v === null) return null;
  const n = Number(v);
  if (typeof v === "string" && v.trim() === "") return v;
  if (Number.isNaN(n)) return String(v);
  const d = round !== undefined && round !== false ? (Number.isInteger(round) ? (round as number) : DEFAULT_PRECISION) : DEFAULT_PRECISION;
  return n.toFixed(Math.min(10, Math.max(0, d)));
}

/** Whether a conditional item is hidden: the entity (or attribute) says off/false; `conditional_invert` flips it. */
export function hidden(item: Item, cond: HassEntity | undefined): boolean {
  if (!item.conditional_entity) return false;
  const off = (v: unknown) => v === "off" || v === "false" || v === false;
  let hide = false;
  if (cond && !(cond.state === "unavailable" && Object.keys(cond.attributes).length === 0)) {
    hide = off(cond.state);
    if (item.conditional_attribute) {
      const a = cond.attributes[item.conditional_attribute];
      if (a !== undefined && a !== null) hide = off(a) ? true : hide;
    }
  }
  return item.conditional_invert === true ? !hide : hide;
}

export function iconFor(item: Item, e: HassEntity | undefined): string {
  if (typeof item.icon === "string" && item.icon !== "") return iconName(item.icon, "mdi:crosshairs-question");
  if (e && typeof e.attributes.icon === "string" && e.attributes.icon !== "") return iconName(e.attributes.icon, "mdi:crosshairs-question");
  const dc = e?.attributes.device_class;
  if (typeof dc === "string" && DEVICE_CLASS_ICONS[dc]) return DEVICE_CLASS_ICONS[dc]!;
  return "mdi:crosshairs-question";
}

/** `#SERVICEVAL#` replaced in string values (one level deep, like the original). */
export function fillServiceData(data: Obj, val: string | number): Obj {
  const sub = (s: string) => s.split("#SERVICEVAL#").join(String(val));
  const out: Obj = {};
  for (const [k, v] of Object.entries(data)) {
    if (typeof v === "string") out[k] = sub(v);
    else if (isObj(v)) out[k] = Object.fromEntries(Object.entries(v).map(([a, b]) => [a, typeof b === "string" ? sub(b) : b])) as Obj;
    else out[k] = v;
  }
  return out;
}

/** Splits a service call's data into data and entity target: `entity_id` in the data or `target`, else `fallback`. */
export function splitCall(data: Obj | undefined, fallback: string[]): { data: Obj; ids: string[] } {
  const d: Obj = { ...(data ?? {}) };
  let ids: string[] = [];
  const take = (v: unknown) => { if (typeof v === "string") ids.push(v); else if (Array.isArray(v)) ids.push(...v.filter((x): x is string => typeof x === "string")); };
  take(d.entity_id); delete d.entity_id;
  if (isObj(d.target)) { take(d.target.entity_id); }
  delete d.target;
  ids = [...new Set(ids)];
  return { data: d, ids: ids.length > 0 ? ids : fallback };
}

export function splitService(s: unknown): [string, string] | undefined {
  if (typeof s !== "string") return undefined;
  const m = s.match(/^([a-z_][a-z0-9_]*)\.([a-z_][a-z0-9_]*)$/);
  return m ? [m[1]!, m[2]!] : undefined;
}

export interface Theme { bg: string | undefined; text: string; icon: string; accent: string }
export function themeFor(name: string | undefined): Theme {
  switch (name) {
    case "theme_custom": return { bg: undefined, text: "primary", icon: "accent", accent: "accent" };
    case "theme_transp_blue": return { bg: undefined, text: "#03a9f4", icon: "#03a9f4", accent: "#03a9f4" };
    case "theme_transp_black": return { bg: undefined, text: "#000000", icon: "#000000", accent: "#000000" };
    case "theme_transp_white": return { bg: undefined, text: "#ffffff", icon: "#ffffff", accent: "#ffffff" };
    case "theme_lightgrey_blue": return { bg: "#d3d3d3", text: "#03a9f4", icon: "#03a9f4", accent: "#03a9f4" };
    default: return { bg: "#03a9f4", text: "#ffffff", icon: "#ffffff", accent: "#ffffff" };
  }
}
export const THEMES = ["theme_default", "theme_custom", "theme_transp_blue", "theme_transp_black", "theme_transp_white", "theme_lightgrey_blue"];

export const BODY_COLOURS: Record<string, string> = {
  Generic: "#cfd8dc", Anthracite: "#37474f", Red: "#c62828", Black: "#212121", White: "#f5f5f5", Darkblue: "#0d2a52",
};

/** `/local/…` file of a custom image; backslashes are accepted (`\local\image.png`), nothing else is. */
export function localPath(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  const p = v.trim().replace(/\\/g, "/");
  return /^\/local\/(?!.*\.\.)[A-Za-z0-9._~/-]+$/.test(p) ? p : undefined;
}

export type LedMode = "off" | "two" | "all" | "flashing" | "error";
/** Which LEDs of the charger are lit for a state (the original shows 2 when disconnected, all when connected, flashing while charging). */
export function ledMode(state: string | null): LedMode {
  switch (state) {
    case "disconnected": return "two";
    case "awaiting_start": case "completed": case "ready_to_charge": return "all";
    case "charging": return "flashing";
    case "error": return "error";
    default: return "off";
  }
}
