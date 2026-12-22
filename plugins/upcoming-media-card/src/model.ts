// Pure helpers: the sensor's `data` attribute, filtering, sorting, collapsing, keyword lines and dates.
import type { JSONValue } from "@homatic/sdk";

export type Item = Record<string, JSONValue>;
export interface Config {
  entity?: string; title?: string; date?: string; clock?: number | string; max?: number | string; image_style?: string;
  corner_radius?: number | string; hide_empty?: boolean; hide_flagged?: boolean; hide_unflagged?: boolean; flag?: boolean;
  text_shadows?: boolean; box_shadows?: boolean; all_shadows?: boolean; enable_transparency?: boolean; url?: string;
  overflow?: boolean; max_columns?: number | string; collapse?: string | number; filter?: string; sort_by?: string;
  sort_ascending?: boolean; enable_tooltips?: boolean; tooltip_delay?: number; disable_hyperlinks?: boolean; enable_trailers?: boolean;
  icon?: string; icon_color?: string; flag_color?: string; accent_color?: string; border_color?: string;
  title_text?: string; line1_text?: string; line2_text?: string; line3_text?: string; line4_text?: string;
  title_size?: string; line_size?: string; line1_size?: string; line2_size?: string; line3_size?: string; line4_size?: string;
  title_color?: string; line_color?: string; line1_color?: string; line2_color?: string; line3_color?: string; line4_color?: string;
}

/** The sensor's `data` attribute: a list (or its JSON text) whose first entry holds the defaults. */
export function parseData(data: unknown): { defaults: Item; items: Item[] } | undefined {
  let v: unknown = data;
  if (typeof v === "string") { try { v = JSON.parse(v); } catch { return undefined; } }
  if (!Array.isArray(v) || v.length === 0) return undefined;
  const isObj = (x: unknown): x is Item => typeof x === "object" && x !== null && !Array.isArray(x);
  if (!isObj(v[0])) return undefined;
  return { defaults: v[0], items: v.slice(1).filter(isObj) };
}

const str = (v: unknown): string => (v === undefined || v === null ? "" : Array.isArray(v) ? v.join(", ") : String(v));
const num = (v: unknown, d: number): number => { const n = Number(v); return v !== undefined && v !== "" && Number.isFinite(n) ? n : d; };
export const toNum = num;

/** `key=value` split; the value may be empty. */
export function splitPair(s: unknown): [string, string] | undefined {
  if (typeof s !== "string") return undefined;
  const i = s.indexOf("=");
  return i > 0 ? [s.slice(0, i).trim(), s.slice(i + 1).trim()] : undefined;
}

export function filterItems(items: Item[], c: Config): Item[] {
  let out = items.filter((it) => !!it.airdate);
  if (c.hide_flagged) out = out.filter((it) => !it.flag);
  else if (c.hide_unflagged) out = out.filter((it) => !!it.flag);
  const pair = typeof c.collapse === "string" ? undefined : splitPair(c.filter);
  if (pair) {
    const [k, v] = pair; const lv = v.toLowerCase();
    out = out.filter((it) => {
      const x = it[k];
      if (lv === "") return x === null || x === undefined || x === "";
      if (typeof x === "string") return x.toLowerCase().includes(lv);
      return x !== null && x !== undefined && String(x).toLowerCase() === lv;
    });
  }
  return out;
}

function sortValue(it: Item, key: string): { k: "num" | "str"; v: number | string } | null {
  const raw = it[key];
  if (raw === undefined || raw === null) return null;
  if (typeof raw === "number") return { k: "num", v: raw };
  const s = String(raw);
  if (s.toLowerCase() === "none") return null;
  if (key === "title") return { k: "str", v: s.toLowerCase() };
  const clean = s.replace(/<[^>]+>/g, "").replace(/&[^;]+;/g, "");
  if (key === "airdate") { const t = Date.parse(clean); if (!Number.isNaN(t)) return { k: "num", v: t }; }
  const f = parseFloat(clean);
  if (Number.isFinite(f)) return { k: "num", v: f };
  const m = clean.match(/\d+(\.\d+)?/g);
  if (m) return { k: "num", v: Math.min(...m.map(Number)) };
  return { k: "str", v: clean.toLowerCase() };
}

