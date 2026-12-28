// Pure helpers of the bar card: config merging, severity, percentages, lengths.
import type { JSONValue } from "@homatic/sdk";
import { colourOf } from "./colors.ts";

export type Obj = Record<string, JSONValue>;
export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
export const str = (v: unknown) => (typeof v === "string" && v.trim() !== "" ? v.trim() : undefined);
export const numOf = (v: unknown): number | undefined => {
  if (typeof v === "number") return Number.isFinite(v) ? v : undefined;
  if (typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v))) return Number(v);
  return undefined;
};

/** Deep merge like the original: objects merge, arrays concatenate, the rest is replaced. */
export function mergeDeep(a: Obj, b: Obj): Obj {
  const out: Obj = { ...a };
  for (const [k, v] of Object.entries(b)) {
    const p = out[k];
    if (Array.isArray(p) && Array.isArray(v)) out[k] = [...p, ...v];
    else if (isObj(p) && isObj(v)) out[k] = mergeDeep(p, v);
    else out[k] = v;
  }
  return out;
}

export const DEFAULTS: Obj = {
  animation: { state: "off", speed: 5 },
  columns: 1,
  direction: "right",
  max: 100,
  min: 0,
  positions: { icon: "outside", indicator: "outside", name: "inside", minmax: "off", value: "inside" },
};

/** The global config merged with each `entities` item (a string or an object); a single entity gives one bar. */
export function barConfigs(config: Obj): Obj[] {
  const base = mergeDeep(DEFAULTS, config);
  const { entities, ...rest } = base;
  if (!Array.isArray(entities)) return [rest];
  const out: Obj[] = [];
  for (const item of entities) {
    if (typeof item === "string") out.push(mergeDeep(rest, { entity: item }));
    else if (isObj(item)) out.push(mergeDeep(rest, item));
  }
  return out;
}

export interface Section { from?: number; to?: number; text?: string; color?: string; icon?: string; hide: boolean }
export const sectionsOf = (raw: unknown): Section[] =>
  (Array.isArray(raw) ? raw : []).filter(isObj).map((s) => ({ from: numOf(s.from), to: numOf(s.to), text: str(s.text), color: str(s.color), icon: str(s.icon), hide: s.hide === true }));

/** The last section the value falls into (the original lets later sections win). */
export function sectionFor(sections: Section[], value: string): Section | undefined {
  const n = Number(value);
  let hit: Section | undefined;
  for (const s of sections) {
    if (Number.isNaN(n) || value.trim() === "") { if (s.text !== undefined && value === s.text) hit = s; }
    else if (s.from !== undefined && s.to !== undefined && n >= s.from && n <= s.to) hit = s;
  }
  return hit;
}

/** A CSS length (`px`, `%` of `full`) in points. */
export function lengthOf(v: unknown, full: number, fallback: number): number {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  const m = typeof v === "string" ? /^\s*(-?[0-9]*\.?[0-9]+)\s*(px|%|rem|em)?\s*$/.exec(v) : null;
  if (!m) return fallback;
  const n = Number(m[1]);
  return m[2] === "%" ? (n * full) / 100 : m[2] === "rem" || m[2] === "em" ? n * 16 : n;
}

/** Bar fill 0–100 as the original computes it. */
export function percentOf(value: string, min: number, max: number): number {
  const n = Number(value);
  if (value === "unavailable") return 0;
  if (Number.isNaN(n)) return 100;
  if (max === min) return n >= max ? 100 : 0;
  return Math.min(100, Math.max(0, (100 * (n - min)) / (max - min)));
}

/** min/max: a number or the state of another entity; a degenerate range is widened like the original. */
export function range(min: number, max: number): [number, number] {
  if (max <= min) return max === 0 && min === 0 ? [0, 100] : [min, min + Math.max(1, Math.abs(min) * 0.1)];
  return [min, max];
}

export const DEFAULT_COLOR = "accent";
export const barColour = (config: Obj, value: string, section: Section | undefined): string => {
  if (section?.color) return colourOf(section.color) ?? DEFAULT_COLOR;
  const own = colourOf(config.color);
  if (value === "unavailable") return "off";
  return own ?? DEFAULT_COLOR;
};
