import type { JSONValue } from "@homatic/sdk";

export interface Config {
  entity?: string;
  default?: string | number | boolean;
  states?: JSONValue;
  transition?: string;
  transition_time?: number;
  template?: string;
}

/** What `entity` can name besides an entity id. `hash`, `deviceID` and `browser` don't exist in the app. */
export const SPECIAL = ["hash", "user", "group", "deviceID", "browser", "mediaquery", "template"];
export const UNSUPPORTED = ["hash", "deviceID", "browser"];

export const isTemplate = (s: string): boolean => s.includes("{{") || s.includes("{%");

export type Source =
  | { kind: "entity"; id: string }
  | { kind: "user" | "group" | "mediaquery" }
  | { kind: "template"; path: string }
  | { kind: "unsupported"; name: string }
  | { kind: "none" };

export function sourceOf(config: Config): Source {
  const e = config.entity;
  if (typeof e !== "string" || e.trim() === "") return { kind: "none" };
  if (isTemplate(e)) return { kind: "template", path: "entity" };
  if (e === "template") return typeof config.template === "string" && config.template !== "" ? { kind: "template", path: "template" } : { kind: "none" };
  if (e === "user" || e === "group" || e === "mediaquery") return { kind: e };
  if (UNSUPPORTED.includes(e)) return { kind: "unsupported", name: e };
  return { kind: "entity", id: e };
}

const obj = (v: unknown): Record<string, JSONValue> | undefined =>
  typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, JSONValue>) : undefined;

/** A `ChildCard` path names a key plainly when it is a word, else in quotes (no `"` or `\`, 1 to 64 characters). */
export const PATHABLE = /^[A-Za-z_][A-Za-z0-9_]{0,63}$/;
const QUOTABLE = /^[^"\\]{1,64}$/;

export function pathOf(key: string): string | null {
  return PATHABLE.test(key) ? `states.${key}` : QUOTABLE.test(key) ? `states["${key}"]` : null;
}

export const hasCard = (states: Record<string, JSONValue>, key: string): boolean => {
  const c = obj(states[key]);
  return !!c && typeof c.type === "string" && c.type !== "";
};

export interface Pick { key: string | null; path: string | null; unreachable: string | null }

/** The card for `state`: its own, else the `default` state's, else none. Matching is exact, like the original. */
export function pick(config: Config, state: string | undefined): Pick {
  const states = obj(config.states);
  const none: Pick = { key: null, path: null, unreachable: null };
  if (!states) return none;
  const has = (k: string | undefined): k is string => k !== undefined && Object.prototype.hasOwnProperty.call(states, k) && hasCard(states, k);
  const key = has(state) ? state : has(config.default === undefined ? undefined : String(config.default)) ? String(config.default) : null;
  if (key === null) return none;
  const path = pathOf(key);
  return path ? { key, path, unreachable: null } : { key, path: null, unreachable: key };
}

// --- media queries -------------------------------------------------------------------------------------------

/** One `(feature: value)` condition against the window size in points; unknown features don't match. */
function feature(f: string, w: number, h: number): boolean {
  const m = /^\(\s*([a-z-]+)\s*(?::\s*([^)]+?))?\s*\)$/.exec(f.trim());
  if (!m) return false;
  const name = m[1]!;
  const v = m[2]?.trim();
  const px = v !== undefined && /^-?\d*\.?\d+(px)?$/.test(v) ? parseFloat(v) : undefined;
  switch (name) {
    case "min-width": return px !== undefined && w >= px;
    case "max-width": return px !== undefined && w <= px;
    case "width": return px !== undefined && w === px;
    case "min-height": return px !== undefined && h >= px;
    case "max-height": return px !== undefined && h <= px;
    case "height": return px !== undefined && h === px;
    case "orientation": return v === "portrait" ? h >= w : v === "landscape" ? w > h : false;
    default: return false;
  }
}

/** A CSS media query: `all` / `screen`, `(min-width: 500px)`, `and`, `,` (or) and a leading `not`; no other media types. */
export function mediaMatches(query: string, width: number, height: number): boolean {
  return query.split(",").some((q) => {
    let s = q.trim().toLowerCase().replace(/^@media\s+/, "");
    let negate = false;
    if (s.startsWith("not ")) { negate = true; s = s.slice(4); }
    const parts = s.split(/\s+and\s+/).map((p) => p.trim()).filter(Boolean);
    const ok = parts.length > 0 && parts.every((p) => p === "all" || p === "screen" || feature(p, width, height));
    return negate ? !ok : ok;
  });
}

/** The first state of `states` (in config order) whose key is a media query matching the window. */
export function firstMatching(config: Config, width: number, height: number): string | undefined {
  const states = obj(config.states);
  return states ? Object.keys(states).find((k) => mediaMatches(k, width, height)) : undefined;
}
