// A small formatter for Luxon-style format strings and `toLocaleString` option objects, on top of Intl.
// Only what a clock needs; unknown letters are kept as written.

export type FormatSpec = string | Record<string, unknown>;

interface Fields { y: number; mo: number; d: number; h: number; mi: number; s: number; ms: number; wd: number; offsetMin: number }

const pad = (n: number, w = 2) => String(Math.abs(Math.trunc(n))).padStart(w, "0");

/** The wall-clock fields of `ms` in `timeZone` (undefined: the device's zone). */
export function fieldsOf(ms: number, timeZone: string | undefined): Fields {
  const dtf = new Intl.DateTimeFormat("en-US-u-nu-latn-ca-gregory", { timeZone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" });
  const v: Record<string, number> = {};
  for (const p of dtf.formatToParts(new Date(ms))) if (p.type !== "literal") v[p.type] = Number(p.value);
  const y = v.year!, mo = v.month!, d = v.day!, h = v.hour! % 24, mi = v.minute!, s = v.second!;
  const wallAsUtc = Date.UTC(y, mo - 1, d, h, mi, s);
  const real = Math.floor(ms / 1000) * 1000;
  const wd = new Date(Date.UTC(y, mo - 1, d)).getUTCDay();
  return { y, mo, d, h, mi, s, ms: ((ms % 1000) + 1000) % 1000, wd: wd === 0 ? 7 : wd, offsetMin: Math.round((wallAsUtc - real) / 60000) };
}

const ordinalOf = (f: Fields) => Math.round((Date.UTC(f.y, f.mo - 1, f.d) - Date.UTC(f.y, 0, 1)) / 86400000) + 1;
/** ISO week number and week-year. */
function isoWeek(f: Fields): { week: number; year: number } {
  const week = Math.floor((ordinalOf(f) - f.wd + 10) / 7);
  if (week < 1) { const py = f.y - 1; return { week: isoWeeksIn(py), year: py }; }
  if (week > isoWeeksIn(f.y)) return { week: 1, year: f.y + 1 };
  return { week, year: f.y };
}
function isoWeeksIn(y: number): number {
  const p = (x: number) => (x + Math.floor(x / 4) - Math.floor(x / 100) + Math.floor(x / 400)) % 7;
  return p(y) === 4 || p(y - 1) === 3 ? 53 : 52;
}

export interface Ctx { locale: string; timeZone: string | undefined; hour12?: boolean }

const intl = (c: Ctx, o: Intl.DateTimeFormatOptions, ms: number) => new Intl.DateTimeFormat(c.locale, { ...o, timeZone: c.timeZone }).format(new Date(ms));
const named = (c: Ctx, o: Intl.DateTimeFormatOptions, type: string, ms: number) =>
  new Intl.DateTimeFormat(c.locale, { ...o, timeZone: c.timeZone }).formatToParts(new Date(ms)).find((p) => p.type === type)?.value ?? "";

const DATE_NUM: Intl.DateTimeFormatOptions = { year: "numeric", month: "numeric", day: "numeric" };
const DATE_MED: Intl.DateTimeFormatOptions = { year: "numeric", month: "short", day: "numeric" };
const DATE_FULL: Intl.DateTimeFormatOptions = { year: "numeric", month: "long", day: "numeric" };
const DATE_HUGE: Intl.DateTimeFormatOptions = { year: "numeric", month: "long", day: "numeric", weekday: "long" };
const T_SHORT: Intl.DateTimeFormatOptions = { hour: "numeric", minute: "2-digit" };
const T_SEC: Intl.DateTimeFormatOptions = { ...T_SHORT, second: "2-digit" };
const MACROS: Record<string, Intl.DateTimeFormatOptions> = {
  D: DATE_NUM, DD: DATE_MED, DDD: DATE_FULL, DDDD: DATE_HUGE,
  t: T_SHORT, tt: T_SEC, ttt: { ...T_SEC, timeZoneName: "short" }, tttt: { ...T_SEC, timeZoneName: "long" },
  T: { ...T_SHORT, hourCycle: "h23" }, TT: { ...T_SEC, hourCycle: "h23" }, TTT: { ...T_SEC, hourCycle: "h23", timeZoneName: "short" }, TTTT: { ...T_SEC, hourCycle: "h23", timeZoneName: "long" },
  f: { ...DATE_NUM, ...T_SHORT }, ff: { ...DATE_MED, ...T_SHORT }, fff: { ...DATE_FULL, ...T_SHORT, timeZoneName: "short" }, ffff: { ...DATE_HUGE, ...T_SHORT, timeZoneName: "long" },
  F: { ...DATE_NUM, ...T_SEC }, FF: { ...DATE_MED, ...T_SEC }, FFF: { ...DATE_FULL, ...T_SEC, timeZoneName: "short" }, FFFF: { ...DATE_HUGE, ...T_SEC, timeZoneName: "long" },
};

function offsetText(min: number, style: "narrow" | "short" | "techie"): string {
  const sign = min >= 0 ? "+" : "-";
  const a = Math.abs(min), h = Math.floor(a / 60), m = a % 60;
  if (style === "techie") return `${sign}${pad(h)}${pad(m)}`;
  if (style === "short") return `${sign}${pad(h)}:${pad(m)}`;
  return m ? `${sign}${h}:${pad(m)}` : `${sign}${h}`;
}

function token(t: string, f: Fields, ms: number, c: Ctx): string | undefined {
  const c0 = t[0]!, n = t.length;
  const h12 = f.h % 12 === 0 ? 12 : f.h % 12;
  switch (c0) {
    case "S": return n === 1 ? String(f.ms) : pad(f.ms, 3);
    case "u": return n === 1 ? String(Math.floor(f.ms / 100)) : n === 2 ? pad(Math.floor(f.ms / 10)) : pad(f.ms, 3);
    case "s": return n === 1 ? String(f.s) : n === 2 ? pad(f.s) : undefined;
    case "m": return n === 1 ? String(f.mi) : n === 2 ? pad(f.mi) : undefined;
    case "h": return n === 1 ? String(h12) : n === 2 ? pad(h12) : undefined;
    case "H": return n === 1 ? String(f.h) : n === 2 ? pad(f.h) : undefined;
    case "Z": return n === 1 ? offsetText(f.offsetMin, "narrow") : n === 2 ? offsetText(f.offsetMin, "short") : n === 3 ? offsetText(f.offsetMin, "techie") : n === 4 ? named(c, { timeZoneName: "short" }, "timeZoneName", ms) : n === 5 ? named(c, { timeZoneName: "long" }, "timeZoneName", ms) : undefined;
    case "z": return n === 1 ? (c.timeZone ?? new Intl.DateTimeFormat().resolvedOptions().timeZone) : undefined;
    case "a": return n === 1 ? named(c, { hour: "numeric", hour12: true }, "dayPeriod", ms) : undefined;
    case "d": return n === 1 ? String(f.d) : n === 2 ? pad(f.d) : undefined;
    case "c": case "E":
      if (n === 1) return String(f.wd);
      if (n === 2) return pad(f.wd);
      return named(c, { weekday: n === 3 ? "short" : n === 4 ? "long" : "narrow" }, "weekday", ms);
    case "L": case "M":
      if (n === 1) return String(f.mo);
      if (n === 2) return pad(f.mo);
      return named(c, { month: n === 3 ? "short" : n === 4 ? "long" : "narrow" }, "month", ms);
    case "y": return n === 1 ? String(f.y) : n === 2 ? pad(f.y % 100) : n === 4 ? pad(f.y, 4) : n === 6 ? pad(f.y, 6) : undefined;
    case "G": return n <= 3 ? named(c, { era: "short" }, "era", ms) : n === 4 ? named(c, { era: "long" }, "era", ms) : named(c, { era: "narrow" }, "era", ms);
    case "k": { const y = isoWeek(f).year; return n === 2 ? pad(y % 100) : n === 4 ? pad(y, 4) : n === 1 ? String(y) : undefined; }
    case "W": return n === 1 ? String(isoWeek(f).week) : n === 2 ? pad(isoWeek(f).week) : undefined;
    case "o": return n === 1 ? String(ordinalOf(f)) : n === 3 ? pad(ordinalOf(f), 3) : undefined;
    case "q": { const q = Math.ceil(f.mo / 3); return n === 1 ? String(q) : n === 2 ? pad(q) : undefined; }
    case "X": return n === 1 ? String(Math.floor(ms / 1000)) : undefined;
    case "x": return n === 1 ? String(ms) : undefined;
    default: return undefined;
  }
}

/** Luxon `toFormat`: letters are tokens, `'...'` is literal text. */
export function formatTokens(fmt: string, ms: number, c: Ctx): string {
  const f = fieldsOf(ms, c.timeZone);
  let out = "";
  for (let i = 0; i < fmt.length;) {
    const ch = fmt[i]!;
    if (ch === "'") {
      let j = i + 1, lit = "";
      while (j < fmt.length && fmt[j] !== "'") lit += fmt[j++];
      out += i + 1 === j ? "'" : lit;
      i = j + 1;
      continue;
    }
    if (!/[A-Za-z]/.test(ch)) { out += ch; i++; continue; }
    let j = i;
    while (j < fmt.length && fmt[j] === ch) j++;
    const run = fmt.slice(i, j);
    // The longest token the letter run can be split into: macros and the plain tokens are tried whole first.
    const rendered = MACROS[run] ? intl(c, MACROS[run]!, ms) : token(run, f, ms, c);
    if (rendered !== undefined) { out += rendered; i = j; continue; }
    // Unknown width: format it letter by letter as the shortest valid token.
    let k = run.length;
    let done = false;
    for (; k > 0; k--) {
      const part = MACROS[run.slice(0, k)] ? intl(c, MACROS[run.slice(0, k)]!, ms) : token(run.slice(0, k), f, ms, c);
      if (part !== undefined) { out += part; i += k; done = true; break; }
    }
    if (!done) { out += ch; i++; }
  }
  return out;
}

const OPTION_KEYS = new Set(["localeMatcher", "weekday", "era", "year", "month", "day", "dayPeriod", "hour", "minute", "second", "fractionalSecondDigits", "timeZoneName", "formatMatcher", "hour12", "hourCycle", "dateStyle", "timeStyle", "calendar", "numberingSystem"]);

/** `toLocaleString(options)`: the object goes to Intl.DateTimeFormat with the card's locale and zone. */
export function formatOptions(o: Record<string, unknown>, ms: number, c: Ctx): string {
  const opts: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(o)) if (OPTION_KEYS.has(k) && (typeof v === "string" || typeof v === "number" || typeof v === "boolean")) opts[k] = v;
  const hasClockStyle = "hour12" in opts || "hourCycle" in opts;
  if (!hasClockStyle && c.hour12 !== undefined && ("hour" in opts || "timeStyle" in opts)) opts.hour12 = c.hour12;
  return new Intl.DateTimeFormat(c.locale, { ...(opts as Intl.DateTimeFormatOptions), timeZone: c.timeZone }).format(new Date(ms));
}

export const format = (spec: FormatSpec, ms: number, c: Ctx): string => (typeof spec === "string" ? formatTokens(spec, ms, c) : formatOptions(spec, ms, c));

export const DEFAULT_FIRST: FormatSpec = { hour: "2-digit", minute: "2-digit" };
export const DEFAULT_SECOND: FormatSpec = { weekday: "short", day: "2-digit", month: "short" };
