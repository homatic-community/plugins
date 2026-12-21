import type { HistoryPoint } from "@homatic/sdk";
import { boolOf, clamp, colourOf, isObj, numOf, objs, str, type Obj } from "./util.ts";

export const UNITS = ["minute", "hour", "day", "week", "month", "year"] as const;
export type Unit = (typeof UNITS)[number];
export const MAX_HISTORY_HOURS = 31 * 24;

export interface Colors { ok: string; ko: string; half: string; none: string; title?: string; status?: string; icon?: string; ko_icon?: string; tooltip?: string; footer: string }
export interface Cfg {
  entity: string; attribute?: string; ok?: string[]; ko?: string[]; none?: string[];
  icon?: string; ko_icon?: string; none_icon?: string; updateInterval: number;
  titleTemplate: string; averageTemplate: string; statusTemplate: string; severity: number;
  adaptive: { title: boolean; status: boolean; icon: boolean; tooltip: boolean };
  thresholds?: { value: number; color: string }[];
  bar: { height: number; round: number; spacing: number; amount: number };
  color: Colors;
  show: { header: boolean; title: boolean; icon: boolean; status: boolean; timeline: boolean; average: boolean; footer: boolean };
  alias: { ok?: string; ko?: string };
  tooltip: { hour24: boolean; template: string; animation: boolean };
  align: { header: string; iconFirst: boolean; status: string; tooltipFirst: boolean };
  blink?: { effect: string; target: string; speed: number };
  clip: { title: number; status: number };
  duration: { quantity: number; unit: Unit };
  tapAction?: Obj;
}

const strList = (v: unknown): string[] | undefined => (v === undefined || v === null ? undefined : (Array.isArray(v) ? v : [v]).map((x) => String(x)));
const ALIGN = ["left", "right", "center", "spaced"];

export function parseConfig(raw: Obj): Cfg | string {
  const entity = str(raw.entity);
  if (!entity) return "entity";
  const bar = isObj(raw.bar) ? raw.bar : {}, color = isObj(raw.color) ? raw.color : {}, show = isObj(raw.show) ? raw.show : {};
  const alias = isObj(raw.alias) ? raw.alias : {}, tip = isObj(raw.tooltip) ? raw.tooltip : {}, al = isObj(raw.alignment) ? raw.alignment : {};
  const clip = isObj(raw.clip) ? raw.clip : {}, blink = isObj(raw.blink) ? raw.blink : undefined;
  const dur = isObj(raw.duration) ? raw.duration : {};
  const legacyHours = numOf(raw.hours_to_show);
  const unit = UNITS.find((u) => u === dur.unit) ?? (legacyHours !== undefined && !isObj(raw.duration) ? "hour" : "day");
  const quantity = numOf(dur.quantity) ?? (legacyHours !== undefined && !isObj(raw.duration) ? legacyHours : 1);
  const th = objs(raw.color_thresholds).map((t) => ({ value: numOf(t.value), color: colourOf(t.color) })).filter((t): t is { value: number; color: string } => t.value !== undefined && !!t.color);
  const c = (k: string, def: string) => colourOf(color[k]) ?? def;
  return {
    entity, attribute: str(raw.attribute), ok: strList(raw.ok), ko: strList(raw.ko), none: strList(raw.none),
    icon: str(raw.icon), ko_icon: str(raw.ko_icon), none_icon: str(raw.none_icon),
    updateInterval: clamp(numOf(raw.update_interval) ?? 30, 1, 3600),
    titleTemplate: str(raw.title_template) ?? "[[[ return entity.attributes.friendly_name; ]]]",
    averageTemplate: typeof raw.average_template === "string" ? raw.average_template : "[[[ return variables.uptime.toFixed(2); ]]]%",
    statusTemplate: str(raw.status_template) ?? "[[[ return variables.current; ]]]",
    severity: numOf(raw.severity) ?? 100,
    adaptive: { title: boolOf(raw.title_adaptive_color, false), status: boolOf(raw.status_adaptive_color, false), icon: boolOf(raw.icon_adaptive_color, false), tooltip: boolOf(raw.tooltip_adaptive_color, false) },
    thresholds: th.length ? th : undefined,
    bar: { height: clamp(numOf(bar.height) ?? 46, 2, 200), round: clamp(numOf(bar.round) ?? 1, 0, 100), spacing: clamp(numOf(bar.spacing) ?? 4, 0, 100), amount: Math.round(clamp(numOf(bar.amount) ?? 36, 1, 120)) },
    color: { ok: c("ok", "#45c669"), ko: c("ko", "#c66445"), half: c("half", "#c6b145"), none: c("none", "#c9c9c9"), title: colourOf(color.title) ?? "secondary", status: colourOf(color.status) ?? "secondary", icon: colourOf(color.icon), ko_icon: colourOf(color.ko_icon), tooltip: colourOf(color.tooltip) ?? "secondary", footer: c("footer", "#aaaaaa") },
    show: { header: boolOf(show.header, true), title: boolOf(show.title, true), icon: boolOf(show.icon, true), status: boolOf(show.status, true), timeline: boolOf(show.timeline, true), average: boolOf(show.average, true), footer: boolOf(show.footer, true) },
    alias: { ok: str(alias.ok), ko: str(alias.ko) },
    tooltip: { hour24: boolOf(tip.hour24, false), template: typeof tip.template === "string" ? tip.template : "[[[ return variables.from_date ]]] - [[[ return variables.to_date ]]] | [[[ return variables.average ]]]%", animation: boolOf(tip.animation, true) },
    align: { header: ALIGN.includes(String(al.header)) ? String(al.header) : "spaced", iconFirst: boolOf(al.icon_first, false), status: ALIGN.includes(String(al.status)) ? String(al.status) : "spaced", tooltipFirst: boolOf(al.tooltip_first, false) },
    blink: blink && (blink.effect === "fade" || blink.effect === "shadow") ? { effect: blink.effect, target: str(blink.target) ?? "card", speed: clamp(numOf(blink.speed) ?? 1, 0.5, 10) } : undefined,
    clip: { title: numOf(clip.title) ?? 25, status: numOf(clip.status) ?? 25 },
    duration: { quantity: quantity > 0 ? quantity : 0, unit },
    tapAction: isObj(raw.tap_action) ? raw.tap_action : { action: "more-info" },
  };
}

