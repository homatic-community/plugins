import type { DeviceInfo, HassEntity } from "@homatic/sdk";

export type Obj = Record<string, unknown>;
export type States = Record<string, HassEntity>;

export const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);
export const str = (v: unknown): string | undefined => (typeof v === "string" && v.trim() ? v.trim() : undefined);
export const GONE = ["unavailable", "unknown", ""];
export const isGone = (e: HassEntity | undefined) => !e || GONE.includes(e.state);
/** Buttons are `unknown` until first pressed; only `unavailable` (or missing) means they can't be used now. */
export const buttonOff = (e: HassEntity | undefined) => !e || e.state === "unavailable";

/**
 * The device's entities by registry `translation_key` (the way the original cards find them). Trays share the
 * key `tray` and are told apart by their `slot` attribute: `tray_1` … `tray_9`. Keys that exist in several
 * domains (`camera`) are also stored as `<domain>|<key>`.
 */
export function entityMap(device: DeviceInfo | undefined, states: States): Record<string, string> {
  const out: Record<string, string> = {};
  for (const e of device?.entities ?? []) {
    const key = e.translation_key;
    if (!key) continue;
    if (key === "tray") {
      const slot = states[e.entity_id]?.attributes.slot;
      if (slot !== undefined && slot !== null) out[`tray_${slot}`] = e.entity_id;
      continue;
    }
    out[`${e.entity_id.split(".")[0]}|${key}`] = e.entity_id;
    if (!(key in out)) out[key] = e.entity_id;
  }
  return out;
}

/** The first key of `keys` that maps to an entity, with config overrides (`custom_*`) winning. */
export function pick(map: Record<string, string>, ...keys: string[]): string | undefined {
  for (const k of keys) if (map[k]) return map[k];
  return undefined;
}

export const num = (e: HassEntity | undefined): number | undefined => {
  if (isGone(e)) return undefined;
  const n = Number(e!.state);
  return Number.isFinite(n) ? n : undefined;
};

/** A duration sensor's value in minutes, by its unit (the integration reports minutes, HA may convert to hours). */
export function minutesOf(e: HassEntity | undefined): number | undefined {
  const n = num(e);
  if (n === undefined) return undefined;
  switch (String(e!.attributes.unit_of_measurement ?? "min")) {
    case "s": return n / 60;
    case "h": return n * 60;
    case "d": return n * 1440;
    default: return n;
  }
}

/** `1 h 05 min`, `12 min`, `2 d 3 h`. */
export function formatMinutes(min: number | undefined, units: { d: string; h: string; m: string }, compact = false): string {
  if (min === undefined || min < 0) return "–";
  const total = Math.round(min);
  const d = Math.floor(total / 1440), h = Math.floor((total % 1440) / 60), m = total % 60;
  const sp = compact ? "" : " ";
  if (d > 0) return `${d}${sp}${units.d} ${h}${sp}${units.h}`;
  if (h > 0) return `${h}${sp}${units.h} ${String(m).padStart(2, "0")}${sp}${units.m}`;
  return `${m}${sp}${units.m}`;
}

/** The print's end as a clock time, with the weekday when it isn't today (only while running, like the original). */
export function formatEnd(iso: string | undefined, now: number, locale: string, uses24h: boolean): string | undefined {
  if (!iso) return undefined;
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return undefined;
  const time = new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit", hour12: !uses24h }).format(t);
  const sameDay = new Date(t).toDateString() === new Date(now).toDateString();
  if (sameDay) return time;
  const days = (t - now) / 86_400_000;
  const day = new Intl.DateTimeFormat(locale, days >= 6 ? { month: "short", day: "numeric" } : { weekday: "short" }).format(t);
  return `${day} ${time}`;
}

/** `#RRGGBBAA` / `#RRGGBB` / `RRGGBB` → `#rrggbb` (the alpha of AMS colours is dropped; 00 alpha = no colour). */
export function hexColor(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  const m = /^#?([0-9a-fA-F]{6})([0-9a-fA-F]{2})?$/.exec(v.trim());
  if (!m) return undefined;
  return `#${m[1]!.toLowerCase()}`;
}

export function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}

/** Black or white text on a filament colour. */
export function contrastOn(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.6 ? "#1b1b1b" : "#ffffff";
}

/** `paused_filament_runout` → `Paused filament runout` (used when there is no translation). */
export const humanize = (s: string) => {
  const t = s.replace(/_/g, " ").trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
};

export interface Tray {
  id: string;
  slot: number;
  name: string;
  type: string;
  color: string | undefined;
  /** 0–100, or undefined when the printer doesn't know (third-party spool, remain off in the slicer). */
  remain: number | undefined;
  active: boolean;
  empty: boolean;
}

export function trayOf(id: string, slot: number, e: HassEntity | undefined, remainOverride?: HassEntity): Tray {
  const a = e?.attributes ?? {};
  const empty = !e || a.empty === true || (str(a.type) ?? "") === "" || e.state === "Empty";
  const remainRaw = remainOverride ? num(remainOverride) : a.remain_enabled === false ? undefined : Number(a.remain);
  const remain = remainRaw !== undefined && Number.isFinite(remainRaw) && remainRaw >= 0 ? Math.min(100, remainRaw) : undefined;
  return {
    id, slot,
    name: str(a.name) ?? (isGone(e) ? "" : e!.state),
    type: str(a.type) ?? "",
    color: empty ? undefined : hexColor(a.color),
    remain: empty ? undefined : remain,
    active: a.active === true || a.in_extruder === true,
    empty,
  };
}

/** Tray counts per AMS model (the AMS 3H and AMS 3P hold more than four spools). */
export const TRAY_COUNTS: Record<string, number> = { "AMS 3H": 9, "AMS 3P": 7, "AMS HT": 1, "External Spool": 1 };

/** `printable_objects.objects` ({id: name}) and `skipped_objects.objects` (ids) → a sorted list. */
export function objectsOf(printable: unknown, skipped: unknown): { id: number; name: string; skipped: boolean }[] {
  if (!isObj(printable)) return [];
  const done = new Set((Array.isArray(skipped) ? skipped : []).map(Number));
  return Object.entries(printable)
    .map(([k, v]) => ({ id: Number(k), name: typeof v === "string" && v ? v : `#${k}`, skipped: done.has(Number(k)) }))
    .filter((o) => Number.isInteger(o.id))
    .sort((a, b) => a.id - b.id);
}
