// Week planner logic: start date, events per day (multi-day modes, filters, combining), columns. Pure functions.
import type { ColorValue } from "@homatic/sdk";
import { DAY, addDays, lastDay, startOfDay, dayKey, type Ev } from "./dates.ts";

export type Obj = Record<string, unknown>;
export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
export const str = (v: unknown): string | undefined => (typeof v === "string" && v !== "" ? v : undefined);
export const num = (v: unknown, d: number): number => { const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN; return Number.isFinite(n) ? n : d; };
export const bool = (v: unknown, d: boolean): boolean => (typeof v === "boolean" ? v : v === "true" ? true : v === "false" ? false : d);

const hex2 = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
const NAMED: Record<string, ColorValue> = { red: "#f44336", green: "#4caf50", blue: "#2196f3", orange: "#ff9800", yellow: "#ffeb3b", purple: "#9c27b0", pink: "#e91e63", white: "#ffffff", black: "#000000", grey: "#9e9e9e", gray: "#9e9e9e", teal: "#009688" };
/** CSS colours the SDK can draw (`#hex`, `rgb()`/`rgba()`, a few names); `inherit`, `var()` and others are undefined. */
export const color = (v: unknown): ColorValue | undefined => {
  if (typeof v !== "string") return undefined;
  const t = v.trim().toLowerCase();
  const rgb = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)(?:[\s,/]+([\d.]+%?))?\s*\)$/.exec(t);
  if (rgb) {
    const a = rgb[4] === undefined ? 1 : rgb[4].endsWith("%") ? parseFloat(rgb[4]) / 100 : Number(rgb[4]);
    return `#${hex2(+rgb[1])}${hex2(+rgb[2])}${hex2(+rgb[3])}${a < 1 ? hex2(a * 255) : ""}` as ColorValue;
  }
  const h3 = /^#([0-9a-f]{3})$/.exec(t);
  if (h3) return `#${h3[1][0]}${h3[1][0]}${h3[1][1]}${h3[1][1]}${h3[1][2]}${h3[1][2]}` as ColorValue;
  if (/^#([0-9a-f]{6}|[0-9a-f]{8})$/.test(t)) return t as ColorValue;
  return NAMED[t];
};

export interface Cal { index: number; entity: string; cfg: Obj; color?: ColorValue; sorting: number }
export const calendars = (cfg: Obj): Cal[] => {
  const raw = Array.isArray(cfg.calendars) ? cfg.calendars : [];
  const out: Cal[] = [];
  raw.forEach((c, i) => {
    const o: Obj | undefined = typeof c === "string" ? { entity: c } : isObj(c) ? c : undefined;
    const entity = o && str(o.entity);
    if (o && entity && entity.startsWith("calendar.")) out.push({ index: i, entity, cfg: o, color: color(o.color), sorting: i });
  });
  return out;
};

const WEEKDAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
/** ISO weekday 1 (Monday) to 7 (Sunday). */
export const isoDow = (ms: number): number => ((new Date(ms).getDay() + 6) % 7) + 1;
const toWeekday = (day: number, weekday: number): number => {
  const cur = isoDow(day);
  return cur > weekday ? addDays(day, -(cur - weekday)) : cur < weekday ? addDays(day, -(7 - weekday + cur)) : day;
};
export const startOfMonth = (ms: number): number => { const d = new Date(ms); return new Date(d.getFullYear(), d.getMonth(), 1).getTime(); };
const addMonths = (ms: number, n: number): number => { const d = new Date(ms); return new Date(d.getFullYear(), d.getMonth() + n, 1).getTime(); };

export const isMonth = (days: unknown): boolean => typeof days === "string" && days.trim().toLowerCase() === "month";
export const daysOf = (days: unknown): number => (isMonth(days) ? 30 : Math.max(1, Math.min(62, Math.floor(num(days, 7)))));

export interface View { start: number; end: number; targetMonth: number | null; month: boolean; n: number }
/** The first day, the day after the last one and, in a weekday-aligned month, the month whose days are shown. */
export const viewOf = (cfg: Obj, now: number, offset: number): View => {
  const month = isMonth(cfg.days);
  const n = daysOf(cfg.days);
  const sd = String(cfg.startingDay ?? "today").toLowerCase().trim();
  const weekdayStart = month && WEEKDAYS.includes(sd);
  let start = startOfDay(now);
  if (offset !== 0) start = month ? addMonths(start, offset) : addDays(start, n * offset);
  if (weekdayStart) start = startOfMonth(start);
  if (sd === "yesterday") start = addDays(start, -1);
  else if (sd === "tomorrow") start = addDays(start, 1);
  else if (sd === "month") start = startOfMonth(start);
  else if (WEEKDAYS.includes(sd) && !weekdayStart) start = toWeekday(start, WEEKDAYS.indexOf(sd) + 1);
  const off = Math.floor(num(cfg.startingDayOffset, 0));
  if (off !== 0 && !weekdayStart) start = addDays(start, off);
  if (bool(cfg.hideWeekend, false) && isoDow(start) >= 6) start = addDays(start, 8 - isoDow(start));
  start = startOfDay(start);
  if (weekdayStart) {
    const targetMonth = new Date(addDays(start, 7)).getMonth();
    const first = toWeekday(start, WEEKDAYS.indexOf(sd) + 1);
    const monthEnd = new Date(new Date(start).getFullYear(), new Date(start).getMonth() + 1, 0, 23, 59).getTime();
    let end = first;
    while (end <= monthEnd) end = addDays(end, 7);
    return { start: first, end, targetMonth, month, n };
  }
  const end = month ? startOfMonth(addMonths(start, 1)) : addDays(start, n);
  return { start, end: month && end < start ? addDays(start, 30) : end, targetMonth: null, month, n };
};

