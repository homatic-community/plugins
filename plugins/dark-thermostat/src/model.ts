import type { JSONValue } from "@homatic/sdk";

export type Skin = "auto" | "dark" | "light" | "transparent" | "glassy";
export type Action = "heating" | "cooling" | "drying" | "idle" | "off" | "fan" | string;

export const isObj = (v: unknown): v is Record<string, JSONValue> => typeof v === "object" && v !== null && !Array.isArray(v);
export const str = (v: unknown): string | undefined => (typeof v === "string" && v !== "" ? v : undefined);
export const num = (v: unknown): number => (typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN);
export const finite = (...v: number[]) => v.every(Number.isFinite);

/** `#rgb`, `#rrggbb` or `#rrggbbaa`, else undefined (colour names and CSS functions are not drawn). */
export function hex(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  const m = /^#([0-9a-f]{3})$/i.exec(v.trim());
  if (m) return `#${m[1]!.split("").map((c) => c + c).join("")}`;
  return /^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(v.trim()) ? v.trim() : undefined;
}

export const SKINS: Skin[] = ["auto", "dark", "light", "transparent", "glassy"];

export interface Palette {
  /** Disc fill, or "none". */
  disc: string;
  text: string;
  /** Secondary text. */
  sub: string;
  tickOff: string;
  tickOn: string;
  pointer: string;
}

const STATE = { heating: "#ff8100", cooling: "#2b9af9", drying: "#ffc107" } as Record<string, string>;

export interface Colors { heating?: string; cooling?: string; idle?: string; off?: string; text?: string }

/** Colours of the dial for a skin, state and Home Assistant colour scheme. */
export function palette(skin: Skin, action: Action, mode: string, scheme: "light" | "dark", colors: Colors): Palette {
  const stateColor = (action === "heating" ? colors.heating : action === "cooling" ? colors.cooling : undefined) ?? STATE[action];
  const isOff = mode === "off";
  const dark = skin === "dark" || (skin !== "light" && scheme === "dark");
  const idle = (isOff ? colors.off : colors.idle) ?? (dark ? (isOff ? "#3a3a3c" : "#2c2c2e") : (isOff ? "#d8d8de" : "#ececf0"));
  const base = dark ? "#ffffff" : "#1c1c1e";
  if (skin === "transparent" || skin === "glassy") {
    const accent = skin === "glassy" ? "#00e5ff" : stateColor ?? "#8e8e93";
    return { disc: "none", text: colors.text ?? "primary", sub: "secondary", tickOff: "secondary", tickOn: accent, pointer: "primary" };
  }
  // A state coloured disc on dark surfaces, a neutral disc with a coloured number on light ones.
  const filled = stateColor !== undefined && (skin === "dark" || (skin === "auto" && scheme === "dark"));
  if (filled) return { disc: stateColor!, text: colors.text ?? "#ffffff", sub: "#ffffffcc", tickOff: "#ffffff55", tickOn: "#ffffff", pointer: "#ffffff" };
  const text = colors.text ?? (skin === "auto" && stateColor ? stateColor : base);
  return { disc: idle, text, sub: dark ? "#ffffffaa" : "#1c1c1e99", tickOff: dark ? "#ffffff44" : "#00000033", tickOn: stateColor ?? (dark ? "#ffffff" : "#1c1c1e"), pointer: base };
}

/** The hvac action: what the entity reports, else what the mode and temperatures imply. */
export function actionOf(attrs: Record<string, JSONValue>, mode: string, current: number, target: number): Action {
  if (typeof attrs.hvac_action === "string") return attrs.hvac_action;
  if (mode === "off") return "off";
  if (mode === "dry") return "drying";
  if (mode === "heat" && finite(current, target)) return current < target ? "heating" : "idle";
  if (mode === "cool" && finite(current, target)) return current > target ? "cooling" : "idle";
  return "idle";
}

export const PRESET_ICON: Record<string, string> = {
  eco: "mdi:leaf", away: "mdi:leaf", home: "mdi:home", sleep: "mdi:weather-night", boost: "mdi:fire", comfort: "mdi:white-balance-sunny", activity: "mdi:account",
};
export const PRESET_DEFAULT: Record<string, string> = { eco: "eco", away: "away", home: "home", sleep: "sleep", boost: "boost", comfort: "comfort", activity: "activity" };

export const snap = (v: number, step: number) => Math.round(v / step) * step;
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const round3 = (v: number) => Math.round(v * 1000) / 1000;

export function formatTemp(v: number, step: number): string {
  if (!Number.isFinite(v)) return "";
  return step >= 1 ? String(Math.round(v)) : (Math.round(v * 10) / 10).toFixed(1);
}

/** Value (min..max) of a tap at (x, y) over the dial's square, or undefined when it is in the gap or off the ring. */
export function valueAt(x: number, y: number, o: { min: number; max: number; tickDeg: number }): { value: number; ring: boolean } {
  const dx = x - 0.5, dy = y - 0.5;
  const dist = Math.hypot(dx, dy) * 2; // 1 = the dial's edge
  const angle = (Math.atan2(dx, -dy) * 180) / Math.PI; // 0 at the top, clockwise
  const half = o.tickDeg / 2;
  const f = (angle + half) / o.tickDeg;
  const inGap = f < -0.04 || f > 1.04;
  return { value: o.min + clamp(f, 0, 1) * (o.max - o.min), ring: dist >= 0.6 && !inGap };
}
