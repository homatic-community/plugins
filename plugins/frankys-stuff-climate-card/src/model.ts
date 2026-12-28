// Pure helpers of the climate card: modes, mode actions, angles.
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

export type Mode = "off" | "auto" | "manual";
export const MODE_ALIASES: Record<Mode, string[]> = { off: ["AUS", "OFF"], auto: ["AUTO"], manual: ["MANUELL", "MANUAL"] };

/** The option of a mode helper (`input_select`/`select`) for a mode, matched case-insensitively. */
export const optionFor = (options: unknown, mode: Mode): string | undefined =>
  Array.isArray(options) ? options.map(String).find((o) => MODE_ALIASES[mode].includes(o.trim().toUpperCase())) : undefined;
/** The mode a helper's current option stands for. */
export const modeOfOption = (option: string | undefined): Mode | undefined => (["off", "auto", "manual"] as Mode[]).find((m) => MODE_ALIASES[m].includes((option ?? "").trim().toUpperCase()));

/** hvac mode used for AUTO: `heat`, or `auto` when asked for it; the other one when only that is supported. */
export function autoHvacMode(modes: unknown, preferAuto: boolean): string | undefined {
  const preferred = preferAuto ? "auto" : "heat", other = preferAuto ? "heat" : "auto";
  if (!Array.isArray(modes) || modes.length === 0) return preferred;
  const list = modes.map(String);
  return list.includes(preferred) ? preferred : list.includes(other) ? other : undefined;
}

export interface ModeAction { domain: string; service: string; data: Obj; target?: Obj }
/**
 * A configured mode action: a script entity id (`script.x`, called as the service `script.x`), or an object with
 * `action`/`service`/`perform_action` as `domain.service`, optional `data` and `target`. Anything else is invalid.
 */
export function modeActionOf(raw: unknown): ModeAction | "invalid" | undefined {
  if (raw === undefined || raw === null || raw === "") return undefined;
  const split = (s: string): ModeAction | "invalid" => {
    const [domain, service, ...rest] = s.split(".");
    return domain && service && rest.length === 0 && /^[a-z_]+$/.test(domain) && /^[a-z0-9_]+$/.test(service) ? { domain, service, data: {} } : "invalid";
  };
  if (typeof raw === "string") return raw.startsWith("script.") ? split(raw) : "invalid";
  if (!isObj(raw)) return "invalid";
  const name = str(raw.perform_action) ?? str(raw.service) ?? (raw.action !== "perform-action" && raw.action !== "call-service" ? str(raw.action) : undefined);
  if (!name) return "invalid";
  const base = split(name);
  if (base === "invalid") return base;
  return { ...base, data: isObj(raw.data) ? raw.data : {}, ...(isObj(raw.target) ? { target: raw.target } : {}) };
}

export const SWEEP_START = -135;
export const SWEEP = 270;
export const angleOf = (v: number, min: number, max: number) => SWEEP_START + SWEEP * clamp((v - min) / (max - min || 1), 0, 1);
/** A drag point (0–1 in the dial's frame) to a value in min..max, snapped to `step`. */
export function valueAt(x: number, y: number, min: number, max: number, step: number): number {
  const deg = (Math.atan2(x - 0.5, -(y - 0.5)) * 180) / Math.PI;
  let f = (deg - SWEEP_START) / SWEEP;
  if (deg > 135) f = deg < 157.5 ? 1 : 0;
  else if (deg < -135) f = deg > -157.5 ? 0 : 1;
  const raw = min + clamp(f, 0, 1) * (max - min);
  return Math.round(clamp(Math.round((raw - min) / step) * step + min, min, max) * 100) / 100;
}