export const durationHours = (d: Cfg["duration"]): number =>
  d.unit === "minute" ? d.quantity / 60 : d.unit === "hour" ? d.quantity : d.unit === "day" ? d.quantity * 24 : d.unit === "week" ? d.quantity * 168 : d.unit === "month" ? d.quantity * 720 : d.quantity * 8640;

/** ok (true), ko (false) or none (undefined) for a state, by the original's rules. */
export function isOk(cfg: Cfg, state: string | undefined): boolean | undefined {
  if (state === undefined) return undefined;
  if (cfg.ok?.includes(state)) return true;
  if (cfg.ko?.includes(state)) return false;
  if (cfg.none?.includes(state)) return undefined;
  if (!cfg.ok && !cfg.ko) {
    if (/^(binary_sensor|switch|input_boolean)\./.test(cfg.entity)) return state === "on" ? true : state === "off" ? false : undefined;
    return undefined;
  }
  if (cfg.ok && cfg.ko) return undefined; // both listed, and neither matched
  return !cfg.ok;
}

export interface Repartition { ok: number; ko: number; none: number }
export interface Period { from: number; to: number }
export interface Point { x: number; y: string | undefined }

export function pointsOf(data: HistoryPoint[] | undefined, attribute: string | undefined): Point[] {
  const out: Point[] = [];
  let last: string | undefined | null = null;
  for (const p of data ?? []) {
    const raw = attribute ? p.a : p.s;
    const y = raw === undefined || raw === null ? undefined : String(raw);
    if (y !== last) { out.push({ x: p.t, y }); last = y; }
  }
  return out;
}

/** The bars' periods, oldest first, ending at `now`. */
export const barPeriods = (cfg: Cfg, now: number): Period[] => {
  const size = (durationHours(cfg.duration) * 3.6e6) / cfg.bar.amount;
  return Array.from({ length: cfg.bar.amount }, (_, i) => { const to = now - (cfg.bar.amount - 1 - i) * size; return { from: to - size + 1, to }; });
};

/** Share of the period spent ok, ko and none, from the state changes (percent). */
export function repartition(cfg: Cfg, points: Point[], period: Period): Repartition {
  const empty = { ok: 0, ko: 0, none: 100 };
  if (!points.length) return empty;
  const first = points.findIndex((p) => p.x >= period.from), last = points.findIndex((p) => p.x > period.to);
  let useful: Point[];
  if (first === -1) useful = [points[points.length - 1]!];
  else if (first === 0 && last === 0) return empty;
  else useful = points.slice(first === 0 ? 0 : first - 1, last === -1 ? points.length : last);
  const total = period.to - period.from;
  let ok = 0, ko = 0;
  useful.forEach((p, i) => {
    const upper = useful[i + 1] ? useful[i + 1]!.x : period.to, lower = Math.max(p.x, period.from);
    const state = isOk(cfg, p.y);
    if (state === true) ok += upper - lower; else if (state === false) ko += upper - lower;
  });
  const okP = clamp((ok / total) * 100, 0, 100), koP = clamp((ko / total) * 100, 0, 100);
  return { ok: okP, ko: koP, none: Math.max(0, 100 - okP - koP) };
}

export function barColor(cfg: Cfg, r: Repartition): string {
  if (r.none >= 100) return cfg.color.none;
  if (!cfg.thresholds) return r.ok >= 100 ? cfg.color.ok : r.ko >= cfg.severity ? cfg.color.ko : cfg.color.half;
  const sorted = [...cfg.thresholds].sort((a, b) => a.value - b.value);
  return sorted.find((t) => t.value >= r.ok)?.color ?? cfg.color.none;
}

export const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max)}...` : text);

export const fromWindow = (hours: number) => Math.min(hours, MAX_HISTORY_HOURS);

/** The footer's text for the oldest end of the timeline. */
export function minimalDate(d: Cfg["duration"], s: { now: string; ago(n: number, unit: Unit): string }): string {
  return d.quantity <= 0 ? s.now : s.ago(d.quantity, d.unit);
}
