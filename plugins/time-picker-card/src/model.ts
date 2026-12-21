import type { ActionConfig, HassEntity, JSONValue } from "@homatic/sdk";

export type NamePart = { type: "entity" | "device" | "area" | "floor" } | { type: "text"; text: string };
export interface Config {
  entity?: string;
  name?: string | NamePart | NamePart[];
  link_values?: boolean;
  hour_mode?: number | string;
  hour_step?: number | string;
  minute_step?: number | string;
  second_step?: number | string;
  delay?: number | string;
  layout?: { hour_mode?: string; align_controls?: string; name?: string; embedded?: boolean; thin?: boolean };
  hide?: { name?: boolean; icon?: boolean; seconds?: boolean };
  tap_action?: ActionConfig; double_tap_action?: ActionConfig; hold_action?: ActionConfig;
}
export interface Time { h: number; m: number; s: number }

export const pad = (n: number) => String(n).padStart(2, "0");
export const fmt = (t: Time) => `${pad(t.h)}:${pad(t.m)}:${pad(t.s)}`;

/** `HH:MM:SS` of a state (time entities, or input_datetime with or without a date). */
export function parseTime(state: string): Time | undefined {
  const m = /(?:^|[ T])(\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(state);
  if (!m) return undefined;
  const t = { h: Number(m[1]), m: Number(m[2]), s: Number(m[3] ?? 0) };
  return t.h < 24 && t.m < 60 && t.s < 60 ? t : undefined;
}

export const step = (v: unknown, d: number) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.floor(n) : d; };
export const mod = (n: number, m: number) => ((n % m) + m) % m;

export type Unit = "h" | "m" | "s";

/** One arrow press. 12 h mode keeps AM / PM; `link` carries minute overflow into the hour. */
export function bump(t: Time, unit: Unit, dir: 1 | -1, steps: { h: number; m: number; s: number }, mode12: boolean, link: boolean): Time {
  const n = { ...t };
  if (unit === "h") {
    if (mode12) { const pm = t.h >= 12; n.h = mod((t.h % 12) + dir * steps.h, 12) + (pm ? 12 : 0); }
    else n.h = mod(t.h + dir * steps.h, 24);
  } else if (unit === "m") {
    const raw = t.m + dir * steps.m;
    n.m = mod(raw, 60);
    if (link && (raw >= 60 || raw < 0)) return bump(n, "h", raw >= 60 ? 1 : -1, { ...steps, h: 1 }, mode12, false);
  } else n.s = mod(t.s + dir * steps.s, 60);
  return n;
}

export const hourLabel = (h: number, mode12: boolean) => (mode12 ? pad(h % 12 === 0 ? 12 : h % 12) : pad(h));

export const serviceFor = (e: HassEntity): { domain: string; service: string; data: (t: Time) => Record<string, JSONValue> } =>
  e.entity_id.startsWith("time.")
    ? { domain: "time", service: "set_value", data: (t) => ({ time: fmt(t) }) }
    : { domain: "input_datetime", service: "set_datetime", data: (t) => ({ time: fmt(t) }) };
