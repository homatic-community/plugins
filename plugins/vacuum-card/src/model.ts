import type { JSONValue } from "@homatic/sdk";

export type ActionName = "start" | "resume" | "pause" | "stop" | "locate" | "return_to_base";

export interface Stat { entity_id?: string; attribute?: string; value_template?: string; unit?: string; subtitle?: string }
export interface ServiceAction { service?: string; service_data?: Record<string, JSONValue>; target?: Record<string, JSONValue> }
export interface Shortcut extends ServiceAction { name?: string; icon?: string }

export interface Config {
  entity?: string;
  battery_entity?: string;
  map?: string;
  map_refresh?: number;
  image?: string;
  show_name?: boolean;
  show_status?: boolean;
  show_toolbar?: boolean;
  compact_view?: boolean;
  stats?: Record<string, Stat[]>;
  actions?: Partial<Record<ActionName, ServiceAction>>;
  shortcuts?: Shortcut[];
}

/** The toolbar buttons for a vacuum state, like the original card. */
export function toolbarFor(state: string): ActionName[] {
  switch (state) {
    case "cleaning": case "on": case "auto": case "spot": case "edge": case "single_room": return ["pause", "stop", "return_to_base"];
    case "paused": return ["resume", "stop", "return_to_base"];
    case "returning": return ["resume", "pause"];
    case "docked": case "charging": return ["start", "locate"];
    case "idle": return ["start", "locate", "return_to_base"];
    case "error": return ["start", "locate", "return_to_base"];
    default: return ["start", "return_to_base"];
  }
}

export const ACTION_ICON: Record<ActionName, string> = {
  start: "mdi:play", resume: "mdi:play", pause: "mdi:pause", stop: "mdi:stop", locate: "mdi:map-marker", return_to_base: "mdi:home-map-marker",
};
export const ACTION_SERVICE: Record<ActionName, string> = {
  start: "start", resume: "start", pause: "pause", stop: "stop", locate: "locate", return_to_base: "return_to_base",
};

/** Built-in stats per state; `stats.<state>` in the config replaces them, `stats.default` is the fallback. */
export const DEFAULT_STATS: Record<string, Stat[]> = {
  cleaning: [{ attribute: "cleaned_area", unit: "m²" }, { attribute: "cleaning_time", unit: "min" }],
};

export function statsFor(state: string, stats: Config["stats"]): { key: string; list: Stat[] } {
  if (stats && Array.isArray(stats[state])) return { key: state, list: stats[state]! };
  if (stats && Array.isArray(stats.default)) return { key: "default", list: stats.default };
  return { key: state, list: DEFAULT_STATS[state] ?? [] };
}

export const asText = (v: unknown): string => (v === undefined || v === null ? "" : typeof v === "string" ? v : typeof v === "number" || typeof v === "boolean" ? String(v) : JSON.stringify(v));

export const isTemplate = (v: unknown): v is string => typeof v === "string" && (v.includes("{{") || v.includes("{%"));

export function batteryIcon(level: number, charging: boolean): string {
  const n = Math.max(0, Math.min(100, Math.round(level / 10) * 10));
  if (charging) return n >= 100 ? "mdi:battery-charging-100" : `mdi:battery-charging-${n}`;
  return n >= 100 ? "mdi:battery" : n <= 0 ? "mdi:battery-outline" : `mdi:battery-${n}`;
}

/** Splits `domain.service`; undefined for anything else. */
export function splitService(s: unknown): [string, string] | undefined {
  if (typeof s !== "string") return undefined;
  const m = /^([a-z_][a-z0-9_]*)\.([a-z_][a-z0-9_]*)$/.exec(s);
  return m ? [m[1]!, m[2]!] : undefined;
}

/** Entity ids named by `service_data.entity_id` / `target.entity_id`, else the fallback. Other data stays as data. */
export function splitTarget(a: ServiceAction, fallback: string): { data: Record<string, JSONValue>; ids: string[] } {
  const { entity_id: fromData, ...data } = a.service_data ?? {};
  const fromTarget = a.target?.entity_id;
  const pick = (v: JSONValue | undefined) => (typeof v === "string" ? [v] : Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
  const ids = [...pick(fromTarget), ...pick(fromData)];
  return { data, ids: ids.length ? ids : [fallback] };
}
