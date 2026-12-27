import type { HassEntity } from "@homatic/sdk";

export type Occ = "occupied" | "clear" | "offline";
export type Move = "moving" | "still" | undefined;

const low = (s: unknown) => String(s ?? "").toLowerCase().trim();
export const num = (v: unknown): number | undefined => {
  if (v === null || v === undefined || v === "" || typeof v === "boolean") return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
};

/** Occupancy from a binary sensor, an input_boolean, a word (`none` / `presence` / `move`) or a people count. */
export function occupancy(e: HassEntity): Occ {
  const s = low(e.state);
  if (s === "unavailable" || s === "unknown" || s === "") return "offline";
  const n = num(s);
  if (n !== undefined) return n > 0 ? "occupied" : "clear";
  if (/^(off|false|none|clear|no|no_?one|nobody|unoccupied|vacant|absent|no_?presence|not_?detected|idle)$/.test(s)) return "clear";
  return "occupied";
}

/** Moving or still from a sensor / select word or a binary sensor (on = moving, or still when its id says so). */
export function movement(e: HassEntity): Move {
  const s = low(e.state);
  if (!e.entity_id || s === "unavailable" || s === "unknown" || s === "") return undefined;
  if (e.entity_id.startsWith("binary_sensor.")) {
    const still = /still|static/.test(e.entity_id);
    if (s === "on") return still ? "still" : "moving";
    return still ? "moving" : "still";
  }
  if (/no_?movement|static|still|motionless|stationary|minor|micro|breath|presence|resting|sleep/.test(s)) return "still";
  if (/move|moving|movement|large|active|major|walk|motion|approach|away/.test(s)) return "moving";
  return undefined;
}

const TO_M: Record<string, number> = { m: 1, cm: 0.01, mm: 0.001, km: 1000, in: 0.0254, ft: 0.3048, yd: 0.9144 };

/** A length entity in metres (its unit, else `fallback`). */
export function metres(e: HassEntity, fallbackUnit = "m"): number | undefined {
  const n = num(e.state);
  if (n === undefined) return undefined;
  const u = low(e.attributes.unit_of_measurement) || fallbackUnit;
  return n * (TO_M[u] ?? 1);
}

/** The detection range in metres: the range entity (a gate number when its id or unit says gate), else the config. */
export function rangeOf(e: HassEntity, configured: unknown, gateSize: unknown): number {
  const n = num(e.state);
  if (n !== undefined && n > 0) {
    const isGate = /gate/.test(e.entity_id ?? "") || /gate/.test(low(e.attributes.unit_of_measurement));
    if (isGate) return n * (num(gateSize) ?? 0.75);
    const m = metres(e);
    if (m !== undefined && m > 0) return m;
  }
  return num(configured) ?? 6;
}

/** `x:y;x:y;…` in mm (Everything Presence Lite polygon text) as points in metres. */
export function polygon(text: string): [number, number][] {
  return text.split(";").map((p) => p.split(":").map(Number)).filter((p) => p.length === 2 && p.every(Number.isFinite)).map(([x, y]) => [x! / 1000, y! / 1000]);
}

export function since(ms: number): { d: number; h: number; m: number } {
  const mins = Math.max(0, Math.floor(ms / 60000));
  return { d: Math.floor(mins / 1440), h: Math.floor((mins % 1440) / 60), m: mins % 60 };
}
