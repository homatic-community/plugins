import type { HassEntity } from "@homatic/sdk";

export type Cfg = Record<string, unknown>;
export const DEFAULT_PREFIX = "sensor.trading212_";
export const ACCOUNT = ["total_value", "invested", "unrealized_pnl", "result_percent", "daily_gain_loss", "daily_gain_loss_percent", "cash_available", "total_dividends", "top_daily_mover", "bottom_daily_mover"] as const;
const POS_ONLY = ["quantity", "avg_price", "current_price", "daily_gain_loss", "daily_gain_loss_percent"];
const PIE_ONLY = ["invested", "cash", "progress", "goal", "dividends_gained", "dividends_in_cash", "dividends_reinvested"];
const SHARED = ["value", "pnl", "pnl_percent"];
const NAME_SUFFIX = /\s+(Daily Gain\/Loss %|Daily Gain\/Loss|Dividends Reinvested|Dividends Gained|Dividends Cash|Current Price|Avg Price|P&L %|Progress|Invested|Quantity|Value|Cash|Goal|P&L)$/;

export interface Item { id: string; name: string; ticker?: string; fields: Record<string, string> }

export const num = (v: unknown): number | undefined => {
  if (v === null || v === undefined || v === "" || typeof v === "boolean") return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
};

const slugName = (s: string) => s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

/**
 * Positions and pies from the sensors starting with `prefix` (`<prefix><slug>_<suffix>`): a slug with a
 * position-only sensor is a position, one with a pie-only sensor a pie. Account sensors are left out.
 */
export function discover(prefix: string, sensors: HassEntity[]): { positions: Item[]; pies: Item[] } {
  const account = new Set(ACCOUNT.map((a) => `${prefix}${a}`));
  const suffixes = [...new Set([...POS_ONLY, ...PIE_ONLY, ...SHARED])].sort((a, b) => b.length - a.length);
  const bySlug = new Map<string, Record<string, string>>();
  const names = new Map<string, string>();
  for (const e of sensors) {
    if (!e.entity_id.startsWith(prefix) || account.has(e.entity_id)) continue;
    const rest = e.entity_id.slice(prefix.length);
    const suf = suffixes.find((x) => rest.endsWith(`_${x}`) && rest.length > x.length + 1);
    if (!suf) continue;
    const slug = rest.slice(0, -suf.length - 1);
    const f = bySlug.get(slug) ?? {};
    f[suf] = e.entity_id;
    bySlug.set(slug, f);
    if (suf === "value" && typeof e.attributes.friendly_name === "string") names.set(slug, e.attributes.friendly_name.replace(NAME_SUFFIX, "").trim());
  }
  const positions: Item[] = [];
  const pies: Item[] = [];
  for (const [slug, fields] of bySlug) {
    const keys = Object.keys(fields);
    if (keys.some((k) => POS_ONLY.includes(k))) positions.push({ id: slug, name: names.get(slug) ?? slugName(slug), ticker: slug.toUpperCase(), fields });
    else if (keys.some((k) => PIE_ONLY.includes(k))) pies.push({ id: slug, name: names.get(slug) ?? slugName(slug), fields });
  }
  return { positions, pies };
}

/** Configured `positions` / `pies` lists: `{ name, value, pnl, … }` with entity ids. */
export function configured(list: unknown): Item[] {
  return (Array.isArray(list) ? list : []).filter((x) => x && typeof x === "object").map((x, i) => {
    const o = x as Cfg;
    const fields: Record<string, string> = {};
    for (const [k, v] of Object.entries(o)) if (k !== "name" && typeof v === "string" && v.includes(".")) fields[k === "history_entity" ? "history" : k] = v;
    return { id: String(o.value ?? o.name ?? i), name: String(o.name ?? o.value ?? i), fields };
  });
}

export function money(e: HassEntity | undefined, language: string, signed = false): string {
  const n = num(e?.state);
  if (n === undefined) return "—";
  const u = String(e!.attributes.unit_of_measurement ?? "");
  const loc = language.toLowerCase().startsWith("hu") ? "hu-HU" : "en-GB";
  const sym: Record<string, string> = { GBP: "£", USD: "$", EUR: "€" };
  const v = Math.abs(n).toLocaleString(loc, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const sign = signed ? (n > 0 ? "+" : n < 0 ? "−" : "") : n < 0 ? "−" : "";
  return sym[u] ? `${sign}${sym[u]}${v}` : `${sign}${v}${u ? ` ${u}` : ""}`;
}
export function pct(e: HassEntity | undefined, signed = true): string {
  const n = num(e?.state);
  if (n === undefined) return "—";
  return `${signed && n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toFixed(2)}%`;
}
export const tone = (e: HassEntity | undefined) => { const n = num(e?.state); return n === undefined || n === 0 ? undefined : n > 0 ? "success" : "error"; };
