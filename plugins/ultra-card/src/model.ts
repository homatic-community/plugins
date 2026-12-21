// Config model of Ultra Card (layout → rows → columns → modules) and small parsing helpers.
import type { HassEntity, JSONValue } from "@homatic/sdk";

export type Obj = Record<string, JSONValue>;
export type Device = "desktop" | "laptop" | "tablet" | "mobile";

export const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);
export const obj = (v: unknown): Obj | undefined => (isObj(v) ? v : undefined);
export const list = (v: unknown): JSONValue[] => (Array.isArray(v) ? v : []);
export const objs = (v: unknown): Obj[] => list(v).filter(isObj);
/** A non-empty string (trimmed), else undefined. */
export const str = (v: unknown): string | undefined => (typeof v === "string" && v.trim() !== "" ? v.trim() : typeof v === "number" ? String(v) : undefined);
/** A number, also from "12", "12px", "1.5". */
export function num(v: unknown): number | undefined {
  if (typeof v === "number") return Number.isFinite(v) ? v : undefined;
  if (typeof v !== "string") return undefined;
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : undefined;
}
/** `false` only when written false; `def` when absent. */
export const flag = (v: unknown, def: boolean): boolean => (typeof v === "boolean" ? v : v === "true" ? true : v === "false" ? false : def);
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const isTemplate = (v: unknown) => typeof v === "string" && /\{\{|\{%/.test(v);

/** CSS length → points: `12`, `"12px"`, `"1rem"` (16), `"50%"` of `base`, `vw`/`vh` of the viewport. */
export function px(v: unknown, base = 0, view?: { w: number; h: number }): number | undefined {
  if (typeof v === "number") return Number.isFinite(v) ? v : undefined;
  const s = str(v);
  if (!s || s === "auto" || s === "none" || s === "inherit") return undefined;
  const m = /^(-?[0-9.]+)\s*(px|pt|rem|em|%|vw|vh)?$/.exec(s);
  if (!m) return undefined;
  const n = parseFloat(m[1]!);
  if (!Number.isFinite(n)) return undefined;
  switch (m[2]) {
    case "rem": case "em": return n * 16;
    case "%": return (n / 100) * base;
    case "vw": return view ? (n / 100) * view.w : undefined;
    case "vh": return view ? (n / 100) * view.h : undefined;
    default: return n;
  }
}

/** Device breakpoint of the app window, like Ultra Card's (mobile ≤ 600 < tablet ≤ 1024 < laptop ≤ 1380 < desktop). */
export function deviceOf(viewportWidth: number): Device {
  if (viewportWidth <= 600) return "mobile";
  if (viewportWidth <= 1024) return "tablet";
  if (viewportWidth <= 1380) return "laptop";
  return "desktop";
}

/** Column layout id → relative widths (`fr`). */
const LAYOUTS: Record<string, number[]> = {
  "1-col": [1], "1-2-1-2": [1, 1], "1-3-2-3": [1, 2], "2-3-1-3": [2, 1], "2-5-3-5": [2, 3], "3-5-2-5": [3, 2],
  "1-3-1-3-1-3": [1, 1, 1], "1-4-1-2-1-4": [1, 2, 1], "1-5-3-5-1-5": [1, 3, 1], "1-6-2-3-1-6": [1, 4, 1],
  "1-4-1-4-1-4-1-4": [1, 1, 1, 1], "1-5-1-5-1-5-1-5": [1, 1, 1, 1], "1-6-1-6-1-6-1-6": [1, 1, 1, 1], "1-8-1-4-1-4-1-8": [1, 2, 2, 1],
  "1-5-1-5-1-5-1-5-1-5": [1, 1, 1, 1, 1], "1-6-1-6-1-3-1-6-1-6": [1, 1, 2, 1, 1], "1-8-1-4-1-4-1-4-1-8": [1, 2, 2, 2, 1],
  "1-6-1-6-1-6-1-6-1-6-1-6": [1, 1, 1, 1, 1, 1],
  "50-50": [1, 1], "30-70": [3, 7], "70-30": [7, 3], "40-60": [4, 6], "60-40": [6, 4], "33-33-33": [1, 1, 1],
  "25-50-25": [1, 2, 1], "20-60-20": [1, 3, 1], "25-25-25-25": [1, 1, 1, 1],
};

/** A grid track: a fraction (`fr`) or fixed points. */
export type Track = { fr: number } | { pt: number };

/** `grid-template-columns`-like sizing ("1fr 2fr 100px", "repeat(3, 1fr)", "30% 70%"). */
export function parseTracks(s: string | undefined, base: number): Track[] | undefined {
  if (!s) return undefined;
  const rep = /^repeat\(\s*(\d+)\s*,\s*([^)]+)\)$/.exec(s.trim());
  const parts = rep ? Array.from({ length: clamp(Number(rep[1]), 1, 12) }, () => rep[2]!.trim()) : s.trim().split(/\s+/);
  const out: Track[] = [];
  for (const p of parts) {
    const fr = /^([0-9.]+)fr$/.exec(p);
    if (fr) { out.push({ fr: parseFloat(fr[1]!) || 1 }); continue; }
    if (p === "auto" || /^minmax\(/.test(p)) { out.push({ fr: 1 }); continue; }
    const v = px(p, base);
    if (v === undefined) return undefined;
    out.push({ pt: v });
  }
  return out.length ? out : undefined;
}

/** Tracks of a row: `column_layout` (default 1-col, like the original), `custom` sizing, or equal columns. */
export function rowTracks(layout: string | undefined, custom: string | undefined, count: number, base: number): Track[] {
  if (layout === "custom") { const t = parseTracks(custom, base); if (t) return t; }
  const fr = LAYOUTS[layout ?? "1-col"];
  if (fr) return fr.map((f) => ({ fr: f }));
  return Array.from({ length: Math.max(1, count) }, () => ({ fr: 1 }));
}

/** Widths of the tracks over `width` with `gap` between them. */
export function trackWidths(tracks: Track[], width: number, gap: number): number[] {
  const fixed = tracks.reduce((a, t) => a + ("pt" in t ? t.pt : 0), 0);
  const frs = tracks.reduce((a, t) => a + ("fr" in t ? t.fr : 0), 0);
  const free = Math.max(0, width - gap * (tracks.length - 1) - fixed);
  return tracks.map((t) => Math.max(0, Math.floor("pt" in t ? Math.min(t.pt, width) : frs ? (free * t.fr) / frs : 0)));
}

/** Splits `items` into rows of `n` (grid wrapping). */
export function chunk<T>(items: T[], n: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += Math.max(1, n)) out.push(items.slice(i, i + Math.max(1, n)));
  return out;
}

// ---- entity values ----

export const unavailable = (e: HassEntity) => e.state === "unavailable" || e.state === "unknown";
export const unitOf = (e: HassEntity) => (typeof e.attributes.unit_of_measurement === "string" ? e.attributes.unit_of_measurement : "");
export const nameOf = (e: HassEntity, id?: string) => String(e.attributes.friendly_name ?? id ?? e.entity_id ?? "");

/** Value of an entity state or attribute as a number. */
export function valueOf(e: HassEntity, attribute?: string): number | undefined {
  return num(attribute ? e.attributes[attribute] : e.state);
}

/** Formats a number with the entity's `display_precision`, else up to 2 decimals. */
export function fmtNumber(n: number, precision?: number): string {
  if (precision !== undefined) return n.toFixed(clamp(Math.round(precision), 0, 6));
  return String(Math.round(n * 100) / 100);
}

/** `printf`-like `%.1f°C` / `%d` / `{value}` formats (gauge `value_format`). */
export function applyFormat(fmt: string | undefined, n: number): string | undefined {
  if (!fmt) return undefined;
  const m = /%(?:\.(\d+))?([fd])/.exec(fmt);
  if (m) return fmt.replace(m[0], m[2] === "d" ? String(Math.round(n)) : n.toFixed(Number(m[1] ?? 1))).replace(/%%/g, "%");
  if (fmt.includes("{value}")) return fmt.replace("{value}", fmtNumber(n));
  return undefined;
}

/** HH:MM (or H:MM:SS) of a duration in seconds. */
export function duration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  const two = (x: number) => String(x).padStart(2, "0");
  return h ? `${h}:${two(m)}:${two(r)}` : `${two(m)}:${two(r)}`;
}

/** "HH:MM:SS" (timer remaining / duration attributes) → seconds. */
export function hms(v: unknown): number | undefined {
  const s = str(v);
  if (!s) return undefined;
  const p = s.split(":").map(Number);
  if (p.some((x) => !Number.isFinite(x))) return undefined;
  return p.reduce((a, x) => a * 60 + x, 0);
}

/** Strips HTML tags and entities (rich text from the WYSIWYG editor), keeping line breaks. */
export function plainText(html: string): string {
  return html
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|h[1-6]|li|tr)>/gi, "\n")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Text transform. */
export function transform(s: string, t: string | undefined): string {
  switch (t) {
    case "uppercase": return s.toUpperCase();
    case "lowercase": return s.toLowerCase();
    case "capitalize": return s.replace(/\b\p{L}/gu, (c) => c.toUpperCase());
    default: return s;
  }
}

