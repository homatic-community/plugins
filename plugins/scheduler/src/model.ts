// Schedules as the Scheduler integration (scheduler-component v3) returns them, and the pure logic the card
// needs: labels, the current/next slot, value steps, boundary shifts and the edit body.
import type { HassEntity, JSONValue } from "@homatic/sdk";
import { type Strings } from "./strings.ts";

export interface Action { service: string; entity_id: string; service_data: Record<string, JSONValue> }
export interface Condition { entity_id: string; attribute?: string; value: JSONValue; match_type: string }
export interface Timeslot {
  start: string;
  stop: string | null;
  actions: Action[];
  conditions: Condition[];
  condition_type: string | null;
  track_conditions: boolean;
}
export interface Schedule {
  schedule_id: string;
  entity_id: string;
  name: string | null;
  enabled: boolean;
  weekdays: string[];
  timeslots: Timeslot[];
  repeat_type?: string;
  start_date: string | null;
  end_date: string | null;
  tags: string[];
  next_entries: number[];
  timestamps: string[];
}

export const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
export const DAY_GROUPS = ["daily", "workday", "weekend"] as const;

// --- time ------------------------------------------------------------------------------------------------

/** "07:30:00" → 450; sun offsets and garbage → null. "00:00:00" as a stop is midnight at the end (1440). */
export function minutes(t: string | null, asStop = false): number | null {
  if (!t) return asStop ? 1440 : null;
  const m = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(t);
  if (!m) return null;
  const v = Number(m[1]) * 60 + Number(m[2]);
  return asStop && v === 0 ? 1440 : v;
}

