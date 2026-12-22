// Pure helpers: config shapes, template budget, colours, thresholds and text.
import type { HassEntity, JSONValue } from "@homatic/sdk";

export type Obj = Record<string, JSONValue>;
export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
export const arr = (v: unknown): Obj[] => (Array.isArray(v) ? v.filter(isObj) : []);
export const str = (v: unknown): string | undefined => (typeof v === "string" && v !== "" ? v : undefined);

export const SECTIONS = ["indicators", "range_info", "images", "mini_map", "buttons"] as const;
export const MAX_TEMPLATES = 8;

const BTN_TEMPLATES = ["primary_template", "state_template", "icon_template", "color_template", "notify", "notify_color", "notify_icon", "notify_text"];
const IND_TEMPLATES = ["visibility", "color_template", "icon_template", "state_template"];
const RANGE_TEMPLATES = ["color_template", "charging_template", "charging_icon_template", "charging_icon_color_template", "charge_target_visibility", "visibility_template"];

const isTpl = (v: unknown): v is string => typeof v === "string" && (v.includes("{{") || v.includes("{%"));

/** Config paths holding a template, in the order the card draws them; only the first MAX_TEMPLATES are rendered. */
export function templatePaths(c: Obj): Set<string> {
  const out: string[] = [];
  const add = (o: Obj, keys: string[], prefix: string) => { for (const k of keys) if (isTpl(o[k])) out.push(`${prefix}.${k}`); };
  const rows = Array.isArray(c.indicator_rows) ? c.indicator_rows : [];
  rows.forEach((row, ri) => {
    if (!isObj(row)) return;
    if (isTpl(row.row_visibility)) out.push(`indicator_rows[${ri}].row_visibility`);
    (Array.isArray(row.row_items) ? row.row_items : []).forEach((it, ii) => {
      if (!isObj(it)) return;
      add(it, IND_TEMPLATES, `indicator_rows[${ri}].row_items[${ii}]`);
      (Array.isArray(it.items) ? it.items : []).forEach((sub, si) => { if (isObj(sub)) add(sub, IND_TEMPLATES, `indicator_rows[${ri}].row_items[${ii}].items[${si}]`); });
    });
  });
  (Array.isArray(c.range_info) ? c.range_info : []).forEach((r, i) => { if (isObj(r)) add(r, RANGE_TEMPLATES, `range_info[${i}]`); });
  (Array.isArray(c.button_cards) ? c.button_cards : []).forEach((b, i) => { if (isObj(b)) add(b, BTN_TEMPLATES, `button_cards[${i}]`); });
  return new Set(out.slice(0, MAX_TEMPLATES));
}

/** A template result read as a condition: empty, false, 0, none, off, no are false. */
export const truthy = (v: string | undefined): boolean => !["", "false", "0", "none", "off", "no", "unavailable", "unknown"].includes((v ?? "").trim().toLowerCase());

