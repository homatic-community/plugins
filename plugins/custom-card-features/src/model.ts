import type { ActionConfig, HassEntity, JSONValue } from "@homatic/sdk";
import { Unsupported, renderDeep, type Vars } from "./tmpl.ts";

export type EntryType = "button" | "dropdown" | "input" | "selector" | "slider" | "spinbox" | "toggle";
export const ENTRY_TYPES: EntryType[] = ["button", "dropdown", "input", "selector", "slider", "spinbox", "toggle"];

export interface Act {
  action?: string;
  perform_action?: string;
  service?: string;
  data?: Record<string, JSONValue>;
  target?: { entity_id?: string | string[] };
  navigation_path?: string;
  confirmation?: boolean | { text?: string };
  [k: string]: JSONValue | undefined;
}
export interface Actions { tap_action?: Act; hold_action?: Act; double_tap_action?: Act; momentary_start_action?: Act; momentary_repeat_action?: Act; momentary_end_action?: Act }

export interface Entry extends Actions {
  type?: string;
  entity_id?: string;
  value_attribute?: string;
  value_from_hass_delay?: number;
  value_template?: string;
  icon?: string;
  label?: string;
  unit_of_measurement?: string;
  styles?: string;
  haptics?: boolean;
  thumb?: string;
  toggle_styles?: boolean;
  range?: (number | string)[];
  step?: number | string;
  ticks?: boolean;
  debounce_time?: number;
  debounceTime?: number;
  increment?: Entry;
  decrement?: Entry;
  option_type?: string;
  options?: OptionEntry[];
  option_attribute?: string;
  option_entity?: string;
  options_template?: string;
  option_template?: OptionEntry;
  option?: string;
  checked_icon?: string;
  unchecked_icon?: string;
  checked_values?: string[];
  check_numeric?: boolean | string;
  allow_list?: boolean | string;
  swipe_only?: boolean;
  full_swipe?: boolean;
}
export type OptionEntry = Entry & { option?: string };

export interface Config {
  type?: string;
  entity?: string;
  styles?: string;
  feature_height?: number | string;
  transparent?: boolean | string;
  entries?: Entry[];
  buttons?: Entry[];
  features?: { entries?: Entry[]; buttons?: Entry[]; styles?: string }[];
}

export const entriesOf = (row: { entries?: Entry[]; buttons?: Entry[] } | undefined): Entry[] => [
  ...(Array.isArray(row?.entries) ? row!.entries! : []),
  ...(Array.isArray(row?.buttons) ? row!.buttons! : []),
].filter((e) => e && typeof e === "object");

export const CHECKED = ["true", "yes", "on", "enable", "enabled", "open", "opening", "1"];
export const UNCHECKED = ["false", "no", "off", "disable", "disabled", "closed", "closing", "0", "undefined", "null"];

/** The toggle's on/off decision, like the original: allow list by default, block list with `allow_list: false`. */
export function isChecked(value: unknown, e: { checked_values?: string[]; check_numeric?: boolean | string; allow_list?: boolean | string }, checkedValues: string[]): boolean {
  const flag = (v: unknown, d: boolean) => (v === undefined ? d : String(v).toLowerCase() === "true");
  const allow = flag(e.allow_list, true);
  const values = checkedValues.length ? checkedValues.map((v) => v.toLowerCase()) : allow ? CHECKED : UNCHECKED;
  const numeric = flag(e.check_numeric, true);
  return allow === values.includes(String(value).toLowerCase()) || (numeric && Number(value) > 0);
}

export function deepGet(obj: unknown, path: string): unknown {
  let cur: unknown = obj;
  for (const p of path.split(".")) {
    if (cur === null || typeof cur !== "object") return undefined;
    cur = (cur as Record<string, unknown>)[p];
  }
  return cur;
}

const hms = (s: unknown): number => { const p = String(s ?? "0:0:0").split(":").map((x) => parseInt(x, 10) || 0); return (p[0] ?? 0) * 3600 + (p[1] ?? 0) * 60 + (p[2] ?? 0); };

/** The value of an entity's state or attribute, with the original's special attributes. */
export function readValue(e: HassEntity, attr: string, now: number): string | number | boolean | undefined {
  if (attr === "state") return e.state;
  const a = e.attributes as Record<string, unknown>;
  if (attr === "elapsed" && e.entity_id.startsWith("timer.")) {
    if (e.state === "idle") return 0;
    const duration = hms(a.duration);
    if (e.state === "active") {
      const end = Date.parse(String(a.finishes_at));
      return Number.isNaN(end) ? 0 : Math.min(Math.floor(duration - (end - now) / 1000), duration);
    }
    return Math.floor(duration - hms(a.remaining));
  }
  const v = deepGet(a, attr);
  if (v === undefined || v === null) return undefined;
  if (attr === "brightness") return Math.round((100 * Number(v)) / 255);
  if (attr === "media_position") {
    if (e.state !== "playing") return Number(v);
    const updated = Date.parse(String(a.media_position_updated_at));
    const t = Math.floor(Number(v) + (Number.isNaN(updated) ? 0 : (now - updated) / 1000));
    return a.media_duration !== undefined ? Math.min(t, Math.floor(Number(a.media_duration))) : t;
  }
  return typeof v === "object" ? JSON.stringify(v) : (v as string | number | boolean);
}

