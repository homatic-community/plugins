// Date helpers for calendar events: local-time days, Intl formatting and a Luxon-style format subset.
import type { CalendarEvent } from "@homatic/sdk";

export const DAY = 86_400_000;

export interface Ev { calendar: string; summary: string; start: number; end: number; allDay: boolean; location?: string; description?: string }

/** `YYYY-MM-DD` as local midnight. */
export const parseDay = (s: string): number => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getTime() : Date.parse(s);
};

export const toEv = (e: CalendarEvent): Ev => ({
  calendar: e.calendar, summary: e.summary ?? "", allDay: e.allDay,
  start: e.allDay ? parseDay(e.start) : Date.parse(e.start),
  end: e.allDay ? parseDay(e.end) : Date.parse(e.end),
  ...(e.location ? { location: e.location } : {}), ...(e.description ? { description: e.description } : {}),
});

export const startOfDay = (ms: number): number => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); };
export const addDays = (ms: number, n: number): number => { const d = new Date(ms); d.setDate(d.getDate() + n); return d.getTime(); };
export const dayDiff = (from: number, to: number): number => Math.round((startOfDay(to) - startOfDay(from)) / DAY);
export const dayKey = (ms: number): string => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

/** The last day (local midnight) an event covers; all-day ends are exclusive, timed events ending at 00:00 too. */
export const lastDay = (e: Ev): number => {
  const end = e.end > e.start ? e.end - 1 : e.end;
  return startOfDay(end);
};

const safe = (locale: string): string => { try { return Intl.DateTimeFormat.supportedLocalesOf([locale]).length ? locale : "en"; } catch { return "en"; } };
export const intl = (locale: string, o: Intl.DateTimeFormatOptions, ms: number): string => new Intl.DateTimeFormat(safe(locale), o).format(new Date(ms));
export const clock = (ms: number, locale: string, h24: boolean): string => intl(locale, { hour: "numeric", minute: "2-digit", hour12: !h24 }, ms);

const pad = (n: number, w = 2) => String(n).padStart(w, "0");
/** A subset of Luxon/Moment style tokens: yyyy yy YYYY YY MMMM MMM MM M dd d DD D EEEE EEE ddd dddd HH H hh h mm m ss s a; 'quoted' text and [quoted]. */
export const formatTokens = (ms: number, pattern: string, locale: string): string => {
  const d = new Date(ms);
  const name = (o: Intl.DateTimeFormatOptions) => intl(locale, o, ms);
  const h12 = d.getHours() % 12 || 12;
  const map: Record<string, string> = {
    yyyy: String(d.getFullYear()), YYYY: String(d.getFullYear()), yy: pad(d.getFullYear() % 100), YY: pad(d.getFullYear() % 100),
    MMMM: name({ month: "long" }), MMM: name({ month: "short" }), MM: pad(d.getMonth() + 1), M: String(d.getMonth() + 1),
    EEEE: name({ weekday: "long" }), dddd: name({ weekday: "long" }), EEE: name({ weekday: "short" }), ddd: name({ weekday: "short" }),
    dd: pad(d.getDate()), DD: pad(d.getDate()), d: String(d.getDate()), D: String(d.getDate()),
    HH: pad(d.getHours()), H: String(d.getHours()), hh: pad(h12), h: String(h12),
    mm: pad(d.getMinutes()), m: String(d.getMinutes()), ss: pad(d.getSeconds()), s: String(d.getSeconds()),
    a: d.getHours() < 12 ? "AM" : "PM", A: d.getHours() < 12 ? "AM" : "PM",
  };
  const re = /'([^']*)'|\[([^\]]*)\]|(yyyy|YYYY|yy|YY|MMMM|MMM|MM|M|EEEE|dddd|EEE|ddd|dd|DD|d|D|HH|H|hh|h|mm|m|ss|s|a|A)/g;
  return pattern.replace(re, (_m, q1: string | undefined, q2: string | undefined, tok: string | undefined) => q1 ?? q2 ?? map[tok ?? ""] ?? "");
};
