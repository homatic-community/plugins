// Atomic Calendar Revive logic: entity entries, the filter pipeline, grouping and texts. Pure functions.
import type { ColorValue } from "@homatic/sdk";
import { DAY, addDays, clock, dayDiff, formatTokens, intl, lastDay, startOfDay, type Ev } from "./dates.ts";
import type { Strings } from "./strings.ts";

export type Obj = Record<string, unknown>;
export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
export const str = (v: unknown): string | undefined => (typeof v === "string" && v !== "" ? v : undefined);
export const num = (v: unknown, d: number): number => { const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN; return Number.isFinite(n) ? n : d; };
export const bool = (v: unknown, d: boolean): boolean => (typeof v === "boolean" ? v : v === "true" ? true : v === "false" ? false : d);
export const px = (v: unknown, d: number): number => {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  const m = typeof v === "string" ? /^\s*(-?\d+(?:\.\d+)?)\s*(px|em|rem|%)?\s*$/.exec(v) : null;
  return m && m[2] !== "%" ? Number(m[1]) * (m[2] === "em" || m[2] === "rem" ? 14 : 1) : d;
};

const hex2 = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
/** CSS colours the SDK can draw: `#hex`, `rgb()`/`rgba()`; theme variables map to tokens; anything else is undefined. */
export const color = (v: unknown, d?: ColorValue): ColorValue | undefined => {
  if (typeof v !== "string") return d;
  const t = v.trim().toLowerCase();
  const rgb = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)(?:[\s,/]+([\d.]+%?))?\s*\)$/.exec(t);
  if (rgb) {
    const a = rgb[4] === undefined ? 1 : rgb[4].endsWith("%") ? parseFloat(rgb[4]) / 100 : Number(rgb[4]);
    return `#${hex2(+rgb[1])}${hex2(+rgb[2])}${hex2(+rgb[3])}${a < 1 ? hex2(a * 255) : ""}` as ColorValue;
  }
  const h3 = /^#([0-9a-f]{3})$/.exec(t);
  if (h3) return `#${h3[1][0]}${h3[1][0]}${h3[1][1]}${h3[1][1]}${h3[1][2]}${h3[1][2]}` as ColorValue;
  if (/^#([0-9a-f]{6}|[0-9a-f]{8})$/.test(t)) return t as ColorValue;
  if (t.includes("secondary-text")) return "secondary";
  if (t.includes("primary-text") || t.includes("text-primary")) return "primary";
  if (t.includes("primary-color") || t.includes("accent-color")) return "accent";
  const names: Record<string, ColorValue> = { red: "#f44336", green: "#4caf50", blue: "#2196f3", orange: "#ff9800", yellow: "#ffeb3b", purple: "#9c27b0", pink: "#e91e63", white: "#ffffff", black: "#000000", grey: "#9e9e9e", gray: "#9e9e9e" };
  return names[t] ?? d;
};

export type Mode = "Event" | "Calendar" | "Planner" | "Inline";
export const MODES: Mode[] = ["Event", "Calendar", "Planner", "Inline"];
export const isMode = (v: unknown): v is Mode => typeof v === "string" && (MODES as string[]).includes(v);

export interface Entry { index: number; id: string; cfg: Obj }
export const entries = (cfg: Obj): Entry[] => {
  const raw = Array.isArray(cfg.entities) ? cfg.entities : cfg.entity !== undefined ? [cfg.entity] : [];
  const out: Entry[] = [];
  raw.forEach((e, i) => {
    const o: Obj | undefined = typeof e === "string" ? { entity: e } : isObj(e) ? e : undefined;
    const id = o && str(o.entity);
    if (o && id && id.startsWith("calendar.")) out.push({ index: i, id, cfg: o });
  });
  return out;
};

export interface Item {
  key: string; en: Entry; ev: Ev; title: string; raw: string; location?: string; description?: string;
  /** Start and end as shown on the day the item sits on (multi-day splits clamp them). */
  start: number; end: number; day: number; part?: { n: number; of: number; first: boolean; last: boolean }; empty?: boolean;
}

const re = (p: unknown): RegExp | undefined => { try { return typeof p === "string" && p ? new RegExp(p, "i") : undefined; } catch { return undefined; } };
export const titleReplace = (title: string, rules: unknown): string => {
  if (!Array.isArray(rules)) return title;
  let out = title;
  for (const r of rules) {
    if (!isObj(r) || typeof r.from !== "string" || r.from === "") continue;
    try { out = out.replace(new RegExp(r.from, "gi"), typeof r.to === "string" ? r.to : ""); } catch { /* invalid pattern: skipped */ }
  }
  return out.trim();
};
const mins = (t: unknown): number | undefined => { const m = typeof t === "string" ? /^(\d{1,2}):(\d{2})$/.exec(t.trim()) : null; return m ? Number(m[1]) * 60 + Number(m[2]) : undefined; };