const NAMED: Record<string, string> = { white: "#ffffff", black: "#000000", red: "#ff0000", green: "#008000", blue: "#0000ff", yellow: "#ffff00", orange: "#ffa500", gray: "#808080", grey: "#808080", purple: "#800080", pink: "#ffc0cb", cyan: "#00ffff", lime: "#00ff00", brown: "#a52a2a" };
const VARS: Record<string, string> = { "--primary-color": "accent", "--accent-color": "accent", "--primary-text-color": "primary", "--secondary-text-color": "secondary", "--error-color": "error", "--warning-color": "warning", "--success-color": "success", "--state-active-color": "on" };
const TOKENS = ["primary", "secondary", "accent", "on", "off", "success", "warning", "error"];
/** A CSS colour (hex, rgb(), a name, `var(--…)`, `rgb(r,g,b)`) as a Homatic colour, else `undefined`. */
export function colour(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  const s = v.trim().toLowerCase();
  if (TOKENS.includes(s)) return s;
  const h3 = s.match(/^#([0-9a-f]{3})$/);
  if (h3) return `#${[...h3[1]!].map((x) => x + x).join("")}`;
  if (/^#([0-9a-f]{6}|[0-9a-f]{8})$/.test(s)) return s;
  const vr = s.match(/^var\(\s*(--[a-z-]+)/);
  if (vr) return VARS[vr[1]!];
  const rgb = s.match(/^rgba?\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)/);
  if (rgb) return `#${[rgb[1], rgb[2], rgb[3]].map((n) => Math.min(255, Number(n)).toString(16).padStart(2, "0")).join("")}`;
  return NAMED[s];
}

/** Value of an entity: its attribute when named, else the state; "unavailable"-without-attributes entities are missing. */
export function missing(e: HassEntity): boolean { return e.state === "unavailable" && Object.keys(e.attributes).length === 0; }
export function valueOf(e: HassEntity, attribute?: string): string {
  if (attribute && attribute in e.attributes) {
    const v = e.attributes[attribute];
    return v === null || v === undefined ? "" : typeof v === "object" ? JSON.stringify(v) : String(v);
  }
  return e.state;
}

/** `state_content` parts: `state`, `last_changed`, `last_updated`, `name` or an attribute. */
export function stateContent(e: HassEntity, parts: unknown, attribute?: string): string {
  const unit = typeof e.attributes.unit_of_measurement === "string" ? ` ${e.attributes.unit_of_measurement}` : "";
  const one = (p: string): string => {
    if (p === "state") return `${valueOf(e, attribute)}${attribute ? "" : unit}`;
    if (p === "name") return String(e.attributes.friendly_name ?? e.entity_id);
    if (p === "last_changed" || p === "last_updated") return String(e[p] ?? "").slice(0, 16).replace("T", " ");
    const v = e.attributes[p];
    return v === undefined || v === null ? "" : String(v);
  };
  const list = Array.isArray(parts) && parts.length > 0 ? parts.filter((p): p is string => typeof p === "string") : ["state"];
  return list.map(one).filter((x) => x !== "").join(" · ");
}

/** Percentage of `value` in `0..max`, clamped. */
export function percent(value: number, max: number): number {
  if (!Number.isFinite(value) || !(max > 0)) return 0;
  return Math.max(0, Math.min(1, value / max));
}

/** `color_thresholds`: the colour of the highest threshold the value reached. */
export function thresholdColour(value: number, list: unknown): string | undefined {
  const t = arr(list).map((x) => ({ v: Number(x.value), c: colour(x.color) })).filter((x) => Number.isFinite(x.v)).sort((a, b) => a.v - b.v);
  let out: string | undefined;
  for (const x of t) if (value >= x.v) out = x.c;
  return out;
}

/** Progress bar colour blocks from `color_thresholds` (each block runs to the next threshold). */
export function blocks(list: unknown, max: number): { from: number; to: number; color: string }[] {
  const t = arr(list).map((x) => ({ v: Number(x.value), c: colour(x.color) })).filter((x) => Number.isFinite(x.v) && x.c).sort((a, b) => a.v - b.v);
  return t.slice(0, 16).map((x, i) => ({ from: Math.max(0, x.v / max), to: Math.min(1, (t[i + 1]?.v ?? max) / max), color: x.c! }));
}

/** Slide index after `elapsedMs` of autoplay (loop or stop at the last one). */
export function slideAt(count: number, elapsedMs: number, delay: number, loop: boolean): number {
  if (count <= 1) return 0;
  const n = Math.floor(elapsedMs / Math.max(1000, delay));
  return loop ? n % count : Math.min(n, count - 1);
}

/** A local image path: `/local/…`; remote URLs can't be loaded by plugins. */
export function localPath(v: unknown): string | undefined {
  const s = typeof v === "string" ? v : isObj(v) ? (v.media_content_id as string | undefined) : undefined;
  return typeof s === "string" && /^\/local\/(?!.*\.\.)[A-Za-z0-9._~/-]+$/.test(s) ? s : undefined;
}

/** Legacy `indicators: {single, group}` as indicator rows. */
export function legacyRows(ind: unknown): Obj[] {
  if (!isObj(ind)) return [];
  const items: Obj[] = [];
  for (const s of arr(ind.single)) {
    const ac = isObj(s.action_config) ? s.action_config : {};
    items.push({ ...s, type: "entity", tap_action: ac.tap_action ?? undefined, hold_action: ac.hold_action ?? undefined, double_tap_action: ac.double_tap_action ?? undefined } as Obj);
  }
  for (const g of arr(ind.group)) items.push({ ...g, type: "group", items: arr(g.items).map((i) => ({ ...i, type: "entity" })) } as Obj);
  return items.length > 0 ? [{ row_items: items }] : [];
}
