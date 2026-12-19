// Calendar Card Pro logic: option lookup, per-calendar filters, day placement, countdowns and time text.
import { DAY, addDays, clock, dayDiff, dayKey, formatTokens, intl, lastDay, startOfDay, type Ev } from "./dates.ts";
import type { ColorValue } from "@homatic/sdk";
import type { Strings } from "./strings.ts";

export type Obj = Record<string, unknown>;
export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
export const str = (v: unknown): string | undefined => (typeof v === "string" && v !== "" ? v : undefined);
export const num = (v: unknown, d: number): number => { const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN; return Number.isFinite(n) ? n : d; };
export const bool = (v: unknown, d: boolean): boolean => (typeof v === "boolean" ? v : v === "true" ? true : v === "false" ? false : d);
/** CSS length ("14px", "1.2em", 14) as points; other CSS (var(), %, keywords) falls back. */
export const px = (v: unknown, d: number): number => {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  const m = typeof v === "string" ? /^\s*(-?\d+(?:\.\d+)?)\s*(px|em|rem)?\s*$/.exec(v) : null;
  return m ? Number(m[1]) * (m[2] === "em" || m[2] === "rem" ? 14 : 1) : d;
};
/** A colour the SDK takes: `#rgb`/`#rrggbb`/`#rrggbbaa` or a few CSS names; anything else (var(), color-mix()) is undefined. */
const NAMED: Record<string, ColorValue> = { red: "#f44336", orange: "#ff9800", yellow: "#ffeb3b", green: "#4caf50", blue: "#2196f3", purple: "#9c27b0", pink: "#e91e63", teal: "#009688", cyan: "#00bcd4", grey: "#9e9e9e", gray: "#9e9e9e", black: "#000000", white: "#ffffff", brown: "#795548" };
export const colour = (v: unknown): ColorValue | undefined => {
  if (typeof v !== "string") return undefined;
  const t = v.trim().toLowerCase();
  if (NAMED[t]) return NAMED[t];
  const m = /^#([0-9a-f]{3})$/.exec(t);
  if (m) return `#${m[1][0]}${m[1][0]}${m[1][1]}${m[1][1]}${m[1][2]}${m[1][2]}` as ColorValue;
  return /^#([0-9a-f]{6}|[0-9a-f]{8})$/.test(t) ? (t as ColorValue) : undefined;
};
/** Theme token for the CSS vars the card uses as defaults. */
export const token = (v: unknown, d: "primary" | "secondary" | "accent"): ColorValue => {
  const c = colour(v);
  if (c) return c;
  const s = typeof v === "string" ? v : "";
  if (s.includes("secondary-text")) return "secondary";
  if (s.includes("primary-text")) return "primary";
  if (s.includes("primary-color") || s === "accent") return "accent";
  return d;
};

export type View = "list" | "column" | "grid" | "month";
export const VIEWS: View[] = ["list", "column", "grid", "month"];
const BLOCK: Record<View, string> = { list: "list", column: "column", grid: "time_grid", month: "month" };
/** Column and grid default `split_multiday_events` and `show_empty_days` to true inside their own blocks. */
const VIEW_DEFAULT: Record<string, Partial<Record<View, unknown>>> = {
  show_empty_days: { column: true, grid: true }, split_multiday_events: { column: true },
};
export const makeOpt = (cfg: Obj, view: View) => (key: string, d?: unknown): unknown => {
  const block = cfg[BLOCK[view]];
  if (isObj(block) && block[key] !== undefined) return block[key];
  if (key in VIEW_DEFAULT && VIEW_DEFAULT[key][view] !== undefined) return VIEW_DEFAULT[key][view];
  return cfg[key] !== undefined ? cfg[key] : d;
};
export type Opt = ReturnType<typeof makeOpt>;

export const isView = (v: unknown): v is View => typeof v === "string" && (VIEWS as string[]).includes(v);

