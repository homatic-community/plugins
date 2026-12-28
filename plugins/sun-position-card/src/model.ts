// Pure helpers of the sun position card: the day phase, the arc position, moon phases and times.
import type { JSONValue } from "@homatic/sdk";

export type Obj = Record<string, JSONValue>;
export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
export const str = (v: unknown) => (typeof v === "string" && v.trim() !== "" ? v.trim() : undefined);
export const numOf = (v: unknown): number | undefined => {
  if (typeof v === "number") return Number.isFinite(v) ? v : undefined;
  if (typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v))) return Number(v);
  return undefined;
};
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export type Phase = "below_horizon" | "dawn" | "dusk" | "morning" | "noon" | "afternoon" | "evening";
export interface Thresholds { morning: number; noon: number; afternoon: number; dusk: number }
export const thresholdsOf = (c: Obj): Thresholds => ({ morning: numOf(c.morning_azimuth) ?? 150, noon: numOf(c.noon_azimuth) ?? 200, afternoon: numOf(c.afternoon_azimuth) ?? 255, dusk: numOf(c.dusk_elevation) ?? 10 });

/**
 * The part of the day from the sun's azimuth and elevation: below the horizon at night, dawn and dusk while it is low
 * (dawn before the sun passes the eastern half, dusk after), then morning, noon, afternoon and evening by azimuth.
 * In the southern hemisphere the sun is in the north at noon, so the azimuth is mirrored (`az` -> 360 - `az`).
 */
export function phaseOf(elevation: number, azimuth: number, t: Thresholds, south: boolean): Phase {
  if (elevation < 0) return "below_horizon";
  const az = south ? (540 - azimuth) % 360 : azimuth;
  if (elevation < t.dusk) return az < 180 ? "dawn" : "dusk";
  if (az < t.morning) return "morning";
  if (az < t.noon) return "noon";
  if (az < t.afternoon) return "afternoon";
  return "evening";
}

export const PHASE_ICON: Record<Phase, string> = {
  below_horizon: "mdi:weather-night", dawn: "mdi:weather-sunset-up", dusk: "mdi:weather-sunset-down", morning: "mdi:weather-sunny", noon: "mdi:white-balance-sunny", afternoon: "mdi:weather-sunny", evening: "mdi:weather-sunset-down",
};

export interface ArcPoint { x: number; y: number }
/** The sun on a 180° arc in a `w`×`h` box: left = east, right = west (mirrored in the south); height from the elevation (60° tops the arc). */
export function sunOnArc(azimuth: number, elevation: number, w: number, h: number, south: boolean): ArcPoint {
  const frac = clamp((south ? (540 - azimuth) % 360 : azimuth) - 60, 0, 240) / 240;
  const top = clamp(elevation, 0, 60) / 60;
  return { x: frac * w, y: h - top * h };
}
/** The arc path: a half ellipse from the left foot to the right foot. */
export const arcPathOf = (w: number, h: number) => `M0 ${h}A${w / 2} ${h} 0 0 1 ${w} ${h}`;

export const MOON_ICON: Record<string, string> = {
  new_moon: "mdi:moon-new", waxing_crescent: "mdi:moon-waxing-crescent", first_quarter: "mdi:moon-first-quarter", waxing_gibbous: "mdi:moon-waxing-gibbous",
  full_moon: "mdi:moon-full", waning_gibbous: "mdi:moon-waning-gibbous", last_quarter: "mdi:moon-last-quarter", waning_crescent: "mdi:moon-waning-crescent",
};

export const TIME_KEYS = ["next_rising", "next_setting", "next_dawn", "next_dusk", "next_noon", "next_midnight"] as const;
export const TIME_ICON: Record<string, string> = {
  next_rising: "mdi:weather-sunset-up", next_setting: "mdi:weather-sunset-down", next_dawn: "mdi:weather-sunset-up", next_dusk: "mdi:weather-sunset-down", next_noon: "mdi:white-balance-sunny", next_midnight: "mdi:weather-night",
  daylight_duration: "mdi:timer-sand", moon_phase: "mdi:moon-waxing-crescent", weather: "mdi:weather-partly-cloudy",
};

/** Daylight length in minutes from the next sunrise and sunset (the sunrise is tomorrow's while the sun is up). */
export function daylightMinutes(rising: number | undefined, setting: number | undefined): number | undefined {
  if (rising === undefined || setting === undefined) return undefined;
  const r = rising > setting ? rising - 86_400_000 : rising;
  return Math.round((setting - r) / 60_000);
}
export const fmtDuration = (min: number) => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, "0")}`;