/** Font weight (CSS keyword or number) → a Text weight. */
export function weightOf(v: unknown, bold?: boolean): "regular" | "medium" | "semibold" | "bold" | undefined {
  if (bold) return "bold";
  if (v === "bold" || v === "bolder") return "bold";
  if (v === "normal" || v === "lighter") return "regular";
  const n = num(v);
  if (n === undefined) return undefined;
  return n >= 700 ? "bold" : n >= 600 ? "semibold" : n >= 500 ? "medium" : "regular";
}

/** Unified template result (JSON object or plain text) → keys. */
export function parseUnified(raw: string | undefined): Obj | undefined {
  if (raw === undefined) return undefined;
  const s = raw.trim();
  if (s === "") return undefined;
  if (s.startsWith("{") && s.endsWith("}")) {
    try {
      const o = JSON.parse(s) as unknown;
      if (isObj(o)) {
        if (o.state_text === undefined && o.state !== undefined) o.state_text = o.state;
        return o;
      }
    } catch {
      // HA sometimes returns Python-style dicts; try single quotes.
      try {
        const o = JSON.parse(s.replace(/'/g, "\"").replace(/\bTrue\b/g, "true").replace(/\bFalse\b/g, "false").replace(/\bNone\b/g, "null")) as unknown;
        if (isObj(o)) return o;
      } catch { /* plain text below */ }
    }
  }
  return { content: s, _string: true };
}

/** Truthiness of a template / unified result (`visible`, `active`, or the text). */
export function truthy(v: JSONValue | undefined): boolean | undefined {
  if (typeof v === "boolean") return v;
  if (typeof v === "number") return v !== 0;
  if (typeof v !== "string") return undefined;
  const t = v.trim().toLowerCase();
  if (["true", "on", "yes", "1"].includes(t)) return true;
  if (["false", "off", "no", "0", "unavailable", "unknown", "none", ""].includes(t)) return false;
  return t.length > 0;
}

/** Ultra Card config path helpers: `layout.rows[0].columns[1].modules[2]`. */
export const at = (base: string, key: string) => (base ? `${base}.${key}` : key);
export const idx = (base: string, key: string, i: number) => `${at(base, key)}[${i}]`;