export function sortItems(items: Item[], key: string | undefined, ascending: boolean): Item[] {
  if (!key) return items;
  return [...items].sort((a, b) => {
    const x = sortValue(a, key); const y = sortValue(b, key);
    if (!x && !y) return 0;
    if (!x) return ascending ? 1 : -1;
    if (!y) return ascending ? -1 : 1;
    const c = x.k === "num" && y.k === "num" ? x.v - y.v : String(x.v).localeCompare(String(y.v), undefined, { numeric: true, sensitivity: "base" });
    return ascending ? c : -c;
  });
}

/** `collapse: attr=value` moves matching items first; the number of kept (always shown) items. */
export function collapseItems(items: Item[], c: Config): { items: Item[]; keep: number; noMatch: boolean } {
  if (c.overflow) return { items, keep: Infinity, noMatch: false };
  if (typeof c.collapse === "string") {
    const pair = c.collapse.match(/^(\w+)=(.*)$/);
    if (pair) {
      const v = pair[2]!.toLowerCase();
      const hit = (it: Item) => String(it[pair[1]!]).toLowerCase().includes(v);
      const first = items.filter(hit);
      return { items: [...first, ...items.filter((it) => !hit(it))], keep: first.length, noMatch: first.length === 0 };
    }
  }
  if (typeof c.collapse === "number" && Number.isFinite(c.collapse)) return { items, keep: Math.max(0, c.collapse), noMatch: false };
  return { items, keep: Infinity, noMatch: false };
}

/** Date tokens `dd d mm m yyyy yy`; two-digit groups follow each other with `/` when the format has no separator. */
export function formatDate(input: unknown, format: string): string {
  const s = String(input ?? "");
  if ((format === "yyyy" || format === "(yyyy)") && /^\d{4}$/.test(s)) return format === "(yyyy)" ? `(${s})` : s;
  let dd: string; let mm: string; let yyyy: string;
  if (/T\d+:\d+:\d+Z/.test(s)) {
    const d = new Date(s);
    if (Number.isNaN(d.getTime())) return "";
    dd = String(d.getDate()).padStart(2, "0"); mm = String(d.getMonth() + 1).padStart(2, "0"); yyyy = String(d.getFullYear());
  } else {
    const m = s.match(/(\d+)-(\d+)-(\d+)/);
    if (!m) return "";
    yyyy = m[1]!; mm = m[2]!; dd = m[3]!;
  }
  const map: Record<string, string> = { dd, d: String(parseInt(dd, 10)), mm, m: String(parseInt(mm, 10)), yyyy, yy: yyyy.slice(-2) };
  const out = format.replace(/yyyy|yy|mm|m|dd|d/g, (t) => `${map[t] ?? t}\u0000`);
  return out.replace(/\u0000(?=\d)/g, "/").replace(/\u0000/g, "");
}

export interface DateLabels { weekdaysLong: string[]; weekdaysShort: string[] }

function runtimeText(v: unknown): string {
  if (v === undefined || v === null || !/^\d+$/.test(String(v))) return "";
  const total = parseInt(String(v), 10);
  const h = Math.floor(total / 60); const m = total % 60;
  return `${h > 0 ? `${h}hr ` : ""}${m > 0 ? `${m}min` : ""}`.trim();
}

export function timeText(d: Date, clock: unknown): string {
  const h = d.getHours(); const m = String(d.getMinutes()).padStart(2, "0");
  if (num(clock, 12) === 24) return `${String(h).padStart(2, "0")}:${m}`;
  return `${String(h % 12 === 0 ? 12 : h % 12).padStart(2, "0")}:${m} ${h < 12 ? "AM" : "PM"}`;
}

export const KEYWORDS = ["title", "episode", "genres", "number", "rating", "release", "runtime", "studio", "price", "day", "date", "time", "aired", "album", "artist", "channel", "views", "likes", "dislikes", "live_status", "tmdb_id", "cast", "director", "creator", "providers", "empty"];
const KEYWORD_RE = new RegExp(`\\$(${[...KEYWORDS].sort((a, b) => b.length - a.length).join("|")})`, "g");

