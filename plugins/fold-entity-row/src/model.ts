import type { ActionConfig, JSONValue } from "@homatic/sdk";

export type Row = Record<string, JSONValue>;
export interface FoldConfig {
  entity?: JSONValue;
  head?: JSONValue;
  entities?: JSONValue;
  items?: JSONValue;
  group_config?: JSONValue;
  padding?: number;
  open?: boolean;
  clickable?: boolean;
  state_color?: boolean;
  mute?: boolean;
}

export const DEFAULT_PADDING = 24;
/** Nesting depth the manifest's `configKeys` cover: the fold itself plus two more levels. */
export const MAX_DEPTH = 3;
export const MAX_ROWS = 40;
/** Domains whose rows get a switch, like in the entities card. */
export const TOGGLE_DOMAINS = ["light", "switch", "input_boolean", "fan"];

export const isObject = (v: unknown): v is Row => typeof v === "object" && v !== null && !Array.isArray(v);

/** A string is an entity id; an object is a row config (`ensureObject` of the original). */
export function asRow(v: unknown): Row | undefined {
  if (typeof v === "string" && v !== "") return { entity: v };
  return isObject(v) ? v : undefined;
}

export const domain = (id: string): string => id.split(".")[0] ?? "";
export const isFold = (r: Row): boolean => r.type === "custom:fold-entity-row";

/** `entity` is an alias of `head` in the original. */
export function headOf(c: FoldConfig): Row | undefined {
  return asRow(c.entity ?? c.head);
}

/** The fold's rows: `entities`, else the legacy `items`; undefined when neither is a list. */
export function rowsOf(c: FoldConfig): JSONValue[] | undefined {
  const list = c.entities ?? c.items;
  return Array.isArray(list) ? list : undefined;
}

export function padding(c: FoldConfig): number {
  const p = c.padding;
  return typeof p === "number" && p >= 0 ? Math.min(p, 200) : DEFAULT_PADDING;
}

/** Rows of the fold take the `group_config` underneath their own options; the head doesn't. */
export function merged(row: Row, group: JSONValue | undefined, stateColor: boolean | undefined): Row {
  return { ...(stateColor === undefined ? {} : { state_color: stateColor }), ...(isObject(group) ? group : {}), ...row };
}

/** Without `clickable`, a head with neither entity nor tap action (a section) toggles the fold when tapped. */
export function headClickable(c: FoldConfig, head: Row): boolean {
  if (c.clickable !== undefined) return c.clickable === true;
  return head.entity === undefined && head.tap_action === undefined;
}

/** `tap_action: { action: fire-dom-event, fold_row: true }` folds the row's fold. */
export const isFoldAction = (a: unknown): boolean => isObject(a) && a.action === "fire-dom-event" && a.fold_row === true;

export const asAction = (a: JSONValue | undefined): ActionConfig | undefined => (isObject(a) ? (a as unknown as ActionConfig) : undefined);

/** `1 h ago` style text for `last-changed` / `last-updated`. */
export function ago(iso: string | undefined, now: number, lang: string): string {
  const t = iso ? Date.parse(iso) : NaN;
  if (Number.isNaN(t)) return "";
  const s = Math.max(0, Math.round((now - t) / 1000));
  const [n, unit] = s < 60 ? [s, "second"] : s < 3600 ? [Math.floor(s / 60), "minute"] : s < 86400 ? [Math.floor(s / 3600), "hour"] : [Math.floor(s / 86400), "day"];
  const hu = lang === "hu";
  const names: Record<string, [string, string]> = { second: ["másodperce", "s"], minute: ["perce", "min"], hour: ["órája", "h"], day: ["napja", "d"] };
  return hu ? `${n} ${names[unit!]![0]}` : `${n} ${names[unit!]![1]} ago`;
}

/** A row with a tap, hold or double-tap action that folds the fold: only this card can run it. */
export const hasFoldAction = (r: Row): boolean => isFoldAction(r.tap_action) || isFoldAction(r.hold_action) || isFoldAction(r.double_tap_action);