// --- start date ------------------------------------------------------------------------------------------------
const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const wd = (s: string): number => WEEKDAYS.findIndex((w) => w === s || w.slice(0, 3) === s);
const moveToWeekday = (day: number, target: number, dir: 1 | -1): number => {
  let d = day;
  for (let i = 0; i < 7 && new Date(d).getDay() !== target; i++) d = addDays(d, dir);
  return d;
};
/** `first`: 0 = Sunday ... 6 = Saturday. Anchors: today, start_of_week, a weekday; offsets: +N, -N, +Nw, -Nw, +mon, -mon; or YYYY-MM-DD. */
export const parseStart = (spec: unknown, now: number, first: number): number => {
  const today = startOfDay(now);
  if (typeof spec !== "string" || !spec.trim()) return today;
  const s = spec.trim().toLowerCase().replace(/\s+/g, "");
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (iso) return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3])).getTime();
  let rest = s, day = today;
  const anchor = /^(today|start_of_week|[a-z]+)/.exec(s);
  if (anchor && !/^[+-]/.test(s)) {
    rest = s.slice(anchor[0].length);
    if (anchor[0] === "start_of_week") day = moveToWeekday(today, first, -1);
    else if (wd(anchor[0]) >= 0) day = moveToWeekday(today, wd(anchor[0]), 1);
  }
  for (const m of rest.matchAll(/([+-])(\d+)(w?)|([+-])([a-z]+)/g)) {
    if (m[2] !== undefined) day = addDays(day, (m[1] === "-" ? -1 : 1) * Number(m[2]) * (m[3] ? 7 : 1));
    else if (wd(m[5]) >= 0) day = moveToWeekday(addDays(day, m[4] === "-" ? -1 : 1), wd(m[5]), m[4] === "-" ? -1 : 1);
  }
  return day;
};

export const firstWeekday = (v: unknown, language: string): number => {
  const s = typeof v === "string" ? v.toLowerCase() : "system";
  const i = WEEKDAYS.indexOf(s);
  if (i >= 0) return i;
  try {
    const info = (new Intl.Locale(language) as unknown as { weekInfo?: { firstDay: number } }).weekInfo ?? (new Intl.Locale(language) as unknown as { getWeekInfo?: () => { firstDay: number } }).getWeekInfo?.();
    if (info) return info.firstDay % 7;
  } catch { /* fall through */ }
  return /^en(-US)?$/i.test(language) ? 0 : 1;
};

export const isoWeek = (ms: number): number => {
  const d = new Date(ms); d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7));
  const w1 = new Date(d.getFullYear(), 0, 4);
  return 1 + Math.round(((d.getTime() - w1.getTime()) / DAY - 3 + ((w1.getDay() + 6) % 7)) / 7);
};
export const usWeek = (ms: number): number => {
  const d = new Date(ms); const jan1 = new Date(d.getFullYear(), 0, 1);
  return Math.floor((Math.round((startOfDay(ms) - jan1.getTime()) / DAY) + jan1.getDay()) / 7) + 1;
};

// --- per-calendar entries ----------------------------------------------------------------------------------------
export interface Entry { index: number; id: string; cfg: Obj }
export const entries = (cfg: Obj): Entry[] => {
  const raw = Array.isArray(cfg.entities) ? cfg.entities : [];
  const out: Entry[] = [];
  raw.forEach((e, i) => {
    const o: Obj | undefined = typeof e === "string" ? { entity: e } : isObj(e) ? e : undefined;
    const id = o && str(o.entity);
    if (o && id && id.startsWith("calendar.")) out.push({ index: i, id, cfg: o });
  });
  return out;
};
export const entryOpt = (en: Entry, opt: Opt, key: string, d?: unknown): unknown => (en.cfg[key] !== undefined ? en.cfg[key] : opt(key, d));

export interface Row { key: string; en: Entry; ev: Ev; title: string; location?: string; description?: string; priv: boolean; dupes: number; accent: ColorValue }