export function toTime(min: number): string {
  const m = ((min % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}:00`;
}

export function formatTime(t: string | null, uses24h: boolean, asStop = false): string {
  const v = minutes(t, asStop);
  if (v === null) return t ? t.replace(/^(sunrise|sunset)/, (s) => (s === "sunrise" ? "☀︎↑" : "☀︎↓")).replace(/:00$/, "") : "";
  if (v === 1440) return uses24h ? "24:00" : "12:00 AM";
  const h = Math.floor(v / 60), mm = String(v % 60).padStart(2, "0");
  if (uses24h) return `${String(h).padStart(2, "0")}:${mm}`;
  return `${h % 12 === 0 ? 12 : h % 12}:${mm} ${h < 12 ? "AM" : "PM"}`;
}

// --- days ------------------------------------------------------------------------------------------------

export function daysLabel(days: string[], s: Strings): string {
  if (days.includes("daily") || days.length === 0 || DAYS.every((d) => days.includes(d))) return s.daily;
  if (days.length === 1 && days[0] === "workday") return s.workday;
  if (days.length === 1 && days[0] === "weekend") return s.weekend;
  if (days.length === 5 && DAYS.slice(0, 5).every((d) => days.includes(d))) return s.workday;
  if (days.length === 2 && days.includes("sat") && days.includes("sun")) return s.weekend;
  return DAYS.filter((d) => days.includes(d)).map((d) => s.day[d]).join(", ");
}

/** Tapping a day chip: presets replace, single days toggle (never leaving the list empty). */
export function toggleDay(days: string[], d: string): string[] {
  if ((DAY_GROUPS as readonly string[]).includes(d)) return [d];
  const current = days.filter((x) => (DAYS as readonly string[]).includes(x));
  const base = current.length ? current : expand(days);
  const next = base.includes(d) ? base.filter((x) => x !== d) : [...base, d];
  if (next.length === 0) return days;
  const sorted = DAYS.filter((x) => next.includes(x));
  return sorted.length === 7 ? ["daily"] : sorted;
}

function expand(days: string[]): string[] {
  if (days.includes("workday")) return DAYS.slice(0, 5);
  if (days.includes("weekend")) return ["sat", "sun"];
  return [];
}

export function dayActive(days: string[], d: string): boolean {
  if ((DAY_GROUPS as readonly string[]).includes(d)) return days.length === 1 && days[0] === d;
  if (days.includes("daily")) return false;
  return days.includes(d) || expand(days).includes(d);
}

// --- actions ---------------------------------------------------------------------------------------------

type Kind =
  | { kind: "number"; key: string; step: number; min: number; max: number; unit: string }
  | { kind: "options"; key: string; options: string[] }
  | { kind: "onoff" }
  | { kind: "fixed" };

/** How an action's value can be changed, from the service and its entity's attributes. */
export function actionKind(a: Action, e: HassEntity): Kind {
  const at = e.attributes;
  const num = (v: JSONValue | undefined, d: number) => (typeof v === "number" && isFinite(v) ? v : d);
  const service = a.service.split(".")[1] ?? "";
  if (service === "set_value" && "value" in a.service_data) {
    return { kind: "number", key: "value", step: num(at.step, 1), min: num(at.min, -1e6), max: num(at.max, 1e6), unit: String(at.unit_of_measurement ?? "") };
  }
  if (service === "set_temperature" && "temperature" in a.service_data) {
    const unit = String(at.temperature_unit ?? at.unit_of_measurement ?? "°C");
    const step = num(at.target_temp_step ?? at.target_temperature_step, a.service.startsWith("water_heater.") ? 1 : 0.5);
    return { kind: "number", key: "temperature", step, min: num(at.min_temp, 0), max: num(at.max_temp, 100), unit };
  }
  const opt = (key: string, list: JSONValue | undefined): Kind => {
    const options = Array.isArray(list) ? list.filter((x): x is string => typeof x === "string") : [];
    return options.length > 1 ? { kind: "options", key, options } : { kind: "fixed" };
  };
  if (service === "set_preset_mode" && "preset_mode" in a.service_data) return opt("preset_mode", at.preset_modes);
  if (service === "set_hvac_mode" && "hvac_mode" in a.service_data) return opt("hvac_mode", at.hvac_modes);
  if (service === "set_operation_mode" && "operation_mode" in a.service_data) return opt("operation_mode", at.operation_list);
  if (service === "select_option" && "option" in a.service_data) return opt("option", at.options);
  if ((service === "turn_on" || service === "turn_off") && Object.keys(a.service_data).length === 0) return { kind: "onoff" };
  return { kind: "fixed" };
}

export function formatNumber(v: number, language: string): string {
  const s = String(Math.round(v * 100) / 100);
  return language === "hu" ? s.replace(".", ",") : s;
}

export function actionLabel(a: Action, e: HassEntity, s: Strings, language: string): string {
  const k = actionKind(a, e);
  const service = a.service.split(".")[1] ?? a.service;
  if (k.kind === "number") {
    const v = a.service_data[k.key];
    return typeof v === "number" ? `${formatNumber(v, language)}${k.unit ? ` ${k.unit}` : ""}` : String(v);
  }
  if (k.kind === "options") return s.option(String(a.service_data[k.key]));
  if (k.kind === "onoff" || service === "turn_on" || service === "turn_off") return service === "turn_on" ? s.on : s.off;
  const first = Object.values(a.service_data)[0];
  if (first !== undefined && (typeof first === "string" || typeof first === "number")) return s.option(String(first));
  return s.service(service);
}

/** −1 / +1 on an action: a number step (clamped), the previous/next option, or on ↔ off. */
export function stepAction(a: Action, e: HassEntity, dir: 1 | -1): Action {
  const k = actionKind(a, e);
  if (k.kind === "number") {
    const cur = Number(a.service_data[k.key]);
    const next = Math.min(k.max, Math.max(k.min, Math.round((cur + dir * k.step) / k.step) * k.step));
    return { ...a, service_data: { ...a.service_data, [k.key]: Number(next.toFixed(4)) } };
  }
  if (k.kind === "options") {
    const i = k.options.indexOf(String(a.service_data[k.key]));
    const n = k.options[(i + dir + k.options.length) % k.options.length]!;
    return { ...a, service_data: { ...a.service_data, [k.key]: n } };
  }
  if (k.kind === "onoff") {
    const [domain, service] = a.service.split(".");
    return { ...a, service: `${domain}.${service === "turn_on" ? "turn_off" : "turn_on"}` };
  }
  return a;
}

export function canStep(a: Action, e: HassEntity, dir: 1 | -1): boolean {
  const k = actionKind(a, e);
  if (k.kind === "number") {
    const cur = Number(a.service_data[k.key]);
    return dir > 0 ? cur < k.max : cur > k.min;
  }
  return k.kind !== "fixed";
}

// --- slots -----------------------------------------------------------------------------------------------

export const SHIFT = 15;

/** Moves the boundary between slot i and i+1 by `delta` minutes; null when it would squeeze a slot below 15 min. */
export function shiftBoundary(slots: Timeslot[], i: number, delta: number): Timeslot[] | null {
  const a = slots[i], b = slots[i + 1];
  if (!a || !b) return null;
  const start = minutes(a.start), stop = minutes(a.stop, true), bStop = minutes(b.stop, true), bStart = minutes(b.start);
  if (start === null || stop === null || bStart === null || bStop === null || stop !== bStart) return null;
  const next = stop + delta;
  if (next - start < SHIFT || bStop - next < SHIFT) return null;
  const out = [...slots];
  out[i] = { ...a, stop: toTime(next) };
  out[i + 1] = { ...b, start: toTime(next) };
  return out;
}

/** Index of the slot running at `now` (minutes since midnight), if any. */
export function currentSlot(slots: Timeslot[], now: number): number {
  return slots.findIndex((t) => {
    const s = minutes(t.start), e = minutes(t.stop, true);
    return s !== null && e !== null && (s <= e ? now >= s && now < e : now >= s || now < e);
  });
}

export function runsToday(days: string[], date: Date): boolean {
  const d = DAYS[(date.getDay() + 6) % 7]!;
  if (days.length === 0 || days.includes("daily")) return true;
  if (days.includes("workday") && DAYS.slice(0, 5).includes(d)) return true;
  if (days.includes("weekend") && (d === "sat" || d === "sun")) return true;
  return days.includes(d);
}

/** Next trigger: its time and slot index, from `next_entries`/`timestamps`. */
export function nextTrigger(s: Schedule): { at: Date; slot: number } | null {
  const slot = s.next_entries[0];
  if (slot === undefined) return null;
  const ts = s.timestamps[slot];
  const at = ts ? new Date(ts) : null;
  return at && !isNaN(at.getTime()) ? { at, slot } : null;
}

export function relative(at: Date, now: Date, s: Strings): string {
  const min = Math.round((at.getTime() - now.getTime()) / 60000);
  if (min < 1) return s.now;
  if (min < 60) return s.inMinutes(min);
  const h = Math.round(min / 60);
  if (h < 24) return s.inHours(h);
  return s.inDays(Math.round(h / 24));
}

// --- edit ------------------------------------------------------------------------------------------------

/** The `scheduler/edit` body: everything the card saw, in the shape the integration's schema accepts. */
export function editBody(s: Schedule): Record<string, JSONValue> {
  const body: Record<string, JSONValue> = {
    schedule_id: s.schedule_id,
    name: s.name,
    weekdays: s.weekdays.length ? s.weekdays : ["daily"],
    timeslots: s.timeslots.map((t) => {
      const o: Record<string, JSONValue> = {
        start: t.start,
        actions: t.actions.map((a) => ({ service: a.service, entity_id: a.entity_id, service_data: a.service_data })),
      };
      if (t.stop) o.stop = t.stop;
      if (t.conditions.length) {
        o.conditions = t.conditions.map((c) => {
          const co: Record<string, JSONValue> = { entity_id: c.entity_id, value: c.value, match_type: c.match_type };
          if (c.attribute) co.attribute = c.attribute;
          return co;
        });
        if (t.condition_type) o.condition_type = t.condition_type;
        o.track_conditions = t.track_conditions;
      }
      return o;
    }),
    tags: s.tags,
  };
  if (s.repeat_type) body.repeat_type = s.repeat_type;
  // the integration clears dates that aren't sent
  if (s.start_date) body.start_date = s.start_date;
  if (s.end_date) body.end_date = s.end_date;
  return body;
}

// --- list ------------------------------------------------------------------------------------------------

export interface ListConfig {
  sort_by?: string | string[];
  exclude?: string[];
  tags?: string | string[];
}

export function visible(list: Schedule[], c: ListConfig): Schedule[] {
  const exclude = new Set(Array.isArray(c.exclude) ? c.exclude : []);
  const tags = c.tags === undefined ? [] : Array.isArray(c.tags) ? c.tags : [c.tags];
  return list.filter((s) => {
    if (exclude.has(s.entity_id) || s.timeslots.some((t) => t.actions.some((a) => exclude.has(a.entity_id)))) return false;
    if (tags.length && !tags.includes("none") && !s.tags.some((t) => tags.includes(t))) return false;
    if (tags.includes("none") && tags.length === 1 && s.tags.length) return false;
    return true;
  });
}

/** `sort_by`: "relative-time", "title", "state" (on first), in order of priority. */
export function sorted(list: Schedule[], sortBy: string | string[] | undefined, title: (s: Schedule) => string, isOn: (s: Schedule) => boolean): Schedule[] {
  const keys = sortBy === undefined ? ["relative-time", "state"] : Array.isArray(sortBy) ? sortBy : [sortBy];
  const cmp: Record<string, (a: Schedule, b: Schedule) => number> = {
    state: (a, b) => Number(isOn(b)) - Number(isOn(a)),
    title: (a, b) => title(a).localeCompare(title(b)),
    "relative-time": (a, b) => (nextTrigger(a)?.at.getTime() ?? Infinity) - (nextTrigger(b)?.at.getTime() ?? Infinity),
  };
  return [...list].sort((a, b) => {
    for (const k of keys) { const r = cmp[k]?.(a, b) ?? 0; if (r !== 0 && !Number.isNaN(r)) return r; }
    return 0;
  });
}
