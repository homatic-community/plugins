import type { JSONValue } from "@homatic/sdk";

export interface Stat { entity_id?: string; attribute?: string; value_template?: string; unit?: string; subtitle?: string }
export interface Aqi { entity_id?: string; attribute?: string; unit?: string }
export interface Shortcut {
  name?: string; icon?: string; service?: string;
  service_data?: Record<string, JSONValue>; target?: Record<string, JSONValue>;
  percentage?: number; preset_mode?: string;
}
export interface Config {
  entity?: string;
  show_name?: boolean;
  show_state?: boolean;
  show_preset_mode?: boolean;
  show_toolbar?: boolean;
  compact_view?: boolean;
  aqi?: Aqi;
  stats?: Stat[];
  shortcuts?: Shortcut[];
}

export const asText = (v: unknown): string => (v === undefined || v === null ? "" : typeof v === "string" ? v : typeof v === "number" || typeof v === "boolean" ? String(v) : JSON.stringify(v));
export const isTemplate = (v: unknown): v is string => typeof v === "string" && (v.includes("{{") || v.includes("{%"));

export function splitService(s: unknown): [string, string] | undefined {
  if (typeof s !== "string") return undefined;
  const m = /^([a-z_][a-z0-9_]*)\.([a-z_][a-z0-9_]*)$/.exec(s);
  return m ? [m[1]!, m[2]!] : undefined;
}

/** Entity ids named by `service_data.entity_id` / `target.entity_id`, else the fallback. Other data stays as data. */
export function splitTarget(a: { service_data?: Record<string, JSONValue>; target?: Record<string, JSONValue> }, fallback: string): { data: Record<string, JSONValue>; ids: string[] } {
  const { entity_id: fromData, ...data } = a.service_data ?? {};
  const pick = (v: JSONValue | undefined) => (typeof v === "string" ? [v] : Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
  const ids = [...pick(a.target?.entity_id), ...pick(fromData)];
  return { data, ids: ids.length ? ids : [fallback] };
}

/** What a shortcut calls: its own service, else fan.set_percentage / fan.set_preset_mode. */
export function shortcutCall(sc: Shortcut, id: string): { domain: string; service: string; data: Record<string, JSONValue>; ids: string[] } | undefined {
  const svc = splitService(sc.service);
  if (svc) { const t = splitTarget(sc, id); return { domain: svc[0], service: svc[1], data: t.data, ids: t.ids }; }
  if (typeof sc.percentage === "number") return { domain: "fan", service: "set_percentage", data: { percentage: sc.percentage }, ids: [id] };
  if (typeof sc.preset_mode === "string" && sc.preset_mode !== "") return { domain: "fan", service: "set_preset_mode", data: { preset_mode: sc.preset_mode }, ids: [id] };
  return undefined;
}

/** A shortcut is highlighted when its percentage or preset mode is the fan's current one (never for services). */
export function shortcutActive(sc: Shortcut, attrs: Record<string, JSONValue>): boolean {
  if (splitService(sc.service)) return false;
  if (typeof sc.percentage === "number") return Number(attrs.percentage) === sc.percentage;
  if (typeof sc.preset_mode === "string") return attrs.preset_mode === sc.preset_mode;
  return false;
}
