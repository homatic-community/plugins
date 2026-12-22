// A formatter for the Luxon tokens week-planner-card configs use (dayFormat, dateFormat, timeFormat, multiDayTimeFormat).
import { intl } from "./dates.ts";

const pad = (n: number, w = 2) => String(n).padStart(w, "0");
export const isoWeekNumber = (ms: number): number => {
  const d = new Date(ms); d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7));
  const w1 = new Date(d.getFullYear(), 0, 4);
  return 1 + Math.round(((d.getTime() - w1.getTime()) / 86_400_000 - 3 + ((w1.getDay() + 6) % 7)) / 7);
};

/** Tokens: yyyy yy, MMMM MMM MM M and LLLL LLL LL L (month), cccc ccc c / EEEE EEE E (weekday), dd d, HH H hh h, mm m, ss s, a, WW W; 'quoted' text. */
export const luxon = (ms: number, fmt: string, locale: string): string => {
  const d = new Date(ms);
  const name = (o: Intl.DateTimeFormatOptions) => intl(locale, o, ms);
  const h12 = d.getHours() % 12 || 12;
  const isoDow = ((d.getDay() + 6) % 7) + 1;
  const map: Record<string, string> = {
    yyyy: String(d.getFullYear()), yy: pad(d.getFullYear() % 100),
    MMMM: name({ month: "long" }), LLLL: name({ month: "long" }), MMM: name({ month: "short" }), LLL: name({ month: "short" }),
    MM: pad(d.getMonth() + 1), LL: pad(d.getMonth() + 1), M: String(d.getMonth() + 1), L: String(d.getMonth() + 1),
    cccc: name({ weekday: "long" }), EEEE: name({ weekday: "long" }), ccc: name({ weekday: "short" }), EEE: name({ weekday: "short" }), c: String(isoDow), E: String(isoDow),
    dd: pad(d.getDate()), d: String(d.getDate()),
    HH: pad(d.getHours()), H: String(d.getHours()), hh: pad(h12), h: String(h12),
    mm: pad(d.getMinutes()), m: String(d.getMinutes()), ss: pad(d.getSeconds()), s: String(d.getSeconds()),
    a: d.getHours() < 12 ? "AM" : "PM", WW: pad(isoWeekNumber(ms)), W: String(isoWeekNumber(ms)),
  };
  const re = /'([^']*)'|(yyyy|yy|MMMM|MMM|MM|M|LLLL|LLL|LL|L|cccc|ccc|c|EEEE|EEE|E|dd|d|HH|H|hh|h|mm|m|ss|s|a|WW|W)/g;
  return fmt.replace(re, (_m, q: string | undefined, tok: string | undefined) => q ?? map[tok ?? ""] ?? "");
};
