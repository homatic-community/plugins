import type { ActionConfig, HassEntity, JSONValue } from "@homatic/sdk";

export type Obj = Record<string, JSONValue>;
export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);

/** One button row holds at most this many buttons. */
export const MAX_BUTTONS = 12;
/** Domains whose buttons toggle on tap by default (the original's `DOMAINS_TOGGLE`). */
export const DOMAINS_TOGGLE = ["fan", "input_boolean", "light", "switch", "group", "automation", "cover", "script", "vacuum", "lock"];
export const STATES_ON = ["open", "unlocked", "on"];
export const domainOf = (id: string): string => id.split(".")[0] ?? "";
export const isTemplate = (v: unknown): boolean => typeof v === "string" && (v.includes("{{") || v.includes("{%"));

/** `deepmerge` of the original: objects merge, everything else (lists too) is replaced by the later one. */
export function merge(a: Obj, b: Obj): Obj {
  const out: Obj = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = isObj(v) && isObj(out[k]) ? merge(out[k] as Obj, v) : v;
  return out;
}

/** The built-in `mushroom` preset, as far as the app can draw it (rounded tinted square buttons, no ripple). */
export const MUSHROOM: Obj = { ripple: "none", preset_mushroom: true };

/** A button with preset, `base_config` and defaults applied, like the original's `setConfig` does. */
export function resolveButton(raw: JSONValue, base: Obj | undefined, rowPreset: unknown, rowAlign: unknown): Obj | undefined {
  let b: Obj;
  if (typeof raw === "string" && raw !== "") b = { entity: raw };
  else if (isObj(raw)) b = raw;
  else return undefined;
  b = merge(base ?? {}, b);
  const preset = b.preset ?? rowPreset;
  if (preset === "mushroom") b = merge(MUSHROOM, b);
  if (b.layout === undefined) b.layout = typeof (b.align_icon ?? rowAlign) === "string" ? migrate(String(b.align_icon ?? rowAlign)) : ["icon", "name"];
  return b;
}

/** The deprecated `align_icon`. */
function migrate(a: string): JSONValue {
  return a === "top" ? [["icon", "name"]] : a === "bottom" ? [["name", "icon"]] : a === "right" ? ["name", "icon"] : ["icon", "name"];
}

/** `layout` as columns: `icon|name`, `icon_name|state`, or lists; a column is a list of elements stacked vertically. */
export function layoutOf(layout: JSONValue | undefined): string[][] {
  const ok = (x: unknown): x is string => x === "icon" || x === "name" || x === "state";
  const items: JSONValue[] = typeof layout === "string" ? layout.split("|").map((c) => (c.includes("_") ? c.split("_") : c)) : Array.isArray(layout) ? layout : ["icon", "name"];
  return items.map((c) => (Array.isArray(c) ? c.filter(ok) : ok(c) ? [c] : [])).filter((c) => c.length > 0);
}

/** The action a button runs for tap / hold / double tap, with the original's defaults for an entity button. */
export function actionFor(b: Obj, kind: "tap" | "hold" | "double_tap"): ActionConfig | undefined {
  const key = `${kind}_action`;
  const own = b[key];
  if (isObj(own) && typeof own.action === "string") return own.action === "none" ? undefined : (own as unknown as ActionConfig);
  const entity = typeof b.entity === "string" ? b.entity : undefined;
  if (!entity || kind === "double_tap") return undefined;
  if (kind === "hold") return { action: "more-info" };
  const d = domainOf(entity);
  if (DOMAINS_TOGGLE.includes(d)) return { action: "toggle" };
  if (d === "scene") return { action: "perform-action", perform_action: "scene.turn_on", target: { entity_id: entity } } as unknown as ActionConfig;
  return { action: "more-info" };
}

// --- text options ------------------------------------------------------------------------------------------

/** A template object of `name` / `state` / `icon` / `image`: the state or an attribute of an entity, with prefix,
 *  postfix and case. */
export function templateValue(t: Obj, entityId: string | undefined, lookup: (id: string) => HassEntity): string | undefined {
  const id = typeof t.entity === "string" ? t.entity : entityId;
  if (!id) return undefined;
  const e = lookup(id);
  const v = typeof t.attribute === "string" ? e.attributes[t.attribute] : e.state;
  if (v === undefined || v === null) return undefined;
  let s = `${typeof t.prefix === "string" ? t.prefix : ""}${typeof v === "object" ? JSON.stringify(v) : String(v)}${typeof t.postfix === "string" ? t.postfix : ""}`;
  if (t.case === "upper") s = s.toUpperCase();
  else if (t.case === "lower") s = s.toLowerCase();
  else if (t.case === "first") s = s.charAt(0).toUpperCase() + s.slice(1);
  return s;
}

/** The text of an option that can be a string, `false`, `true` (state) or a template object. `undefined`: not set. */
export function textOption(v: JSONValue | undefined, b: Obj, e: HassEntity, lookup: (id: string) => HassEntity): string | false | undefined {
  if (v === false) return false;
  if (typeof v === "string") return isTemplate(v) ? undefined : v;
  if (isObj(v)) return templateValue(v, typeof b.entity === "string" ? b.entity : undefined, lookup);
  if (v === true && typeof b.entity === "string") return e.state.toUpperCase();
  return undefined;
}

export const friendlyName = (e: HassEntity): string =>
  typeof e.attributes.friendly_name === "string" ? e.attributes.friendly_name : (e.entity_id.split(".")[1] ?? e.entity_id).replace(/_/g, " ");