const re = (p: unknown): RegExp | undefined => { try { return typeof p === "string" && p ? new RegExp(p, "i") : undefined; } catch { return undefined; } };
const secs = (t: unknown, d?: number): number | undefined => {
  const m = typeof t === "string" ? /^(\d{1,2}):(\d{2})$/.exec(t.trim()) : null;
  return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 : d;
};
export const stripHtml = (s: string): string => s.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim();
const weekendDay = (ms: number, first: number): boolean => { const d = new Date(ms).getDay(); return d === 0 || d === 6; };

/** Events of one entry after its filters, text replacement and privacy; each as a row. */
export const rowsOf = (events: Ev[], en: Entry, opt: Opt, accentDefault: ColorValue): Row[] => {
  const type = str(entryOpt(en, opt, "event_type", "all")) ?? "all";
  const field = (str(en.cfg.filter_field) ?? "title") as "title" | "location" | "description";
  const allow = re(en.cfg.allowlist), block = re(en.cfg.blocklist);
  const after = secs(en.cfg.starts_after), before = secs(en.cfg.starts_before);
  const rField = (str(en.cfg.replace_field) ?? "title") as "title" | "location" | "description";
  const rPat = en.cfg.replace_pattern !== undefined ? str(en.cfg.replace_pattern) : undefined;
  const rWith = typeof en.cfg.replace_with === "string" ? en.cfg.replace_with : "";
  const hasReplace = rPat !== undefined || en.cfg.replace_with !== undefined;
  const priv = en.cfg.private === true;
  const accent = colour(en.cfg.accent_color) ?? colour(opt("accent_color")) ?? accentDefault;
  const out: Row[] = [];
  for (const ev of events) {
    if (ev.calendar !== en.id) continue;
    if (type === "timed" && ev.allDay) continue;
    if (type === "all_day" && !ev.allDay) continue;
    if (!ev.allDay && (after !== undefined || before !== undefined)) {
      const d = new Date(ev.start); const t = d.getHours() * 3600 + d.getMinutes() * 60;
      const a = after ?? 0, b = before === 0 ? 86_400 : before ?? 86_400;
      if (a <= b ? t < a || t >= b : t < a && t >= b) continue;
    }
    const get = (f: "title" | "location" | "description") => (f === "title" ? ev.summary : f === "location" ? ev.location ?? "" : ev.description ?? "");
    const text = get(field);
    if (allow && !allow.test(text)) continue;
    if (block && block.test(text)) continue;
    let title = ev.summary, location = ev.location, description = ev.description ? stripHtml(ev.description) : undefined;
    if (hasReplace && !priv) {
      const apply = (v: string) => (rPat === undefined ? rWith : v.replace(new RegExp(rPat, "gi"), rWith));
      try {
        if (rField === "title") title = apply(title);
        else if (rField === "location" && location) location = apply(location);
        else if (rField === "description" && description) description = apply(description);
      } catch { /* a broken pattern changes nothing */ }
    }
    if (priv) { title = ""; location = undefined; description = undefined; }
    out.push({ key: `${en.index}:${ev.calendar}:${ev.start}:${ev.summary}`, en, ev, title, location, description, priv, dupes: 0, accent });
  }
  return out;
};

export const dedupe = (rows: Row[], mode: unknown, dupAccent?: ColorValue): Row[] => {
  if (mode !== true && mode !== "true" && mode !== "ignore_location" && mode !== "merge_locations") return rows;
  const seen = new Map<string, Row>();
  const out: Row[] = [];
  for (const r of rows) {
    const k = `${r.ev.summary}|${r.ev.start}|${r.ev.end}|${mode === "true" || mode === true ? r.ev.location ?? "" : ""}`;
    const first = seen.get(k);
    if (!first) { const c = { ...r }; seen.set(k, c); out.push(c); continue; }
    first.dupes++;
    if (dupAccent && first.en.id !== r.en.id) first.accent = dupAccent;
    if (mode === "merge_locations" && r.location && !(first.location ?? "").includes(r.location)) first.location = first.location ? `${first.location}; ${r.location}` : r.location;
  }
  return out;
};