export interface Item {
  key: string; summary: string; description?: string; location?: string; start: number; end: number; origStart: number; origEnd: number; fullDay: boolean; multiDay: boolean;
  colors: ColorValue[]; entities: string[]; names: string[]; icon?: string; sorting: number; past: boolean; ongoing: boolean;
}
export interface DayData { date: number; items: Item[]; outside: boolean }

const rx = (p: unknown, flags = ""): RegExp | undefined => { try { return typeof p === "string" && p ? new RegExp(p, flags) : undefined; } catch { return undefined; } };
export const titleOf = (summary: string, cal: Cal, cfg: Obj): string => {
  let s = summary;
  const apply = (pattern: unknown) => { const r = rx(pattern); if (r) s = s.replace(r, ""); };
  apply(cal.cfg.filterText); apply(cfg.filterText);
  for (const src of [cal.cfg.replaceTitleText, cfg.replaceTitleText]) if (isObj(src)) for (const [from, to] of Object.entries(src)) s = s.replace(from, typeof to === "string" ? to : "");
  return s;
};

export const eventsByDay = (events: Ev[], cals: Cal[], cfg: Obj, v: View, now: number, hidden: Set<string>): DayData[] => {
  const mode = str(cfg.multiDayMode) ?? "default";
  const filter = rx(cfg.filter);
  const combine = bool(cfg.combineSimilarEvents, false);
  const hideWeekend = bool(cfg.hideWeekend, false);
  const hideAll = bool(cfg.hideAllDayEvents, false);
  const hidePast = bool(cfg.hidePastEvents, false);
  const map = new Map<number, Map<string, Item>>();
  for (const cal of cals) {
    const calFilter = rx(cal.cfg.filter);
    for (const ev of events) {
      if (ev.calendar !== cal.entity) continue;
      if (cal.cfg.eventTitleField !== undefined && cal.cfg.eventTitleField !== "summary") continue;
      const raw = ev.summary ?? "";
      if ((filter && filter.test(raw)) || (calFilter && calFilter.test(raw))) continue;
      const title = titleOf(raw, cal, cfg);
      const s = startOfDay(ev.start), l = lastDay(ev);
      const multi = l > s;
      const add = (day: number, start: number, end: number, fullDay: boolean) => {
        if ((hideWeekend && isoDow(day) >= 6) || (fullDay && hideAll)) return;
        if (day < v.start || day >= v.end) return;
        const ongoing = start <= now && end > now;
        const past = end < now;
        if (hidePast && past) return;
        const k = combine ? `${start}-${end}-${title}` : `${start}-${end}-${title}-${cal.entity}`;
        const day$ = map.get(day) ?? new Map<string, Item>();
        const found = day$.get(k);
        if (found) {
          found.entities.push(cal.entity); found.colors.push(cal.color ?? "accent");
          const n = str(cal.cfg.name); if (n && !found.names.includes(n)) found.names.push(n);
          found.sorting = Math.min(found.sorting, cal.sorting);
        } else {
          day$.set(k, { key: `${day}:${k}`, summary: title, description: ev.description, location: ev.location, start, end, origStart: ev.start, origEnd: ev.end, fullDay, multiDay: multi, colors: [cal.color ?? "accent"], entities: [cal.entity], names: str(cal.cfg.name) ? [String(cal.cfg.name)] : [], icon: str(cal.cfg.icon), sorting: cal.sorting, past, ongoing });
        }
        map.set(day, day$);
      };
      if (!multi) { add(s, ev.start, ev.end, ev.allDay); continue; }
      if (mode === "single") { add(Math.max(s, v.start), ev.start, ev.end, ev.allDay); continue; }
      for (let d = s; d <= l; d = addDays(d, 1)) {
        if (mode === "multiple") add(d, ev.start, ev.end, ev.allDay);
        else if (ev.allDay) add(d, d, addDays(d, 1) - 1, true);
        else if (d === s) add(d, ev.start, addDays(d, 1) - 1, false);
        else if (d === l) add(d, d, ev.end, false);
        else add(d, d, addDays(d, 1) - 1, true);
      }
    }
  }
  const days: DayData[] = [];
  for (let d = v.start; d < v.end; d = addDays(d, 1)) {
    if (hideWeekend && isoDow(d) >= 6) continue;
    const outside = v.targetMonth !== null && new Date(d).getMonth() !== v.targetMonth;
    const list = outside ? [] : [...(map.get(d)?.values() ?? [])].filter((i) => i.entities.some((e) => !hidden.has(e)));
    for (const i of list) { const keep = i.entities.map((e, k) => [e, i.colors[k]] as const).filter(([e]) => !hidden.has(e)); i.entities = keep.map(([e]) => e); i.colors = keep.map(([, c]) => c); }
    list.sort((a, b) => a.start - b.start || b.sorting - a.sorting || a.summary.localeCompare(b.summary));
    days.push({ date: d, items: list, outside });
  }
  return days;
};

export interface Columns { extraLarge?: number; large?: number; medium?: number; small?: number; extraSmall?: number }
/** Day columns for a card width: the original's container breakpoints (1920 / 1280 / 1024 / 640 points), compact mode shifts the defaults. */
export const columnsFor = (width: number, cols: Columns, compact: boolean): number => {
  const c = (n: number | undefined, d: number) => Math.max(1, Math.floor(n ?? d));
  if (width <= 640) return c(cols.extraSmall, compact ? 2 : 1);
  if (width <= 1024) return c(cols.small, compact ? 4 : 3);
  if (width <= 1280) return c(cols.medium, compact ? 7 : 5);
  if (width <= 1920) return c(cols.large, 7);
  return c(cols.extraLarge, 7);
};
export { DAY, dayKey };
