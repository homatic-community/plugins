// Logbook card logic: history points -> entries (state map, hidden states, squashing, minimal duration), texts and dates.
import type { ColorValue, HistoryPoint } from "@homatic/sdk";
import type { Strings } from "./strings.ts";

export type Obj = Record<string, unknown>;
export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
export const str = (v: unknown): string | undefined => (typeof v === "string" && v !== "" ? v : undefined);
export const num = (v: unknown, d: number): number => { const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN; return Number.isFinite(n) ? n : d; };
export const bool = (v: unknown, d: boolean): boolean => (typeof v === "boolean" ? v : v === "true" ? true : v === "false" ? false : d);

const NAMED: Record<string, ColorValue> = { red: "#f44336", green: "#4caf50", blue: "#2196f3", orange: "#ff9800", yellow: "#ffeb3b", purple: "#9c27b0", pink: "#e91e63", white: "#ffffff", black: "#000000", grey: "#9e9e9e", gray: "#9e9e9e", teal: "#009688", cyan: "#00bcd4", amber: "#ffc107" };
/** A colour the SDK draws (`#hex`, `rgb()`, a few names); others (CSS variables) are undefined. */
export const colour = (v: unknown): ColorValue | undefined => {
  if (typeof v !== "string") return undefined;
  const t = v.trim().toLowerCase();
  const rgb = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/.exec(t);
  if (rgb) return `#${[1, 2, 3].map((i) => Math.min(255, Number(rgb[i])).toString(16).padStart(2, "0")).join("")}` as ColorValue;
  const h3 = /^#([0-9a-f]{3})$/.exec(t);
  if (h3) return `#${h3[1][0]}${h3[1][0]}${h3[1][1]}${h3[1][1]}${h3[1][2]}${h3[1][2]}` as ColorValue;
  if (/^#([0-9a-f]{6}|[0-9a-f]{8})$/.test(t)) return t as ColorValue;
  return NAMED[t];
};

/** A pattern with `*` wildcards (the original escapes the rest) as an anchored, case-sensitive RegExp. */
export const wildcard = (p: string): RegExp => new RegExp(`^${p.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*")}$`);

export interface AttrCfg { value: string; label?: string; type?: string; link_label?: string }
export interface StateMap { value: RegExp; label?: string; icon?: string; icon_color?: ColorValue; attrs: { name: string; value: RegExp }[] }
export interface Hidden { state?: RegExp; attr?: { name: string; value: RegExp; hideIfMissing: boolean } }

export const attributesOf = (v: unknown): AttrCfg[] =>
  (Array.isArray(v) ? v : []).map((a) => (typeof a === "string" ? { value: a } : isObj(a) && str(a.value) ? { value: String(a.value), label: str(a.label), type: str(a.type), link_label: str(a.link_label) } : undefined)).filter((a): a is AttrCfg => !!a);
export const stateMapOf = (v: unknown): StateMap[] =>
  (Array.isArray(v) ? v : []).filter(isObj).filter((s) => typeof s.value === "string").map((s) => ({
    value: wildcard(String(s.value)), label: str(s.label), icon: str(s.icon), icon_color: colour(s.icon_color),
    attrs: (Array.isArray(s.attributes) ? s.attributes : []).filter(isObj).filter((a) => str(a.name)).map((a) => ({ name: String(a.name), value: wildcard(String(a.value ?? "*")) })),
  }));
export const hiddenOf = (v: unknown): Hidden[] =>
  (Array.isArray(v) ? v : []).map((h): Hidden | undefined => {
    if (typeof h === "string") return { state: wildcard(h) };
    if (!isObj(h)) return undefined;
    const attr = isObj(h.attribute) && str(h.attribute.name) ? { name: String(h.attribute.name), value: wildcard(String(h.attribute.value ?? "*")), hideIfMissing: h.attribute.hideIfMissing === true } : undefined;
    return { state: typeof h.state === "string" ? wildcard(h.state) : undefined, attr };
  }).filter((h): h is Hidden => !!h);

/** Attribute names the entries need: displayed, matched by hidden states and by state-map entries (at most 3 per entity). */
export const neededAttributes = (attributes: AttrCfg[], hidden: Hidden[], map: StateMap[]): string[] => {
  const names = [...attributes.map((a) => a.value), ...hidden.flatMap((h) => (h.attr ? [h.attr.name] : [])), ...map.flatMap((m) => m.attrs.map((a) => a.name))];
  return [...new Set(names)].slice(0, 3);
};

export interface Entry {
  entity: string; name: string; state: string; label: string; start: number; end: number; duration: number; icon?: string; iconColor?: ColorValue; attrs: Record<string, unknown>;
}
const valueAt = (pts: HistoryPoint[] | undefined, t: number): unknown => {
  if (!pts?.length) return undefined;
  let v: unknown;
  for (const p of pts) { if (p.t > t) break; v = p.a; }
  return v;
};
const test = (r: RegExp, v: unknown): boolean => r.test(typeof v === "string" ? v : v === undefined || v === null ? "" : JSON.stringify(v).replace(/^"|"$/g, ""));

export interface EntryOpts {
  entity: string; name: string; now: number; map: StateMap[]; hidden: Hidden[]; minimalDuration?: number; unit?: string; labelOf: (state: string) => string;
}
/** Entries of one entity: states with start, end and duration; short ones dropped; same or `unknown` states squashed; hidden states removed. */
export const entriesOf = (points: HistoryPoint[], attr: Record<string, HistoryPoint[]>, o: EntryOpts): Entry[] => {
  const raw: Entry[] = points.map((p, i) => ({
    entity: o.entity, name: o.name, state: p.s, label: "", start: p.t, end: points[i + 1]?.t ?? o.now, duration: 0, attrs: Object.fromEntries(Object.entries(attr).map(([k, v]) => [k, valueAt(v, p.t)])),
  }));
  for (const e of raw) e.duration = Math.max(0, e.end - e.start);
  const withMin = o.minimalDuration ? raw.filter((e) => e.duration >= o.minimalDuration! * 1000) : raw;
  const squashed = withMin.reduce<Entry[]>((acc, e) => {
    const prev = acc[acc.length - 1];
    if (!prev || (prev.state !== e.state && e.state !== "unknown")) acc.push({ ...e });
    else { prev.end = e.end; prev.duration += e.duration; }
    return acc;
  }, []);
  const visible = squashed.filter((e) => !o.hidden.some((h) => {
    if (h.attr && !(h.attr.name in e.attrs && e.attrs[h.attr.name] !== undefined && e.attrs[h.attr.name] !== null)) return h.attr.hideIfMissing;
    if (h.state && h.attr) return h.state.test(e.state) && test(h.attr.value, e.attrs[h.attr.name]);
    if (h.attr) return test(h.attr.value, e.attrs[h.attr.name]);
    return h.state ? h.state.test(e.state) : false;
  }));
  for (const e of visible) {
    const m = o.map.find((s) => s.value.test(e.state) && s.attrs.every((a) => test(a.value, e.attrs[a.name])));
    e.label = m?.label ?? o.labelOf(e.state);
    if (m && (m.icon || m.icon_color)) { e.icon = m.icon; e.iconColor = m.icon_color; }
  }
  return visible;
};

// --- text ----------------------------------------------------------------------------------------------------------
const MS: Record<string, number> = { y: 365 * 86_400_000, mo: 30 * 86_400_000, w: 7 * 86_400_000, d: 86_400_000, h: 3_600_000, m: 60_000, s: 1000, ms: 1 };
const ORDER = ["y", "mo", "w", "d", "h", "m", "s", "ms"] as const;
export interface DurationCfg { largest: number | "full"; units: string[]; delimiter?: string; labels?: Partial<Record<"second" | "minute" | "hour" | "day" | "week" | "month", string>> }
export const durationCfg = (cfg: Obj): DurationCfg => {
  const d = isObj(cfg.duration) ? cfg.duration : {};
  const old = isObj(cfg.duration_labels) ? cfg.duration_labels : undefined;
  const labels = isObj(d.labels) ? d.labels : old ? { second: str(old.seconds) ?? str(old.second), minute: str(old.minutes) ?? str(old.minute), hour: str(old.hours) ?? str(old.hour), day: str(old.days) ?? str(old.day) } : undefined;
  return {
    largest: d.largest === "full" ? "full" : Math.max(1, Math.floor(num(d.largest, 1))),
    units: Array.isArray(d.units) ? d.units.filter((u): u is string => typeof u === "string" && u in MS) : ["w", "d", "h", "m", "s"],
    delimiter: typeof d.delimiter === "string" ? d.delimiter : undefined,
    labels: labels as DurationCfg["labels"],
  };
};
/** humanize-duration style: rounded, `largest` units out of `units`; custom labels give `5h`-like short text. */
export const humanize = (ms: number, c: DurationCfg, s: Strings): string => {
  if (!ms) return "";
  const units = ORDER.filter((u) => c.units.includes(u));
  const parts: { u: string; n: number }[] = [];
  let left = ms;
  for (const u of units) {
    const n = Math.floor(left / MS[u]);
    if (n > 0) parts.push({ u, n });
    left -= n * MS[u];
  }
  const smallest = units[units.length - 1] ?? "s";
  const keep = c.largest === "full" ? parts.length : c.largest;
  let shown = parts.slice(0, keep);
  const dropped = parts.slice(keep).reduce((t, p) => t + p.n * MS[p.u], 0) + left;
  if (!shown.length) shown = [{ u: smallest, n: Math.round(ms / MS[smallest]) }];
  else if (dropped >= MS[shown[shown.length - 1].u] / 2) shown[shown.length - 1] = { ...shown[shown.length - 1], n: shown[shown.length - 1].n + 1 };
  const label = (n: number, l: string) => (l.includes("${value}") ? l.replace("${value}", String(n)) : `${n}${l}`);
  const labelKey: Record<string, keyof NonNullable<DurationCfg["labels"]> | undefined> = { s: "second", m: "minute", h: "hour", d: "day", w: "week", mo: "month" };
  const SHORT: Record<string, string> = { y: "y", mo: "mo", w: "w", d: "d", h: "h", m: "m", s: "s", ms: "ms" };
  const text = shown.map(({ u, n }) => (c.labels ? label(n, (labelKey[u] && c.labels[labelKey[u]!]) ?? SHORT[u]) : s.units[u as keyof Strings["units"]](n)));
  return text.join(c.delimiter ?? (c.labels ? " " : ", "));
};

const pad = (n: number, w = 2) => String(n).padStart(w, "0");
const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
/** fecha tokens: YYYY YY MMMM MMM MM M DD D Do dddd ddd HH H hh h mm m ss s SSS A a ZZ, quoted text in [..]. */
export const fecha = (ms: number, fmt: string, locale: string): string => {
  const d = new Date(ms);
  const nm = (o: Intl.DateTimeFormatOptions) => { try { return new Intl.DateTimeFormat(locale, o).format(d); } catch { return new Intl.DateTimeFormat("en", o).format(d); } };
  const h12 = d.getHours() % 12 || 12;
  const off = -d.getTimezoneOffset();
  const map: Record<string, string> = {
    YYYY: String(d.getFullYear()), YY: pad(d.getFullYear() % 100), MMMM: nm({ month: "long" }), MMM: nm({ month: "short" }), MM: pad(d.getMonth() + 1), M: String(d.getMonth() + 1),
    DD: pad(d.getDate()), Do: ordinal(d.getDate()), D: String(d.getDate()), dddd: nm({ weekday: "long" }), ddd: nm({ weekday: "short" }),
    HH: pad(d.getHours()), H: String(d.getHours()), hh: pad(h12), h: String(h12), mm: pad(d.getMinutes()), m: String(d.getMinutes()), ss: pad(d.getSeconds()), s: String(d.getSeconds()),
    SSS: pad(d.getMilliseconds(), 3), A: d.getHours() < 12 ? "AM" : "PM", a: d.getHours() < 12 ? "am" : "pm", ZZ: `${off >= 0 ? "+" : "-"}${pad(Math.floor(Math.abs(off) / 60))}${pad(Math.abs(off) % 60)}`,
  };
  return fmt.replace(/\[([^\]]*)\]|(YYYY|YY|MMMM|MMM|MM|M|DD|Do|D|dddd|ddd|HH|H|hh|h|mm|m|ss|s|SSS|A|a|ZZ)/g, (_m, q: string | undefined, t: string | undefined) => q ?? map[t ?? ""] ?? "");
};
export const relative = (ms: number, now: number, locale: string): string => {
  const diff = ms - now;
  const abs = Math.abs(diff);
  const units: [Intl.RelativeTimeFormatUnit, number][] = [["year", 365 * 86_400_000], ["month", 30 * 86_400_000], ["day", 86_400_000], ["hour", 3_600_000], ["minute", 60_000], ["second", 1000]];
  const [unit, size] = units.find(([, s]) => abs >= s) ?? units[units.length - 1];
  const v = Math.round(diff / size);
  try { return new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(v, unit); } catch { return `${Math.abs(v)} ${unit}${Math.abs(v) === 1 ? "" : "s"} ${v < 0 ? "ago" : "from now"}`; }
};
export const dateText = (ms: number, fmt: string | undefined, now: number, locale: string): string => {
  if (fmt === "relative") return relative(ms, now, locale);
  if (fmt) return fecha(ms, fmt, locale);
  try { return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(ms)); } catch { return new Date(ms).toISOString(); }
};
export const sameDay = (a: number, b: number): boolean => { const x = new Date(a), y = new Date(b); return x.getFullYear() === y.getFullYear() && x.getMonth() === y.getMonth() && x.getDate() === y.getDate(); };

export const prettyState = (state: string, unit?: string): string => {
  const base = /^-?\d+(\.\d+)?$/.test(state) ? state : state.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
  return unit && /^-?\d+(\.\d+)?$/.test(state) ? `${base} ${unit}` : base;
};