/** Values of `$keyword`s for one item; empty values are `null` so their section can be dropped. */
export function keywordValues(it: Item, c: Config, now: number, labels: DateLabels): Record<string, string | null> {
  const fmt = c.date || "mm/dd/yy";
  const air = new Date(str(it.airdate));
  const valid = !Number.isNaN(air.getTime());
  const days = valid ? Math.round(Math.abs(now - air.getTime()) / 86_400_000) : 99;
  const wd = valid ? (days <= 7 ? labels.weekdaysLong : labels.weekdaysShort)[air.getDay()]! : "";
  const or = (v: unknown) => (str(v) === "" ? null : str(v));
  const time = valid ? timeText(air, c.clock) : "";
  const release = str(it.release).replace("$date", formatDate(it.airdate, fmt)).replace("$year", formatDate(it.airdate, "yy")).replace("$time", time);
  const rating = it.rating === undefined || it.rating === null || it.rating === "" ? null : String(it.rating).replace(/\d+\.\d+/, (m) => parseFloat(m).toFixed(1));
  return {
    title: or(it.title), episode: or(it.episode), genres: or(it.genres), number: or(it.number), rating, release: release === "" ? null : release,
    runtime: runtimeText(it.runtime) || null, studio: or(it.studio), price: or(it.price), day: wd || null, date: formatDate(it.airdate, fmt) || null,
    time: time || null, aired: formatDate(it.aired, fmt) || null, album: or(it.album), artist: or(it.artist), channel: or(it.channel),
    views: or(it.views), likes: or(it.likes), dislikes: or(it.dislikes), live_status: or(it.live_status), tmdb_id: or(it.tmdb_id),
    cast: or(it.cast), director: or(it.director), creator: or(it.creator), providers: or(it.providers), empty: "",
  };
}

/** One text line: keywords replaced, `-` separated sections that lost a value dropped, `$empty` gives a blank line. */
export function renderLine(template: string | undefined, vals: Record<string, string | null>): string | null {
  if (!template) return null;
  const t = template.replace(/ - /g, "-");
  const kept = t.split("-").filter((part) => {
    const keys = [...part.matchAll(KEYWORD_RE)].map((m) => m[1]!);
    return keys.every((k) => vals[k] !== null && vals[k] !== undefined);
  }).map((part) => part.replace(KEYWORD_RE, (_, k: string) => vals[k] ?? "").trim());
  // Values may carry keywords themselves (a `release` text), so replace once more.
  return kept.join(" - ").replace(KEYWORD_RE, (_, k: string) => vals[k] ?? "").trim();
}

export const SIZES: Record<string, number> = { large: 18, medium: 14, small: 12 };

const NAMED: Record<string, string> = { white: "#ffffff", black: "#000000", red: "#ff0000", green: "#008000", blue: "#0000ff", yellow: "#ffff00", orange: "#ffa500", gray: "#808080", grey: "#808080", purple: "#800080", pink: "#ffc0cb", cyan: "#00ffff" };
const VARS: Record<string, string> = { "--primary-color": "accent", "--accent-color": "accent", "--primary-text-color": "primary", "--secondary-text-color": "secondary", "--error-color": "error", "--warning-color": "warning", "--success-color": "success" };
const TOKENS = ["primary", "secondary", "accent", "on", "off", "success", "warning", "error"];

/** A CSS colour from the card config as a Homatic colour (token or hex), or `fallback`. */
export function colour(v: unknown, fallback: string): string {
  if (typeof v !== "string") return fallback;
  const s = v.trim().toLowerCase();
  if (TOKENS.includes(s)) return s;
  const hex = s.match(/^#([0-9a-f]{3})$/);
  if (hex) return `#${[...hex[1]!].map((c) => c + c).join("")}`;
  if (/^#([0-9a-f]{6}|[0-9a-f]{8})$/.test(s)) return s;
  const vr = s.match(/^var\(\s*(--[a-z-]+)/);
  if (vr) return VARS[vr[1]!] ?? fallback;
  const rgb = s.match(/^rgba?\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)/);
  if (rgb) return `#${[rgb[1], rgb[2], rgb[3]].map((n) => Math.min(255, Number(n)).toString(16).padStart(2, "0")).join("")}`;
  return NAMED[s] ?? fallback;
}

/** The `/local/` file a poster URL points at (a bare path or a URL on this server's /local/), else undefined. */
export function localImage(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  return /^\/local\/(?!.*\.\.)[A-Za-z0-9._~/-]+$/.test(v) ? v : undefined;
}