// --- days --------------------------------------------------------------------------------------------------------
export interface Entry2 { row: Row; /** day index inside a split event, 1-based, and the event's length in days */ part?: { n: number; of: number; first: boolean; last: boolean } }
export interface Day { day: number; items: Entry2[] }

export interface PlaceOpts {
  start: number; days: number; now: number; showPast: boolean; paged: boolean; split: (r: Row) => boolean; weekends: (first: number) => number;
  first: number; expires: (r: Row) => number | undefined;
}
export const ended = (r: Row, now: number, expires?: number): boolean => {
  const ev = r.ev;
  if (!ev.allDay) return ev.end <= now;
  const last = lastDay(ev);
  return now >= last + (expires ?? DAY);
};
export const place = (rows: Row[], o: PlaceOpts): Day[] => {
  const days: Day[] = [];
  for (let i = 0; i < o.days; i++) days.push({ day: addDays(o.start, i), items: [] });
  const rangeEnd = days.length ? days[days.length - 1].day : o.start;
  for (const row of rows) {
    const s = startOfDay(row.ev.start), l = lastDay(row.ev);
    if (l < o.start || s > rangeEnd) continue;
    if (!o.showPast && !o.paged && ended(row, o.now, o.expires(row))) continue;
    const dow = row.en.cfg.days_of_week;
    const okDay = (d: number) => dow !== "weekdays" && dow !== "weekends" ? true : (dow === "weekends") === weekendDay(d, o.first);
    if (o.split(row)) {
      const len = dayDiff(s, l) + 1;
      for (const d of days) if (d.day >= s && d.day <= l && okDay(d.day)) d.items.push({ row, part: { n: dayDiff(s, d.day) + 1, of: len, first: d.day === s, last: d.day === l } });
    } else {
      const at = Math.max(s, o.start);
      const d = days.find((x) => x.day === at);
      if (d && okDay(d.day)) d.items.push({ row });
    }
  }
  for (const d of days) d.items.sort((a, b) => Number(b.row.ev.allDay) - Number(a.row.ev.allDay) || a.row.ev.start - b.row.ev.start || a.row.en.index - b.row.en.index);
  return days;
};

// --- text ----------------------------------------------------------------------------------------------------------
export interface Fmt { locale: string; h24: boolean; twoDigit: boolean; s: Strings }
export const timeStr = (ms: number, f: Fmt): string => {
  const t = clock(ms, f.locale, f.h24);
  return f.twoDigit ? t.replace(/^(\d)(?=[:\s])/, "0$1") : t;
};
export const duration = (ev: Ev, s: Strings): string => {
  const mins = Math.round((ev.end - ev.start) / 60_000);
  if (ev.allDay || mins >= 1440) { const d = Math.round(mins / 1440); return s.unit.d(d); }
  const h = Math.floor(mins / 60), m = mins % 60;
  return [h ? s.unit.h(h) : "", m ? s.unit.min(m) : ""].filter(Boolean).join(", ");
};