/** The default step for a range, like the original. */
export function defaultStep(min: number, max: number): number {
  const range = max - min;
  return range > 10 ? 1 : range > 1 ? 0.1 : 0.01;
}
export const decimals = (n: number): number => (String(n).split(".")[1] ?? "").length;
export const toNum = (v: unknown, d: number): number => { const n = typeof v === "number" ? v : parseFloat(String(v)); return Number.isFinite(n) ? n : d; };

/** What one action does once its templates are filled in. */
export type Step = { action: ActionConfig; entity?: string };

const entityList = (v: unknown): string[] => (typeof v === "string" ? [v] : Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

/** Fills in an action's templates and turns it into SDK actions. Undefined: nothing to do (or not allowed). */
export function planAction(action: Act | undefined, vars: Vars, fallbackEntity: string | undefined): Step[] {
  if (!action || typeof action.action !== "string") return [];
  let a: Act;
  try { a = renderDeep(action, vars); } catch (e) { if (e instanceof Unsupported) return []; throw e; }
  const kind = a.action === "call-service" ? "perform-action" : a.action;
  const targets = entityList(a.target?.entity_id).concat(entityList(a.data?.entity_id));
  const entities = targets.length ? targets : fallbackEntity ? [fallbackEntity] : [];
  const conf = a.confirmation !== undefined ? { confirmation: a.confirmation } : {};
  switch (kind) {
    case "toggle":
      return entities.map((id) => {
        const domain = id.split(".")[0];
        if (domain === "scene") return { action: { action: "perform-action", perform_action: "scene.turn_on", target: { entity_id: id }, ...conf } as ActionConfig };
        if (domain === "button" || domain === "input_button") return { action: { action: "perform-action", perform_action: `${domain}.press`, target: { entity_id: id }, ...conf } as ActionConfig };
        return { action: { action: "toggle", entity: id, ...conf } as ActionConfig, entity: id };
      });
    case "more-info": return entities.length ? [{ action: { action: "more-info", entity: entities[0]! } as ActionConfig, entity: entities[0]! }] : [];
    case "navigate": return typeof a.navigation_path === "string" ? [{ action: { action: "navigate", navigation_path: a.navigation_path, ...conf } as ActionConfig }] : [];
    case "perform-action": {
      const name = a.perform_action ?? a.service;
      if (typeof name !== "string") return [];
      const out: Act = { action: "perform-action", perform_action: name, ...conf };
      if (a.data !== undefined) out.data = a.data;
      if (a.target !== undefined) out.target = a.target;
      return [{ action: out as ActionConfig }];
    }
    default: return []; // url, assist, fire-dom-event, eval, repeat, none
  }
}

/** The service an option's action calls, for options listed from an entity attribute (the original fills these in). */
const AUTOFILL: Record<string, Record<string, [string, string]>> = {
  select: { options: ["select.select_option", "option"] },
  input_select: { options: ["input_select.select_option", "option"] },
  climate: { hvac_modes: ["climate.set_hvac_mode", "hvac_mode"], preset_modes: ["climate.set_preset_mode", "preset_mode"], fan_modes: ["climate.set_fan_mode", "fan_mode"] },
  media_player: { source_list: ["media_player.select_source", "source"] },
  fan: { preset_modes: ["fan.set_preset_mode", "preset_mode"] },
};
export function autofillAction(entityId: string | undefined, attribute: string | undefined): Act | undefined {
  const hit = entityId && attribute ? AUTOFILL[entityId.split(".")[0] ?? ""]?.[attribute] : undefined;
  return hit ? { action: "perform-action", perform_action: hit[0], target: { entity_id: entityId! }, data: { [hit[1]]: "{{ option }}" } } : undefined;
}

/** Items of an `options_template` result: a YAML list (strings, or simple `key: value` maps) or comma separated text. */
export function parseOptionList(text: string): (string | Record<string, string>)[] {
  const s = text.trim();
  if (s === "") return [];
  if (!s.includes("- ") && !s.startsWith("-")) return s.split(",").map((x) => x.trim()).filter((x) => x !== "");
  const items: (string | Record<string, string>)[] = [];
  let cur: Record<string, string> | undefined;
  for (const raw of s.split("\n")) {
    const line = raw.replace(/\s+$/, "");
    const m = /^\s*-\s+(.*)$/.exec(line);
    const unq = (v: string) => v.trim().replace(/^(['"])(.*)\1$/, "$2");
    if (m) {
      const body = m[1]!;
      const kv = /^([A-Za-z_][\w-]*):\s*(.*)$/.exec(body);
      if (kv) { cur = { [kv[1]!]: unq(kv[2]!) }; items.push(cur); } else { cur = undefined; items.push(unq(body)); }
    } else if (cur) {
      const kv = /^\s+([A-Za-z_][\w-]*):\s*(.*)$/.exec(line);
      if (kv) cur[kv[1]!] = unq(kv[2]!);
    }
  }
  return items;
}