export interface Win { start: number; days: number }
export interface PipeOpts {
  now: number; win: Win; mode: Mode; maxDays: number; showMultiDay: boolean; showAllDay: boolean; hideDuplicates: boolean; hideFinished: boolean; sortBy: string; allDayBottom: boolean;
  eventTitle?: string; showPastToday?: boolean;
}
export const stripHtml = (s: string): string => s.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").trim();

/** Raw events → display items: per-calendar filters, title rewriting, multi-day splitting, windows, sort. */
export const pipeline = (events: Ev[], ens: Entry[], o: PipeOpts): { items: Item[]; hiddenByWindow: number } => {
  const out: Item[] = [];
  const endLimit = addDays(o.win.start, Math.max(1, o.win.days));
  for (const en of ens) {
    const allow = re(en.cfg.allowlist), block = re(en.cfg.blocklist), allowL = re(en.cfg.allowlistLocation), blockL = re(en.cfg.blocklistLocation);
    const t0 = mins(en.cfg.startTimeFilter), t1 = mins(en.cfg.endTimeFilter);
    const entMax = en.cfg.maxDaysToShow !== undefined ? num(en.cfg.maxDaysToShow, o.maxDays) : undefined;
    const limit = o.mode === "Calendar" || o.mode === "Inline" ? endLimit : entMax !== undefined ? addDays(o.win.start, Math.max(1, entMax)) : endLimit;
    const multi = bool(en.cfg.showMultiDay, o.showMultiDay);
    for (const ev of events) {
      if (ev.calendar !== en.id) continue;
      if (!o.showAllDay && ev.allDay) continue;
      const raw = ev.summary || "";
      if (allow && raw && !allow.test(raw)) continue;
      if (block && raw && block.test(raw)) continue;
      if (allowL && ev.location && !allowL.test(ev.location)) continue;
      if (blockL && ev.location && blockL.test(ev.location)) continue;
      if (t0 !== undefined && t1 !== undefined) {
        const d = new Date(ev.start); const m = d.getHours() * 60 + d.getMinutes();
        if (m < t0 || m > t1) continue;
      }
      const s = startOfDay(ev.start), l = lastDay(ev);
      if (l < o.win.start || s >= limit) continue;
      const title = titleReplace(raw || str(en.cfg.eventTitle) || o.eventTitle || "", en.cfg.titleReplace);
      const base = { en, ev, title, raw, location: ev.location, description: ev.description ? stripHtml(ev.description) : undefined };
      const len = Math.round((l - s) / DAY) + 1;
      if (multi && len > 1 && (o.mode === "Event" || o.mode === "Planner")) {
        for (let k = 0; k < len; k++) {
          const day = addDays(s, k);
          if (day < o.win.start || day >= limit) continue;
          out.push({ ...base, key: `${en.index}:${ev.start}:${raw}:${k}`, start: k === 0 ? ev.start : day, end: k === len - 1 ? ev.end : addDays(day, 1) - 1, day, part: { n: k + 1, of: len, first: k === 0, last: k === len - 1 } });
        }
      } else {
        const day = Math.max(s, o.win.start);
        out.push({ ...base, key: `${en.index}:${ev.start}:${raw}`, start: ev.start, end: ev.end, day });
      }
    }
  }
  let items = out;
  if (o.hideDuplicates) {
    const seen = new Set<string>();
    items = items.filter((i) => { const k = `${i.raw}|${i.start}|${i.end}|${i.day}`; if (seen.has(k)) return false; seen.add(k); return true; });
  }
  if (o.hideFinished) items = items.filter((i) => !finished(i, o.now));
  if (o.mode === "Event" && o.maxDays === 0) items = items.filter((i) => running(i, o.now));
  const rank = (i: Item) => (o.allDayBottom && i.ev.allDay ? 1 : 0);
  if (o.sortBy !== "none") items.sort((a, b) => a.day - b.day || rank(a) - rank(b) || (o.sortBy === "milestone" ? 0 : Number(b.ev.allDay) - Number(a.ev.allDay) || a.start - b.start) || a.start - b.start);
  return { items, hiddenByWindow: 0 };
};

export const running = (i: Item, now: number): boolean => (i.ev.allDay ? i.day <= startOfDay(now) && lastDay(i.ev) >= startOfDay(now) : i.ev.start <= now && i.ev.end > now);
export const finished = (i: Item, now: number): boolean => (i.ev.allDay ? lastDay(i.ev) < startOfDay(now) : i.ev.end < now);

export const groupByDay = (items: Item[]): { day: number; items: Item[] }[] => {
  const map = new Map<number, Item[]>();
  for (const i of items) { const a = map.get(i.day) ?? []; a.push(i); map.set(i.day, a); }
  return [...map.entries()].sort((a, b) => a[0] - b[0]).map(([day, items]) => ({ day, items }));
};