export interface TimeOpts { showEnd: boolean; showDuration: boolean; singleAllDay: boolean; multiAllDay: boolean; split: boolean }
/** The time row of an event on a day: "All day", "10:00 - 11:30", or the end of a multi-day event. */
export const timeText = (it: Entry2, f: Fmt, o: TimeOpts): string => {
  const { ev } = it.row, s = f.s;
  const date = (ms: number) => intl(f.locale, { month: "short", day: "numeric" }, ms);
  let text: string;
  if (ev.allDay) {
    const multi = lastDay(ev) > startOfDay(ev.start);
    if (it.part) { if (!o.singleAllDay) return ""; text = s.allDay; }
    else if (multi) { if (!o.multiAllDay) return ""; text = `${s.allDay} · ${s.until(date(lastDay(ev)))}`; }
    else { if (!o.singleAllDay) return ""; text = s.allDay; }
  } else {
    const a = timeStr(ev.start, f), b = timeStr(ev.end, f);
    const same = dayDiff(ev.start, ev.end - (ev.end > ev.start ? 1 : 0)) === 0;
    if (it.part && it.part.of > 1) {
      if (it.part.first) text = a;
      else if (it.part.last) text = s.until(b);
      else text = s.allDay;
    } else if (!same) text = `${a} - ${date(ev.end)}, ${b}`;
    else text = o.showEnd && ev.end > ev.start && a !== b ? `${a} - ${b}` : a;
  }
  if (o.showDuration && !(it.part && it.part.of > 1)) { const d = duration(ev, s); if (d) text += ` (${d})`; }
  return text;
};

const span = (ms: number, s: Strings): string => {
  const mins = Math.max(1, Math.round(ms / 60_000));
  if (mins < 60) return s.unit.min(mins);
  const h = Math.floor(mins / 60), m = mins % 60;
  return m ? `${s.unit.h(h)} ${s.unit.min(m)}` : s.unit.h(h);
};

export interface CountOpts { show: boolean; maxDays?: number; allday: boolean; exact: boolean; timeLeft: boolean }
/** Countdown or count-up text, "47 min left" for a running event, or "" when none applies. */
export const countdown = (it: Entry2, now: number, f: Fmt, o: CountOpts): string => {
  const { ev } = it.row, s = f.s;
  if (it.part && it.part.of > 1 && ev.allDay) return "";
  if (!ev.allDay && ev.start <= now && ev.end > now) return o.timeLeft ? s.left(span(ev.end - now, s)) : "";
  if (!o.show) return "";
  if (ev.allDay && !o.allday) return "";
  const from = ev.allDay ? startOfDay(ev.start) : ev.start;
  const d = dayDiff(now, ev.allDay ? from : ev.start);
  const past = ev.allDay ? d < 0 || (d === 0 && ended(it.row, now)) : ev.end <= now;
  const dd = ev.allDay || !past ? d : dayDiff(now, ev.end);
  if (o.maxDays !== undefined && Math.abs(dd) > o.maxDays) return "";
  const wrap = (t: string) => (past ? s.ago(t) : s.inT(t));
  if (!ev.allDay && dd === 0) return wrap(span(Math.abs(past ? now - ev.end : ev.start - now), s));
  if (dd === 0) return s.today;
  if (dd === 1 && !o.exact) return s.tomorrow;
  if (dd === -1 && !o.exact) return s.yesterday;
  const n = Math.abs(dd);
  if (o.exact || n < 30) return wrap(s.unit.d(n));
  if (n < 365) return wrap(s.unit.mo(Math.max(1, Math.round(n / 30))));
  return wrap(s.unit.y(Math.max(1, Math.round(n / 365))));
};

/** Progress of a running event 0..1. */
export const progress = (ev: Ev, now: number): number | undefined => {
  if (ev.allDay) return undefined;
  if (ev.start > now || ev.end <= now || ev.end === ev.start) return undefined;
  return (now - ev.start) / (ev.end - ev.start);
};

export const removeCountry = (loc: string, v: unknown): string => {
  if (v === true) return loc.replace(/,\s*[^,]+$/, "");
  if (typeof v === "string" && v && v !== "false") { try { return loc.replace(new RegExp(`,?\\s*(?:${v})\\s*$`, "i"), ""); } catch { return loc; } }
  return loc;
};

export const monthStart = (ms: number): number => { const d = new Date(ms); return new Date(d.getFullYear(), d.getMonth(), 1).getTime(); };
export const addMonths = (ms: number, n: number): number => { const d = new Date(ms); return new Date(d.getFullYear(), d.getMonth() + n, 1).getTime(); };
export { DAY, addDays, dayDiff, dayKey, formatTokens, intl, lastDay, startOfDay };
