import type { ActionConfig, JSONValue } from "@homatic/sdk";
import type { Strings } from "./strings.ts";

type Obj = Record<string, JSONValue>;
export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
export const str = (v: unknown): string | undefined => (typeof v === "string" && v !== "" ? v : undefined);

export const humanize = (s: string) => { const t = s.replace(/_/g, " "); return t.charAt(0).toUpperCase() + t.slice(1); };

/** `tap_action: none` is `{action: none}`. Actions the app can't do (`fire-dom-event`, `url`) become `none`. */
export function asAction(a: unknown, fallback: ActionConfig): ActionConfig {
  const o = typeof a === "string" ? { action: a } : isObj(a) ? a : undefined;
  if (!o || typeof o.action !== "string") return fallback;
  if (o.action === "fire-dom-event" || o.action === "url") return { action: "none" };
  return o as ActionConfig;
}

export interface Source { entity?: string; attribute?: string }
export const sourceOf = (v: unknown): Source => (isObj(v) ? { entity: str(v.entity), attribute: str(v.attribute) } : {});

/** `fixed` keeps trailing zeros, `round` doesn't; `fixed` wins. Non-numbers are shown as they are. */
export function formatValue(raw: unknown, opts: { round?: unknown; fixed?: unknown }, defaultRound?: number): string {
  if (raw === undefined || raw === null) return "";
  const n = typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() !== "" ? Number(raw) : NaN;
  if (!Number.isFinite(n)) return typeof raw === "string" ? raw : String(raw);
  const dec = (v: unknown) => (typeof v === "number" && v >= 0 && v <= 10 ? Math.floor(v) : undefined);
  const fixed = dec(opts.fixed);
  if (fixed !== undefined) return n.toFixed(fixed);
  const round = dec(opts.round) ?? defaultRound;
  if (round === undefined) return String(n);
  const f = 10 ** round;
  return String(Math.round(n * f) / f);
}

export interface Item { value: string; label: string; icon?: string; order: number; hide: boolean }

/** A dropdown's items from `source` (name string, or `{name, icon, order, hide}`), else the fallback values. */
export function itemsOf(source: unknown, values: string[], label: (v: string) => string): Item[] {
  const src = isObj(source) ? source : {};
  const out: Item[] = [];
  values.forEach((v, i) => {
    const c = src[v];
    const o = isObj(c) ? c : undefined;
    out.push({ value: v, label: typeof c === "string" ? c : str(o?.name) ?? label(v), icon: str(o?.icon), order: typeof o?.order === "number" ? o.order : i, hide: o?.hide === true });
  });
  return out.filter((x) => !x.hide).sort((a, b) => a.order - b.order);
}

export function ago(ms: number, s: Strings): string {
  const m = Math.floor(ms / 60_000);
  if (m < 1) return s.justNow;
  if (m < 60) return s.ago(m, "m");
  if (m < 60 * 24) return s.ago(Math.floor(m / 60), "h");
  return s.ago(Math.floor(m / 1440), "d");
}

/** Standard climate services behind a dropdown `state.attribute` when the original would need a JS function. */
export const ATTRIBUTE_SERVICE: Record<string, string> = {
  fan_mode: "set_fan_mode", swing_mode: "set_swing_mode", swing_horizontal_mode: "set_swing_horizontal_mode", preset_mode: "set_preset_mode",
};
export const TOGGLE_DOMAINS = ["switch", "input_boolean", "light", "fan"];

export const MODE_ICON: Record<string, string> = {
  off: "mdi:power", heat: "mdi:fire", cool: "mdi:snowflake", heat_cool: "mdi:sun-snowflake-variant", auto: "mdi:thermostat-auto", dry: "mdi:water-percent", fan_only: "mdi:fan",
};
export const ACTION_ICON: Record<string, string> = {
  heating: "mdi:fire", cooling: "mdi:snowflake", idle: "mdi:clock-outline", off: "mdi:power", drying: "mdi:water-percent", fan: "mdi:fan", preheating: "mdi:fire", defrosting: "mdi:snowflake-melt",
};
