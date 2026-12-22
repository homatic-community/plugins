// Trash card logic: events -> items (patterns, filters, grouping, day text). Pure functions, tested directly.
import { addDays, dayDiff, dayKey, formatTokens, intl, startOfDay, clock, type Ev } from "./dates.ts";
import type { ColorValue } from "@homatic/sdk";
import type { Strings } from "./strings.ts";

export type Obj = Record<string, unknown>;
export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
export const str = (v: unknown): string | undefined => (typeof v === "string" && v !== "" ? v : undefined);
export const num = (v: unknown, d: number): number => { const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN; return Number.isFinite(n) ? n : d; };
export const bool = (v: unknown, d: boolean): boolean => (typeof v === "boolean" ? v : d);

export interface Pattern { type: string; label?: string; icon?: string; color?: string; pattern?: string; pattern_exact?: boolean; picture?: string }
export interface Item { ev: Ev; type: string; label: string; icon: string; color: ColorValue; picture?: string }

// Home Assistant's named colours, as the original card resolves them.
export const COLORS: Record<string, ColorValue> = {
  red: "#f44336", pink: "#e91e63", purple: "#926bc7", "deep-purple": "#6e41ab", indigo: "#3f51b5", blue: "#2196f3", "light-blue": "#03a9f4",
  cyan: "#00bcd4", teal: "#009688", green: "#4caf50", "light-green": "#8bc34a", lime: "#cddc39", yellow: "#ffeb3b", amber: "#ffc107",
  orange: "#ff9800", "deep-orange": "#ff6f22", brown: "#795548", "light-grey": "#bdbdbd", grey: "#9e9e9e", "dark-grey": "#606060",
  "blue-grey": "#607d8b", black: "#000000", white: "#ffffff", disabled: "#bdbdbd", primary: "#03a9f4", accent: "#ff9800",
};
export const resolveColor = (c: string | undefined): ColorValue => {
  if (!c) return COLORS.disabled;
  const t = c.trim().toLowerCase();
  if (COLORS[t]) return COLORS[t];
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(t);
  if (hex) return t.length === 4 ? `#${t[1]}${t[1]}${t[2]}${t[2]}${t[3]}${t[3]}` : (t as ColorValue);
  return COLORS.disabled;
};
/** Black or white text for a solid colour. */
export const contrastText = (hex: string): ColorValue => {
  const n = parseInt(hex.slice(1), 16);
  const lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return lum > 0.6 ? "#000000" : "#ffffff";
};

const DEFAULT_ICON = "mdi:trash-can";

export const patterns = (v: unknown): Pattern[] =>
  (Array.isArray(v) ? v : []).filter(isObj).map((p) => ({
    type: str(p.type) ?? "custom", label: str(p.label), icon: str(p.icon), color: str(p.color), pattern: str(p.pattern),
    pattern_exact: p.pattern_exact === true, picture: str(p.picture),
  }));

const matches = (p: Pattern, summary: string): boolean => {
  if (!p.pattern) return false;
  const a = summary.toLowerCase(), b = p.pattern.toLowerCase();
  return p.pattern_exact ? a === b : a.includes(b);
};

/** `hh:mm[:ss]` as seconds since midnight; the original's default is 10:00:00. */
export const dropSeconds = (v: unknown): number => {
  const m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(typeof v === "string" ? v : "10:00:00") ?? /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec("10:00:00")!;
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3] ?? 0);
};

export interface Opts {
  now: number; nextDays: number; location?: string; onlyAllDay: boolean; filterEvents: boolean; dropFrom: number;
  useSummary: boolean; grouping: boolean; patterns: Pattern[];
}

/** The events that are still relevant: not past, inside the horizon, matching location / all-day / pattern filters. */
export const activeEvents = (events: Ev[], o: Opts): Ev[] => {
  const today = startOfDay(o.now);
  const secs = (o.now - today) / 1000;
  const dropAfter = secs >= o.dropFrom;
  const horizon = addDays(today, o.nextDays + 1);
  const trash = o.patterns.filter((p) => p.type !== "others" && p.pattern);
  return events
    .filter((e) => {
      if (o.location && !(e.location ?? "").toLowerCase().includes(o.location.toLowerCase())) return false;
      if (e.start > horizon) return false;
      if (o.onlyAllDay && !e.allDay) return false;
      if (e.allDay) {
        if (e.end <= o.now) return false;
        if (startOfDay(e.start) === today && dropAfter) return false;
      } else if (e.end < o.now) return false;
      if (o.filterEvents && trash.length > 0 && !trash.some((p) => matches(p, e.summary))) return false;
      return true;
    })
    .sort((a, b) => a.start - b.start);
};

export const toItems = (events: Ev[], o: Opts): Item[] => {
  const items: Item[] = [];
  for (const ev of events) {
    const hits = o.patterns.map((p, idx) => ({ p, idx })).filter(({ p }) => matches(p, ev.summary));
    const list = hits.length ? hits : [{ p: o.patterns.find((p) => p.type === "others") ?? ({ type: "others" } as Pattern), idx: 0 }];
    for (const { p, idx } of list) {
      items.push({
        ev, type: p.type === "custom" ? `custom-${idx}` : p.type,
        label: o.useSummary && ev.summary ? ev.summary : (p.label ?? (ev.summary || "unknown")),
        icon: p.icon ?? DEFAULT_ICON, color: resolveColor(p.color), ...(p.picture ? { picture: p.picture } : {}),
      });
    }
  }
  if (!o.grouping) return items;
  const seen = new Set<string>();
  return items.filter((it) => {
    if (seen.has(it.type)) return false;
    if (it.type === "others") { const k = `others:${it.ev.summary}`; if (seen.has(k)) return false; seen.add(k); return true; }
    seen.add(it.type);
    return true;
  });
};

export interface TextOpts { hideTime: boolean; dayStyle: string; dayFormat?: string; locale: string; h24: boolean; now: number; s: Strings }

/** The "when" text of an item: today / tomorrow / date / weekday / counter, with the time range of timed events. */
export const whenText = (it: Item, o: TextOpts): string => {
  const { ev, } = it, { s } = o;
  const timed = !ev.allDay && !o.hideTime;
  const a = clock(ev.start, o.locale, o.h24), b = clock(ev.end, o.locale, o.h24);
  const d = dayDiff(o.now, ev.start);
  const dayLine = (day: string) => (timed ? s.fromTill(day, a, b) : day);
  if (d === 0) return dayLine(s.today);
  if (d === 1) return dayLine(s.tomorrow);
  if (o.dayStyle === "counter") {
    if (d > 0) return timed ? s.between(s.inDays(d), a, b) : s.inDays(d);
    const left = dayDiff(o.now, ev.end);
    return timed ? s.endsAt(s.endsInDays(left), b) : s.endsInDays(left);
  }
  if (o.dayStyle === "weekday") return intl(o.locale, { weekday: "long" }, ev.start);
  const day = o.dayStyle === "custom"
    ? formatTokens(ev.start, o.dayFormat ?? "dd.MM.yyyy", o.locale)
    : intl(o.locale, { weekday: "long", year: "numeric", month: "long", day: "numeric" }, ev.start);
  return timed ? s.between(day, a, b) : day;
};

export { dayKey };
