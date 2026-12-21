// Status card logic: which entities belong to a chip, which are active, names and icons. Pure functions.
import type { ColorValue, HassEntity } from "@homatic/sdk";

export type Obj = Record<string, unknown>;
export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
export const str = (v: unknown): string | undefined => (typeof v === "string" && v !== "" ? v : undefined);
export const bool = (v: unknown, d: boolean): boolean => (typeof v === "boolean" ? v : v === "true" ? true : v === "false" ? false : d);
export const list = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : typeof v === "string" && v ? [v] : []);
const NAMED: Record<string, ColorValue> = { red: "#f44336", green: "#4caf50", blue: "#2196f3", orange: "#ff9800", yellow: "#ffeb3b", purple: "#9c27b0", pink: "#e91e63", teal: "#009688", cyan: "#00bcd4", grey: "#9e9e9e", gray: "#9e9e9e", amber: "#ffc107", white: "#ffffff", black: "#000000" };
export const colour = (v: unknown): ColorValue | undefined => {
  if (typeof v !== "string") return undefined;
  const t = v.trim().toLowerCase();
  const rgb = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/.exec(t);
  if (rgb) return `#${[1, 2, 3].map((i) => Math.min(255, Number(rgb[i])).toString(16).padStart(2, "0")).join("")}` as ColorValue;
  const v3 = /^#([0-9a-f]{3})$/.exec(t);
  if (v3) return `#${v3[1][0]}${v3[1][0]}${v3[1][1]}${v3[1][1]}${v3[1][2]}${v3[1][2]}` as ColorValue;
  if (/^#([0-9a-f]{6}|[0-9a-f]{8})$/.test(t)) return t as ColorValue;
  const m = /^(?:var\(--)?(?:rgb-)?([a-z-]+?)(?:-color)?\)?$/.exec(t)?.[1];
  if (m && NAMED[m]) return NAMED[m];
  return NAMED[t];
};

export const STATES_OFF = ["closed", "locked", "off", "docked", "idle", "standby", "paused", "auto", "not_home", "disarmed", "unavailable", "unknown"];
export const active = (e: HassEntity, invert = false): boolean => {
  const d = e.entity_id.split(".")[0];
  let on = !STATES_OFF.includes(e.state);
  if (d === "climate" && e.attributes.hvac_action !== undefined) on = !["idle", "off"].includes(String(e.attributes.hvac_action));
  if (d === "humidifier" && e.attributes.action !== undefined) on = !["idle", "off"].includes(String(e.attributes.action));
  return invert ? !on : on;
};

export interface Item { kind: "domain" | "deviceClass" | "group" | "extra"; key: string; domain: string; deviceClass?: string; order: number; id?: string; ruleset?: Obj }
/** `content` entries: `light`, `binary_sensor - motion`, a ruleset group id, or an extra entity id. */
export const itemsOf = (cfg: Obj): Item[] => {
  const content = list(cfg.content);
  const rulesets = (Array.isArray(cfg.rulesets) ? cfg.rulesets : []).filter(isObj);
  const extra = new Set(list(cfg.extra_entities));
  const out: Item[] = [];
  content.forEach((c, order) => {
    const rs = rulesets.find((r) => r.group_id === c);
    if (rs) { out.push({ kind: "group", key: c, domain: "", order, id: c, ruleset: rs }); return; }
    if (extra.has(c) || /^[a-z_]+\.[^ ]+$/.test(c)) { out.push({ kind: "extra", key: c, domain: c.split(".")[0], order, id: c }); return; }
    const m = /^(.+?) - (.+)$/.exec(c);
    if (m) out.push({ kind: "deviceClass", key: c, domain: m[1].trim().replace(/ /g, "_").toLowerCase(), deviceClass: m[2].trim().toLowerCase(), order });
    else out.push({ kind: "domain", key: c, domain: c.trim().replace(/ /g, "_").toLowerCase(), order });
  });
  return out;
};

export const customOf = (cfg: Obj, key: string): Obj => {
  const c = (Array.isArray(cfg.customization) ? cfg.customization : []).filter(isObj).find((x) => x.type === key);
  return c ?? {};
};

const wild = (p: string): RegExp => new RegExp(`^${p.split("*").map((s) => s.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*")}$`, "i");
const vals = (v: unknown): string[] => (Array.isArray(v) ? v.map(String) : v === undefined || v === null ? [] : [String(v)]);
/** A ruleset's simple filters (domain, entity_id, state, name, area, floor); fields not readable here make the ruleset match nothing. */
export const rulesetMatch = (rs: Obj, e: HassEntity, areas: string[]): boolean => {
  const any = (v: unknown, test: (s: string) => boolean) => { const a = vals(v); return a.length === 0 || a.some(test); };
  if (!any(rs.domain, (s) => s === e.entity_id.split(".")[0])) return false;
  if (!any(rs.entity_id, (s) => wild(s).test(e.entity_id))) return false;
  if (!any(rs.state, (s) => wild(s).test(e.state))) return false;
  if (!any(rs.name, (s) => wild(s).test(String(e.attributes.friendly_name ?? "")))) return false;
  if (!any(rs.area, (s) => areas.includes(s))) return false;
  const attrs = isObj(rs.attributes) ? rs.attributes : {};
  for (const [k, v] of Object.entries(attrs)) if (!vals(v).some((s) => wild(s).test(String(e.attributes[k] ?? "")))) return false;
  return true;
};