export const emptyDays = (groups: { day: number; items: Item[] }[], start: number, days: number): { day: number; items: Item[] }[] => {
  const have = new Map(groups.map((g) => [g.day, g]));
  const out: { day: number; items: Item[] }[] = [];
  for (let i = 0; i < days; i++) { const d = addDays(start, i); out.push(have.get(d) ?? { day: d, items: [] }); }
  return out;
};

// --- texts ---------------------------------------------------------------------------------------------------------
export interface Fmt { locale: string; h24: boolean; s: Strings; untilText?: string; allDayText?: string }
const dm = (ms: number, f: Fmt) => intl(f.locale, { month: "long", day: "numeric" }, ms);
export const hoursText = (i: Item, now: number, f: Fmt, showEnd: boolean, showAllDayHours: boolean): string => {
  const { ev } = i, s = f.s;
  const all = f.allDayText ?? s.allDay, until = f.untilText ?? s.until;
  const today = startOfDay(now);
  const a = clock(i.start, f.locale, f.h24), b = clock(i.end, f.locale, f.h24);
  if (ev.allDay && !showAllDayHours) return "";
  if (!showEnd) return ev.allDay ? all : a;
  const multi = lastDay(ev) > startOfDay(ev.start);
  if (ev.allDay) return multi && !i.part ? `${all}, ${until.toLowerCase()} ${dm(lastDay(ev), f)}` : all;
  const sd = startOfDay(i.start), ed = startOfDay(i.end - 1);
  if (i.part) {
    if (i.part.first && !i.part.last) return `${a}, ${until.toLowerCase()} ${dm(ev.end, f)} ${clock(ev.end, f.locale, true)}`;
    if (i.part.last) return `${until} ${b}`;
    return all;
  }
  if (sd < today && ed > today) return `${until} ${dm(ev.end, f)}`;
  if (sd < today && ed === today) return `${until} ${b}`;
  if (ed > sd) return `${a}, ${until.toLowerCase()} ${dm(ev.end, f)} ${clock(ev.end, f.locale, true)}`;
  return `${a} - ${b}`;
};

export const relativeText = (start: number, now: number, f: Fmt): string => {
  if (start <= now) return "";
  const diffMin = Math.floor((start - now) / 60_000);
  const r = f.s.rel;
  if (diffMin < 1) return "";
  if ((start - now) / 3_600_000 < 24) {
    if (diffMin < 45) return r.in(r.minute(Math.max(1, diffMin)));
    return r.in(r.hour(Math.max(1, Math.round(diffMin / 60))));
  }
  const d = dayDiff(now, start);
  if (d < 26) return r.in(r.day(d));
  return r.in(r.month(Math.max(1, Math.round(d / 30))));
};
export const remainingText = (end: number, now: number, f: Fmt): string => {
  const m = Math.max(1, Math.round((end - now) / 60_000));
  const r = f.s.rel;
  return m < 45 ? r.minute(m) : m < 60 * 22 ? r.hour(Math.max(1, Math.round(m / 60))) : r.day(Math.max(1, Math.round(m / 1440)));
};

/** Localized dayjs formats used by the card (`LL`, `LT`, ...) plus Luxon-like tokens. */
export const dateFormat = (ms: number, fmt: string, locale: string): string => {
  const loc: Record<string, Intl.DateTimeFormatOptions> = {
    LL: { dateStyle: "long" }, L: { dateStyle: "short" }, LLL: { dateStyle: "long", timeStyle: "short" }, LLLL: { dateStyle: "full", timeStyle: "short" },
  };
  return loc[fmt] ? intl(locale, loc[fmt], ms) : formatTokens(ms, fmt, locale);
};

export const isoWeek = (ms: number): number => {
  const d = new Date(ms); d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7));
  const w1 = new Date(d.getFullYear(), 0, 4);
  return 1 + Math.round(((d.getTime() - w1.getTime()) / DAY - 3 + ((w1.getDay() + 6) % 7)) / 7);
};
export const monthStart = (ms: number): number => { const d = new Date(ms); return new Date(d.getFullYear(), d.getMonth(), 1).getTime(); };
export const addMonths = (ms: number, n: number): number => { const d = new Date(ms); return new Date(d.getFullYear(), d.getMonth() + n, 1).getTime(); };

/** Month grid start (first cell) and number of weeks. */
export const monthGrid = (anchor: number, first: number, alwaysSix: boolean): { start: number; weeks: number } => {
  const m = monthStart(anchor);
  const lead = (new Date(m).getDay() - first + 7) % 7;
  const daysInMonth = new Date(new Date(m).getFullYear(), new Date(m).getMonth() + 1, 0).getDate();
  const weeks = alwaysSix ? 6 : Math.ceil((lead + daysInMonth) / 7);
  return { start: addDays(m, -lead), weeks };
};
export { DAY, addDays, dayDiff, startOfDay, lastDay, intl, clock };