// --- styles ------------------------------------------------------------------------------------------------

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const RGB = /^rgba?\(\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*(?:[,/]\s*([\d.]+%?)\s*)?\)$/i;
const NAMED: Record<string, string> = { red: "#f44336", green: "#4caf50", blue: "#2196f3", yellow: "#ffeb3b", orange: "#ff9800", purple: "#9c27b0", cyan: "#00bcd4", pink: "#e91e63", white: "#ffffff", black: "#000000", grey: "#9e9e9e", gray: "#9e9e9e" };
const h2 = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");

/** A CSS colour as primitives take it: hex, `rgb()`/`rgba()`, `r, g, b` (the `--pbs-*-rgb-*` variables) and a few
 *  basic names; undefined for `var()` and the rest. */
export function colour(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  const s = v.trim().toLowerCase();
  if (NAMED[s]) return NAMED[s];
  if (HEX.test(s)) return s.length === 4 ? `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}` : s;
  const m = RGB.exec(s) ?? /^(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})$/.exec(s);
  if (!m) return undefined;
  let a = 1;
  if (m[4] !== undefined) a = m[4].endsWith("%") ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
  return `#${h2(+m[1]!)}${h2(+m[2]!)}${h2(+m[3]!)}${a >= 1 ? "" : h2(a * 255)}`;
}

const px = (v: unknown): number | undefined => {
  const m = typeof v === "number" ? [0, String(v)] : /^\s*(-?\d*\.?\d+)\s*(px)?\s*$/.exec(String(v));
  return m ? parseFloat(m[1]!) : undefined;
};

/** `styles` and `state_styles` are lists-or-objects of CSS properties per part. */
export function partStyles(b: Obj, state: string | undefined): Record<string, Obj> {
  const norm = (s: JSONValue | undefined): Record<string, Obj> => {
    const out: Record<string, Obj> = {};
    if (!isObj(s)) return out;
    for (const [k, v] of Object.entries(s)) out[k] = Array.isArray(v) ? Object.assign({}, ...v.filter(isObj)) : isObj(v) ? v : {};
    return out;
  };
  let styles = norm(b.styles ?? b.style);
  if (state && isObj(b.state_styles) && isObj(b.state_styles[state])) {
    const extra = norm(b.state_styles[state]);
    for (const k of Object.keys(extra)) styles[k] = { ...(styles[k] ?? {}), ...extra[k]! };
  }
  return styles;
}

export interface BoxStyle { color?: string; background?: string; backgroundOpacity?: number; width?: number; height?: number; cornerRadius?: number; size?: number; opacity?: number }

/** The CSS properties of a part the app can draw: colours, a fixed size, corner radius, font size and opacity. */
export function boxOf(css: Obj | undefined): BoxStyle {
  if (!css) return {};
  const out: BoxStyle = {};
  const col = colour(css.color) ?? colour(css["--pbs-button-color"]);
  if (col) out.color = col;
  const bg = colour(css["background-color"]) ?? colour(css.background) ?? colour(css["--pbs-button-bg-color"]);
  if (bg) { out.background = bg; out.backgroundOpacity = 1; }
  const w = px(css.width) ?? px(css["min-width"]);
  const h = px(css.height) ?? px(css["min-height"]);
  if (w !== undefined && w >= 0) out.width = Math.min(w, 1000);
  if (h !== undefined && h >= 0) out.height = Math.min(h, 1000);
  const r = px(css["border-radius"]);
  if (r !== undefined) out.cornerRadius = Math.max(0, Math.min(24, r));
  const f = px(css["font-size"]);
  if (f !== undefined) out.size = Math.max(8, Math.min(96, f));
  const o = px(css.opacity);
  if (o !== undefined) out.opacity = Math.max(0, Math.min(1, o));
  return out;
}

/** The first of the CSS variables that holds a colour (`--pbs-button-color`, `--pbs-button-rgb-color`...). */
export function variable(css: Obj | undefined, names: string[]): string | undefined {
  for (const n of names) { const c = colour(css?.[n]); if (c) return c; }
  return undefined;
}

/** At most this many templates are rendered per row (the app allows 8 template subscriptions per card). */
export const MAX_TEMPLATES = 8;

/** Config paths of the buttons' options that hold a Jinja template, with the button and its entity for the template. */
export function templatePaths(config: Obj): { path: string; entity: string | null; button: Obj }[] {
  const out: { path: string; entity: string | null; button: Obj }[] = [];
  if (!Array.isArray(config.buttons)) return out;
  config.buttons.slice(0, MAX_BUTTONS).forEach((b, i) => {
    if (!isObj(b)) return;
    for (const k of ["name", "state", "icon", "image"]) {
      if (isTemplate(b[k])) out.push({ path: `buttons[${i}].${k}`, entity: typeof b.entity === "string" ? b.entity : null, button: b });
    }
  });
  return out;
}

/** A copy of `config` with the rendered text in place of each template (`""` while loading). */
export function withRendered(config: Obj, results: Record<string, string | undefined>): Obj {
  if (Object.keys(results).length === 0) return config;
  const copy = JSON.parse(JSON.stringify(config)) as Obj;
  for (const [path, text] of Object.entries(results)) {
    const m = /^buttons\[(\d+)\]\.(\w+)$/.exec(path);
    const b = m && Array.isArray(copy.buttons) ? copy.buttons[Number(m[1])] : undefined;
    if (isObj(b)) b[m![2]!] = text ?? "";
  }
  return copy;
}
