import { HStack, Icon, Modal, Pressable, Progress, ScrollView, Spacer, Text, VStack, useAction, useCalendarEvents, useConfig, useForecast, useLayout, useLocale, useNow, useTemplate } from "@homatic/sdk";
import type { ColorValue, ForecastItem, JSONValue } from "@homatic/sdk";
import { useEffect, useRef, useState } from "react";
import type { ReactElement } from "react";
import { startOfDay, toEv, type Ev } from "./dates.ts";
import {
  DAY, addDays, addMonths, bool, colour, countdown, dayDiff, dedupe, entries, entryOpt, firstWeekday, intl, isObj, isView, isoWeek, makeOpt, monthStart, num, parseStart, place,
  progress, px, removeCountry, rowsOf, str, timeStr, timeText, token, usWeek, VIEWS, type Day, type Entry, type Entry2, type Fmt, type Obj, type Opt, type Row, type View,
} from "./model.ts";
import { strings, type Strings } from "./strings.ts";

const NODE_BUDGET = 400;
const WEATHER_ICON: Record<string, string> = { "clear-night": "mdi:weather-night", sunny: "mdi:weather-sunny", cloudy: "mdi:weather-cloudy", partlycloudy: "mdi:weather-partly-cloudy", rainy: "mdi:weather-rainy", pouring: "mdi:weather-pouring", snowy: "mdi:weather-snowy", fog: "mdi:weather-fog", lightning: "mdi:weather-lightning", "lightning-rainy": "mdi:weather-lightning-rainy", windy: "mdi:weather-windy", hail: "mdi:weather-hail", exceptional: "mdi:alert-outline" };

interface Ctx { cfg: Obj; opt: Opt; s: Strings; f: Fmt; now: number; today: number; first: number; width: number; paged: boolean; forecast: Map<number, ForecastItem> }

const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
const todayAccent = (c: Ctx) => token(c.opt("today_indicator_color"), "accent");

// --- pieces -------------------------------------------------------------------------------------------------------
function Label({ en, size, color }: { en: Entry; size: number; color: ColorValue }) {
  const label = Array.isArray(en.cfg.label) ? en.cfg.label : en.cfg.label !== undefined ? [en.cfg.label] : [];
  const type = str(en.cfg.label_type);
  if (type === "none") return null;
  return <>{label.filter((l): l is string => typeof l === "string" && l !== "").slice(0, 3).map((l, i) => {
    const icon = type === "icon" || (type !== "text" && /^mdi:/.test(l));
    return icon ? <Icon key={i} name={l} size={size} color={colour(en.cfg.label_icon_color) ?? color} />
      : /^(\/local\/|https?:)/.test(l) && type !== "text" ? null : <Text key={i} size={size}>{l}</Text>;
  })}</>;
}

function DateColumn({ day, c, past, today, weather }: { day: number; c: Ctx; past: boolean; today: boolean; weather?: ForecastItem }) {
  const { opt, f } = c;
  const weekend = [0, 6].includes(new Date(day).getDay());
  const pick = (base: string, d: "primary" | "secondary"): ColorValue => {
    const keys = today ? [`today_${base}_color`, `weekend_${base}_color`, `${base}_color`] : weekend ? [`weekend_${base}_color`, `${base}_color`] : [`${base}_color`];
    for (const k of keys) { const v = opt(k); if (v !== undefined) return token(v, d); }
    return d;
  };
  const scale = today ? num(opt("today_date_scale"), 1) : past ? num(opt("past_date_scale"), 1) : 1;
  const weight = (past ? opt("past_date_font_weight") : today ? opt("today_date_font_weight") : undefined);
  const w = weight === "bold" || (typeof weight === "number" && weight >= 700) ? "bold" : weight === "medium" || weight === 500 ? "medium" : undefined;
  const indicator = opt("today_indicator", "tile");
  const tile = today && indicator !== false && indicator !== "false" && indicator !== "none" && (indicator === "tile" || indicator === true);
  const dot = today && (indicator === "dot" || indicator === "pulse" || indicator === "glow");
  const acc = todayAccent(c);
  const dotSize = clamp(px(opt("today_indicator_size"), 6), 3, 16);
  const wf = px(opt("weekday_font_size"), 12) * scale, df = px(opt("day_font_size"), 22) * scale, mf = px(opt("month_font_size"), 11) * scale;
  return (
    <VStack spacing={1} align="center" width={48} padding={4} opacity={past ? clamp(num(opt("past_date_opacity"), 100), 0, 100) / 100 : 1}
      {...(tile ? { background: acc, backgroundOpacity: 0.18, cornerRadius: 8 } : {})}>
      <Text size={clamp(wf, 8, 24)} weight={w ?? "medium"} color={pick("weekday", "secondary")}>{intl(f.locale, { weekday: "short" }, day)}</Text>
      <HStack spacing={2} align="center">
        {dot ? <VStack width={dotSize} height={dotSize} cornerRadius={dotSize / 2} background={acc} backgroundOpacity={1} /> : null}
        <Text size={clamp(df, 12, 40)} weight={w ?? "bold"} color={pick("day", "primary")}>{String(new Date(day).getDate())}</Text>
      </HStack>
      {bool(opt("show_month", true), true) ? <Text size={clamp(mf, 8, 20)} color={pick("month", "secondary")}>{intl(f.locale, { month: "short" }, day)}</Text> : null}
      {weather ? <HStack spacing={2} align="center"><Icon name={WEATHER_ICON[weather.condition ?? ""] ?? "mdi:weather-cloudy"} size={14} color="secondary" />
        <Text size={10} color="secondary">{`${Math.round(weather.temperature ?? 0)}°`}</Text></HStack> : null}
    </VStack>
  );
}

function EventBody({ it, c }: { it: Entry2; c: Ctx }) {
  const { opt, s, f, now } = c;
  const en = it.row.en;
  const o = (k: string, d?: unknown) => entryOpt(en, opt, k, d);
  const scale = clamp(num(en.cfg.text_scale, 1), 0.5, 3);
  const ev = it.row.ev;
  const accent = it.row.accent;
  const ended = !ev.allDay ? ev.end <= now : false;
  const dim = ended && !c.paged ? clamp(num(opt("past_event_opacity"), 60), 0, 100) / 100 : 1;
  const running = !ev.allDay && ev.start <= now && ev.end > now;
  const nowMark = running && bool(opt("show_now_indicator", true), true) && !it.part;
  const nowColor = colour(opt("now_color")) ?? "#34d399";
  const showTime = bool(o("show_time", true), true);
  const timeOpts = { showEnd: bool(opt("show_end_time", true), true), showDuration: bool(opt("show_duration", false), false), singleAllDay: bool(opt("show_single_allday_time", true), true), multiAllDay: bool(opt("show_multiday_allday_time", true), true), split: false };
  const t = showTime ? timeText(it, f, timeOpts) : "";
  const cdMode = o("show_countdown", false);
  const cd = countdown(it, now, f, {
    show: cdMode === true || cdMode === "once_per_day", maxDays: o("countdown_max_days") === undefined ? undefined : num(o("countdown_max_days"), 0), allday: bool(o("show_countdown_allday", true), true),
    exact: bool(o("countdown_exact_days", false), false), timeLeft: bool(o("show_time_left", false), false),
  });
  const timeLine = [nowMark ? `${s.now} · ${t}` : t, cd].filter(Boolean).join(" · ");
  const rawLoc = it.row.location;
  const showLoc = bool(o("show_location", true), true) && (!ev.allDay || bool(opt("show_location_allday", true), true));
  const loc = showLoc && rawLoc ? removeCountry(rawLoc, opt("remove_location_country")) : undefined;
  const desc = bool(o("show_description", false), false) && (!ev.allDay || bool(opt("show_description_allday", true), true)) ? it.row.description : undefined;
  const title = it.row.priv ? s.private : it.row.title || s.private;
  const tf = px(opt("event_font_size"), 14) * scale, sf = px(opt("time_font_size"), 12) * scale;
  const lines = (n: unknown) => { const v = num(n, 0); return v > 0 ? clamp(v, 1, 10) : undefined; };
  const titleColor = opt("event_color") === "accent" ? accent : colour(en.cfg.color) ?? token(opt("event_color"), "primary");
  const sub = (k: string): ColorValue => (opt(k) === "accent" ? accent : token(opt(k), "secondary"));
  const prog = bool(opt("show_progress_bar", false), false) ? progress(ev, now) : undefined;
  const dayCounter = bool(opt("show_progress_bar", false), false) && it.part && it.part.of > 1 ? s.dayOf(it.part.n, it.part.of) : "";
  const badge = opt("allday_badge", "off");
  const badgeOn = ev.allDay && badge === "title";
  return (
    <VStack spacing={1} align="leading" fillWidth opacity={dim}>
      <HStack spacing={4} align="center">
        <Label en={en} size={clamp(tf, 8, 40)} color={accent} />
        <Text size={clamp(tf, 8, 40)} weight="semibold" color={titleColor} lineLimit={lines(opt("title_max_lines")) ?? (opt("scroll_long_titles") === true ? 1 : undefined)}
          {...(badgeOn ? { background: accent, backgroundOpacity: 0.2, cornerRadius: 6, padding: 2 } : {})}>{title}</Text>
        {opt("time_position") === "title" && timeLine ? <Text size={clamp(sf, 8, 40)} color={nowMark ? nowColor : sub("time_color")}>{timeLine}</Text> : null}
      </HStack>
      {timeLine && opt("time_position") !== "title" ? <Text size={clamp(sf, 8, 40)} color={nowMark ? nowColor : sub("time_color")} lineLimit={lines(opt("time_max_lines"))}>{timeLine}</Text> : null}
      {dayCounter ? <Text size={clamp(sf, 8, 40)} color={sub("time_color")}>{dayCounter}</Text> : null}
      {prog !== undefined ? <Progress value={prog} color={opt("progress_bar_color") === "accent" ? accent : token(opt("progress_bar_color"), "secondary")} thickness={clamp(px(opt("progress_bar_height"), 6), 2, 16)} /> : null}
      {loc ? <HStack spacing={3} align="top"><Icon name={str(en.cfg.location_icon) ?? "mdi:map-marker-outline"} size={clamp(px(opt("location_icon_size"), 14) * scale, 8, 32)} color={sub("location_color")} />
        <Text size={clamp(px(opt("location_font_size"), 12) * scale, 8, 40)} color={sub("location_color")} lineLimit={lines(opt("location_max_lines"))}>{loc}</Text></HStack> : null}
      {desc ? <HStack spacing={3} align="top"><Icon name="mdi:text" size={clamp(px(opt("description_icon_size"), 14) * scale, 8, 32)} color={sub("description_color")} />
        <Text size={clamp(px(opt("description_font_size"), 12) * scale, 8, 40)} color={sub("description_color")} lineLimit={lines(opt("description_max_lines")) ?? 3}>{desc}</Text></HStack> : null}
    </VStack>
  );
}

function EventRow({ it, c, onTap, onHold }: { it: Entry2; c: Ctx; onTap: (r: Row) => void; onHold: (r: Row) => void }) {
  const bgOpacity = clamp(num(c.opt("event_background_opacity"), 0), 0, 100) / 100;
  const vw = c.opt("vertical_line_width");
  const line = vw === "none" ? 0 : clamp(vw === "thin" ? 1 : vw === "medium" ? 3 : vw === "thick" ? 5 : px(vw, 2), 0, 8);
  const gapped = px(c.opt("event_gap"), 0) > 0;
  const accent = it.row.accent;
  return (
    <Pressable onPress={() => onTap(it.row)} onLongPress={() => onHold(it.row)} accessibilityLabel={it.row.title}>
      <HStack spacing={6} align="top" fillWidth padding={clamp(px(c.opt("event_spacing"), 4) / 2, 0, 16)} {...(bgOpacity > 0 || gapped ? { background: accent, backgroundOpacity: bgOpacity > 0 ? bgOpacity : 0.06, cornerRadius: 8 } : {})}>
        {line > 0 ? <VStack width={line} fillHeight background={accent} backgroundOpacity={1} cornerRadius={line / 2} /> : null}
        <EventBody it={it} c={c} />
      </HStack>
    </Pressable>
  );
}

// --- layouts ------------------------------------------------------------------------------------------------------
interface Handlers { onTap: (r: Row) => void; onHold: (r: Row) => void; onDay: (day: number) => void }

function Empty({ c, text }: { c: Ctx; text?: string }) {
  const custom = str(c.opt("empty_day_text"));
  return <Text size={13} color={token(c.opt("empty_day_color"), "secondary")} opacity={0.6}>{custom ?? text ?? c.s.empty}</Text>;
}

function ListView({ days, c, h, limitEvents, completeDays }: { days: Day[]; c: Ctx; h: Handlers; limitEvents?: number; completeDays: boolean }) {
  const { opt, s, now, today } = c;
  const weekNums = opt("show_week_numbers");
  const showWeek = weekNums === "iso" || weekNums === "us" || weekNums === "simple" || weekNums === true;
  const sepW = px(opt("day_separator_width"), 0);
  const sepColor = token(opt("day_separator_color"), "secondary");
  const monthLabel = bool(opt("month_separator_label", false), false);
  let events = 0, nodes = 0, hidden = 0;
  const out: ReactElement[] = [];
  let prevMonth = -1;
  for (const d of days) {
    const count = d.items.length;
    if (limitEvents !== undefined && events >= limitEvents && !(completeDays && events > 0 && false)) { hidden += count; continue; }
    const cost = 8 + count * 14;
    if (nodes + cost > NODE_BUDGET) { hidden += count; continue; }
    nodes += cost;
    let items = d.items;
    if (limitEvents !== undefined) {
      const room = completeDays && events < limitEvents ? items.length : Math.max(0, limitEvents - events);
      hidden += items.length - Math.min(room, items.length);
      items = items.slice(0, room);
    }
    events += items.length;
    const month = new Date(d.day).getMonth();
    const past = d.day < today;
    if (monthLabel && month !== prevMonth && prevMonth !== -1) out.push(<Text key={`m${d.day}`} size={px(opt("month_separator_label_font_size"), 12)} color={token(opt("month_separator_label_color"), "secondary")} weight="semibold">{intl(c.f.locale, { month: "long", year: "numeric" }, d.day)}</Text>);
    prevMonth = month;
    const wn = showWeek && (new Date(d.day).getDay() === c.first || d === days[0]) ? (weekNums === "us" ? usWeek(d.day) : isoWeek(d.day)) : undefined;
    out.push(
      <VStack key={d.day} spacing={4} align="leading" fillWidth>
        {sepW > 0 && out.length ? <VStack height={sepW} fillWidth background={sepColor} backgroundOpacity={0.5} /> : null}
        {wn !== undefined && (bool(opt("show_current_week_number", true), true) || dayDiff(today, d.day) > 6 || dayDiff(today, d.day) < -(new Date(today).getDay())) ? <Text size={px(opt("week_number_font_size"), 11)} color={token(opt("week_number_color"), "secondary")}>{`${s.week}${wn}`}</Text> : null}
        <HStack spacing={8} align={opt("date_vertical_alignment") === "top" ? "top" : opt("date_vertical_alignment") === "bottom" ? "bottom" : "center"} fillWidth>
          <Pressable onPress={() => h.onDay(d.day)} accessibilityLabel={intl(c.f.locale, { dateStyle: "full" }, d.day)}>
            <DateColumn day={d.day} c={c} past={past} today={d.day === today} weather={c.forecast.get(d.day)} />
          </Pressable>
          <VStack spacing={clamp(px(opt("event_gap"), 0), 0, 32)} align="leading" fillWidth>
            {items.length ? items.map((it, i) => <EventRow key={`${it.row.key}#${i}`} it={it} c={c} onTap={h.onTap} onHold={h.onHold} />) : <Empty c={c} />}
          </VStack>
        </HStack>
      </VStack>,
    );
  }
  void now;
  return <VStack spacing={px(opt("day_spacing"), 10)} align="leading" fillWidth>{out}{hidden > 0 ? <Text size={12} color="secondary">{s.more(hidden)}</Text> : null}</VStack>;
}

function ColumnView({ days, c, h, cols, scroll }: { days: Day[]; c: Ctx; h: Handlers; cols: number; scroll: boolean }) {
  const { opt, today } = c;
  const minW = num(opt("min_day_width"), 140);
  const colW = scroll ? minW : Math.floor((c.width - (cols - 1) * 6) / cols);
  const shown = days.slice(0, scroll ? days.length : cols);
  const per = Math.max(1, Math.floor(NODE_BUDGET / Math.max(1, shown.length) / 14));
  const columns = shown.map((d) => (
    <VStack key={d.day} spacing={px(opt("day_header_gap"), 6)} align="leading" width={colW}>
      <Pressable onPress={() => h.onDay(d.day)} accessibilityLabel={intl(c.f.locale, { dateStyle: "full" }, d.day)}>
        <DateColumn day={d.day} c={c} past={d.day < today} today={d.day === today} weather={c.forecast.get(d.day)} />
      </Pressable>
      <VStack spacing={clamp(px(opt("event_gap"), 0), 0, 32)} align="leading" fillWidth>
        {d.items.slice(0, per).map((it, i) => <EventRow key={`${it.row.key}#${i}`} it={it} c={c} onTap={h.onTap} onHold={h.onHold} />)}
        {d.items.length === 0 && bool(opt("show_empty_days", true), true) ? <Empty c={c} text="–" /> : null}
        {d.items.length > per ? <Text size={11} color="secondary">{c.s.more(d.items.length - per)}</Text> : null}
      </VStack>
    </VStack>
  ));
  return scroll ? <ScrollView axis="horizontal" spacing={6}>{columns}</ScrollView> : <HStack spacing={6} align="top" fillWidth>{columns}</HStack>;
}

function MonthView({ days, c, h, selected, onSelect }: { days: Day[]; c: Ctx; h: Handlers; selected: number | undefined; onSelect: (d: number) => void }) {
  const { opt, today } = c;
  const weeks = Math.round(days.length / 7);
  const cellW = c.width / 7;
  const wide = cellW >= num(opt("min_day_width"), 80);
  const weekendBg = colour(opt("weekend_background_color")) ?? "#808080";
  const todayBg = colour(opt("today_background_color"));
  const rows: ReactElement[] = [];
  const mid = days[Math.floor(days.length / 2)]?.day ?? today;
  for (let w = 0; w < weeks; w++) {
    const cells = days.slice(w * 7, w * 7 + 7).map((d) => {
      const isToday = d.day === today;
      const out = new Date(d.day).getMonth() !== new Date(mid).getMonth() && opt("start", "month") !== "week";
      const weekend = [0, 6].includes(new Date(d.day).getDay());
      const sel = selected === d.day;
      const bg = sel ? token("accent", "accent") : isToday && todayBg ? todayBg : weekend && opt("weekend_background_color") !== "transparent" ? weekendBg : undefined;
      return (
        <Pressable key={d.day} onPress={() => onSelect(d.day)} accessibilityLabel={intl(c.f.locale, { dateStyle: "full" }, d.day)}>
          <VStack spacing={2} align="center" width={Math.floor(cellW)} height={wide ? 78 : 46} padding={2} cornerRadius={6} opacity={out ? 0.45 : 1}
            {...(bg ? { background: bg, backgroundOpacity: sel ? 0.3 : 0.08 } : {})} {...(isToday ? { borderColor: todayAccent(c), borderWidth: 1 } : {})}>
            <Text size={13} weight={isToday ? "bold" : "regular"} color={isToday ? todayAccent(c) : "primary"}>{String(new Date(d.day).getDate())}</Text>
            {wide
              ? d.items.slice(0, 2).map((it, i) => <Text key={i} size={px(opt("cell_event_font_size"), 10)} lineLimit={1} background={it.row.accent} backgroundOpacity={0.3} cornerRadius={3} padding={1}>{it.row.priv ? c.s.private : it.row.title}</Text>)
              : <HStack spacing={2}>{d.items.slice(0, 3).map((it, i) => <VStack key={i} width={5} height={5} cornerRadius={3} background={it.row.accent} backgroundOpacity={1} />)}</HStack>}
            {wide && d.items.length > 2 ? <Text size={9} color="secondary">{c.s.more(d.items.length - 2)}</Text> : null}
            {/* Keeps the day number at the top of every cell, with or without events. */}
            <Spacer />
          </VStack>
        </Pressable>
      );
    });
    rows.push(<HStack key={w} spacing={0} fillWidth>{cells}</HStack>);
  }
  const head = days.slice(0, 7).map((d) => <Text key={d.day} size={10} color="secondary" alignment="center" width={Math.floor(cellW)}>{intl(c.f.locale, { weekday: "narrow" }, d.day)}</Text>);
  const sel = days.find((d) => d.day === selected);
  return (
    <VStack spacing={2} align="leading" fillWidth>
      <HStack spacing={0}>{head}</HStack>
      {rows}
      {sel ? (
        <VStack spacing={clamp(px(opt("event_gap"), 6), 0, 32)} align="leading" fillWidth padding={4}>
          <Text weight="semibold" size={13}>{intl(c.f.locale, { weekday: "long", month: "long", day: "numeric" }, sel.day)}</Text>
          {sel.items.length ? sel.items.slice(0, 8).map((it, i) => <EventRow key={i} it={it} c={c} onTap={h.onTap} onHold={h.onHold} />) : <Empty c={c} />}
        </VStack>
      ) : null}
    </VStack>
  );
}

function Toolbar({ c, view, views, onPage, onHome, onView, onRefresh, title, anchor, cals, hidden, toggle, run }: {
  c: Ctx; view: View; views: View[]; onPage: (n: number) => void; onHome: () => void; onView: (v: View) => void; onRefresh: () => void; title: string; anchor: number;
  cals: Entry[]; hidden: Set<string>; toggle: (id: string) => void; run: (a: unknown, entity?: string) => void;
}) {
  const tb = isObj(c.cfg.toolbar) ? c.cfg.toolbar : {};
  const nav = bool(tb.navigation, true), switcher = bool(tb.view_switcher, true) && views.length > 1, refresh = bool(tb.refresh, true);
  const legend = tb.legend === false || tb.legend === "false" ? false : true;
  const big = tb.size === "large" ? 26 : 20;
  const buttons = Array.isArray(tb.buttons) ? tb.buttons.filter(isObj).filter((b) => str(b.icon)).slice(0, 6) : [];
  const [open, setOpen] = useState(false);
  const legendEntries = cals.filter((e) => e.cfg.show_in_legend !== false);
  return (
    <VStack spacing={6} align="leading" fillWidth>
      <HStack spacing={8} align="center" fillWidth>
        {nav ? <><Pressable onPress={() => onPage(-1)} accessibilityLabel="Previous"><Icon name="mdi:chevron-left" size={big} color="accent" /></Pressable>
          <Pressable onPress={onHome} accessibilityLabel="Today"><Icon name="mdi:calendar-today" size={big} color="accent" /></Pressable>
          <Pressable onPress={() => onPage(1)} accessibilityLabel="Next"><Icon name="mdi:chevron-right" size={big} color="accent" /></Pressable></> : null}
        <Text weight="semibold" size={px(c.cfg.title_font_size, 16)} color={token(c.cfg.title_color, "primary")} lineLimit={1}>{intl(c.f.locale, { month: "long", year: "numeric" }, anchor)}</Text>
        <Spacer />
        {refresh ? <Pressable onPress={onRefresh} accessibilityLabel={c.s.refresh}><Icon name="mdi:refresh" size={big} color="secondary" /></Pressable> : null}
        {legend && legendEntries.length > 1 ? <Pressable onPress={() => setOpen(!open)} accessibilityLabel={c.s.calendar}><Icon name="mdi:filter-variant" size={big} color={hidden.size ? "accent" : "secondary"} /></Pressable> : null}
        {buttons.map((b, i) => <Pressable key={i} onPress={() => run(b.tap_action, str(b.entity))} accessibilityLabel={str(b.name) ?? String(b.icon)}><Icon name={String(b.icon)} size={big} color="secondary" /></Pressable>)}
      </HStack>
      {switcher ? <HStack spacing={6}>{views.map((v) => (
        <Pressable key={v} onPress={() => onView(v)} accessibilityLabel={c.s.views[v]}>
          <Text size={12} weight={v === view ? "bold" : "regular"} color={v === view ? "accent" : "secondary"} background={v === view ? "accent" : "none"} backgroundOpacity={0.15} cornerRadius={8} padding={4}>{c.s.views[v]}</Text>
        </Pressable>))}</HStack> : null}
      {open ? <HStack spacing={6}>{legendEntries.map((e) => {
        const off = hidden.has(e.id);
        return <Pressable key={e.index} onPress={() => toggle(e.id)} accessibilityLabel={str(e.cfg.name) ?? e.id}>
          <HStack spacing={4} align="center" padding={4} cornerRadius={8} background={colour(e.cfg.accent_color) ?? colour(e.cfg.color) ?? "accent"} backgroundOpacity={off ? 0.05 : 0.25}>
            <Text size={11} lineLimit={1} opacity={off ? 0.5 : 1}>{str(e.cfg.name) ?? e.id.replace("calendar.", "")}</Text></HStack></Pressable>;
      })}</HStack> : null}
      {title ? <Text size={12} color="secondary">{title}</Text> : null}
    </VStack>
  );
}

// --- card ---------------------------------------------------------------------------------------------------------
export default function CalendarCardPro() {
  const cfg = useConfig<Record<string, JSONValue>>() as Obj;
  const { language, uses24h } = useLocale();
  const s = strings(language);
  const now = useNow(60_000);
  const { width } = useLayout();
  const run = useAction();
  const [page, setPage] = useState(0);
  const [viewSel, setViewSel] = useState<View | undefined>();
  const [hidden, setHidden] = useState<Set<string> | undefined>();
  const [expanded, setExpanded] = useState(false);
  const [selected, setSelected] = useState<Row | undefined>();
  const [pickedDay, setPickedDay] = useState<number | undefined>();
  const [actionError, setActionError] = useState(false);

  const view0: View = isView(cfg.view) ? cfg.view : "list";
  const view: View = viewSel ?? view0;
  const eff: View = view === "grid" ? "column" : view;
  const opt = makeOpt(cfg, eff);
  const cals = entries(cfg);
  const first = firstWeekday(opt("first_day_of_week"), language);
  const today = startOfDay(now);
  const tb = isObj(cfg.toolbar) ? cfg.toolbar : {};
  const toolbarOn = tb.show === true;

  const startBase = parseStart(opt("start_date"), now, first);
  const daysN = clamp(Math.floor(num(opt("days_to_show"), 3)) || 3, 1, 31);
  const weeksN = opt("start") === "week" ? clamp(Math.floor(num(opt("weeks"), 6)), 1, 6) : 6;
  let start = addDays(startBase, page * daysN), count = daysN, anchor = start;
  if (eff === "month") {
    const base = opt("start") === "week" ? addDays(startBase, page * weeksN * 7) : addMonths(startBase, page);
    const ws = new Date(base); const back = (ws.getDay() - first + 7) % 7;
    start = addDays(opt("start") === "week" ? base : monthStart(base), opt("start") === "week" ? -back : -((new Date(monthStart(base)).getDay() - first + 7) % 7));
    count = weeksN * 7; anchor = opt("start") === "week" ? base : monthStart(base);
  }
  const ids = [...new Set(cals.map((e) => e.id))].slice(0, 16);
  const cal = useCalendarEvents(ids.length ? ids : undefined, { start, end: addDays(start, count + 1) });
  const refreshMs = Math.max(1, num(cfg.refresh_interval, 30)) * 60_000;
  const tick = useNow(refreshMs);
  const firstTick = useRef(tick);
  const refresh = cal.refresh;
  useEffect(() => { if (firstTick.current !== tick) { firstTick.current = tick; refresh(); } }, [tick, refresh]);

  const weatherId = str(cfg.weather_entity) ?? (isObj(cfg.weather) ? str(cfg.weather.entity) : undefined);
  const wcfg = isObj(cfg.weather) ? cfg.weather : {};
  const wDate = isObj(wcfg.date) ? wcfg.date : {};
  const weatherOn = !!weatherId && (wcfg.position === undefined || wcfg.position === "date" || wcfg.position === "both") && wDate.show_conditions !== false;
  const fc = useForecast(weatherOn ? weatherId : undefined, "daily");
  const forecast = new Map<number, ForecastItem>();
  for (const it of fc.forecast ?? []) forecast.set(startOfDay(Date.parse(it.datetime)), it);

  const titleRaw = str(cfg.title);
  const isTpl = !!titleRaw && /\{\{|\{%/.test(titleRaw);
  const tpl = useTemplate(isTpl ? "title" : null);
  const title = isTpl ? tpl.result ?? "" : titleRaw ?? "";

  const f: Fmt = { locale: str(cfg.language) ?? language, h24: opt("time_24h") === true || opt("time_24h") === "true" ? true : opt("time_24h") === false || opt("time_24h") === "false" ? false : uses24h, twoDigit: bool(opt("time_two_digit_hours", false), false), s };
  const c: Ctx = { cfg, opt, s, f, now, today, first, width, paged: page !== 0, forecast };

  const hide = hidden ?? new Set(cals.filter((e) => e.cfg.hidden_by_default === true).map((e) => e.id));
  const tap = (action: unknown, entity?: string) => { run(action as never, entity).catch(() => setActionError(true)); };
  const eventTap = (r: Row) => {
    const a = cfg.event_tap_action;
    const act = isObj(a) ? str(a.action) : "details";
    if (act === "none") return;
    if (act === "details" || act === undefined) setSelected(r);
    else tap(a, r.en.id);
  };
  const eventHold = (r: Row) => { const a = cfg.event_hold_action; if (isObj(a) && str(a.action) && a.action !== "none" && a.action !== "details") tap(a, r.en.id); else if (isObj(a) && a.action === "details") setSelected(r); };
  const dayTap = (day: number) => {
    if (eff === "month") { setPickedDay(day); return; }
    const a = cfg.day_tap_action;
    if (isObj(a) && str(a.action) && a.action !== "none") tap(a);
  };

  if (!cals.length) return <Message title={s.noEntities} text={s.noEntitiesHint} />;
  if (cal.error) return <Message title={s.failed} text={cal.error.code === "EDENIED" ? s.denied : cal.error.code} error />;
  if (!cal.data) return <Text color="secondary">{s.loading}</Text>;

  const accentDefault: ColorValue = "accent";
  const events: Ev[] = cal.data.map(toEv);
  let rows: Row[] = cals.flatMap((e) => rowsOf(events, e, opt, accentDefault));
  rows = dedupe(rows, opt("filter_duplicates"), colour(opt("duplicate_accent_color")));
  rows = rows.filter((r) => !hide.has(r.en.id));
  const splitDefault = bool(opt("split_multiday_events", false), false);
  const days = place(rows, {
    start, days: count, now, showPast: bool(opt("show_past_events", eff === "month"), eff === "month"), paged: page !== 0,
    split: (r) => (eff === "month" ? false : bool(entryOpt(r.en, opt, "split_multiday_events", splitDefault), splitDefault)),
    weekends: () => 0, first, expires: (r) => { const t = str(r.en.cfg.allday_expires_at); const m = t && /^(\d{1,2}):(\d{2})$/.exec(t); return m ? (Number(m[1]) * 3600 + Number(m[2]) * 60) * 1000 : undefined; },
  });

  let shown = days;
  if (eff === "list") {
    const latest = opt("event_order") === "latest_first";
    const skip = Math.max(0, Math.floor(num(opt("skip_first_events"), 0)));
    const showEmpty = bool(opt("show_empty_days", false), false);
    const keepToday = bool(opt("show_empty_today", false), false);
    shown = days.filter((d) => d.items.length > 0 || showEmpty || (keepToday && d.day === today));
    if (latest) shown = [...shown].reverse().map((d) => ({ ...d, items: [...d.items].reverse() }));
    if (skip > 0) {
      let left = skip;
      shown = shown.map((d) => { const n = Math.min(left, d.items.length); left -= n; return { ...d, items: d.items.slice(n) }; }).filter((d) => d.items.length > 0 || (showEmpty && left === 0));
    }
  }
  const total = days.reduce((n, d) => n + d.items.length, 0);
  if (bool(opt("hide_when_empty", false), false) && total === 0 && eff !== "month") return <VStack />;

  // compact (list)
  const compactEvents = opt("compact_events_to_show") !== undefined ? Math.max(1, Math.floor(num(opt("compact_events_to_show"), 5))) : undefined;
  const compactDays = opt("compact_days_to_show") !== undefined ? Math.max(1, Math.floor(num(opt("compact_days_to_show"), 3))) : undefined;
  const compact = eff === "list" && (compactEvents !== undefined || compactDays !== undefined);
  if (compact && !expanded && compactDays !== undefined) shown = shown.filter((d) => dayDiff(start, d.day) < compactDays);
  const entityCaps = cals.some((e) => e.cfg.compact_events_to_show !== undefined);
  if (compact && !expanded && entityCaps) {
    const used = new Map<number, number>();
    shown = shown.map((d) => ({ ...d, items: d.items.filter((it) => { const cap = it.row.en.cfg.compact_events_to_show; if (cap === undefined) return true; const n = used.get(it.row.en.index) ?? 0; used.set(it.row.en.index, n + 1); return n < num(cap, 99); }) }));
  }
  const limit = compact && !expanded ? compactEvents : undefined;
  const canExpand = compact && (compactEvents !== undefined || compactDays !== undefined) && (expanded || shown.reduce((n, d) => n + d.items.length, 0) < total || (limit !== undefined && total > limit) || (compactDays !== undefined && shown.length < days.filter((d) => d.items.length).length));

  const h: Handlers = { onTap: eventTap, onHold: eventHold, onDay: dayTap };
  let body: ReactElement;
  if (eff === "month") body = <MonthView days={days} c={c} h={h} selected={pickedDay} onSelect={dayTap} />;
  else if (eff === "column") {
    const minW = num(opt("min_day_width"), 140);
    const fit = Math.floor(width / minW);
    const want = Math.min(count, Math.floor(num(opt("days_to_show"), 3)) || 3);
    const cols = Math.min(want, fit);
    const minCols = Math.max(1, Math.floor(num(opt("min_days_to_show"), 1)));
    if (cols >= Math.min(minCols, want) && cols >= 1) body = <ColumnView days={days} c={c} h={h} cols={cols} scroll={false} />;
    else if (opt("min_days_fallback") === "cramp") body = <ColumnView days={days} c={c} h={h} cols={want} scroll />;
    else body = <ListView days={shown.length ? shown : days.filter((d) => d.items.length)} c={c} h={h} completeDays={false} />;
  } else body = <ListView days={shown} c={c} h={h} limitEvents={limit} completeDays={bool(opt("compact_events_complete_days", false), false)} />;

  const views = (Array.isArray(tb.view_switcher_layouts) ? tb.view_switcher_layouts.filter(isView) : VIEWS).filter((v) => v === view0 || true);
  const withView = views.includes(view0) ? views : [view0, ...views];
  const sel = selected;
  const tapCard = isObj(cfg.tap_action) && str(cfg.tap_action.action) && cfg.tap_action.action !== "none" && cfg.tap_action.action !== "overlay";
  const holdCard = isObj(cfg.hold_action) && str(cfg.hold_action.action) && cfg.hold_action.action !== "none" && cfg.hold_action.action !== "overlay";
  const hasTitleOnly = !!title && !toolbarOn;
  const inner = total === 0 && eff !== "month" && !bool(opt("show_empty_days", false), false) ? <Empty c={c} /> : body;
  const heights = [cfg.card_max_height, cfg.max_height, cfg.card_height, cfg.height, isObj(cfg[eff === "month" ? "month" : eff]) ? (cfg[eff] as Obj).card_max_height : undefined].map((v) => px(v, 0)).filter((n) => n > 0);
  const maxH = heights.length ? clamp(Math.min(...heights), 80, 2000) : undefined;
  const content = (
    <VStack spacing={8} align="leading" fillWidth padding={px(cfg.additional_card_spacing, 0)}>
      {toolbarOn ? <Toolbar c={c} view={view} views={withView} onPage={(n) => { setPage(page + n); setPickedDay(undefined); }} onHome={() => { setPage(0); setViewSel(undefined); }} onView={(v) => { setViewSel(v); setPickedDay(undefined); }} onRefresh={refresh}
        title={title} anchor={anchor} cals={cals} hidden={hide} toggle={(id) => { const n = new Set(hide); if (n.has(id)) n.delete(id); else n.add(id); setHidden(n); }} run={tap} /> : null}
      {hasTitleOnly ? <Text style="headline" size={px(cfg.title_font_size, 17)} color={token(cfg.title_color, "primary")}>{title}</Text> : null}
      {view === "grid" ? <Text size={11} color="warning">{s.unsupportedGrid}</Text> : null}
      {maxH ? <ScrollView maxHeight={maxH}>{inner}</ScrollView> : inner}
      {canExpand ? <Pressable onPress={() => setExpanded(!expanded)} accessibilityLabel={expanded ? s.showLess : s.showMore}><Text size={12} color="accent">{expanded ? s.showLess : s.showMore}</Text></Pressable> : null}
      {actionError ? <Text size={11} color="error">!</Text> : null}
      <Modal presented={!!sel} title={sel ? (sel.priv ? s.private : sel.title) : ""} onDismiss={() => setSelected(undefined)}>
        {sel ? <Details row={sel} c={c} /> : null}
      </Modal>
    </VStack>
  );
  return tapCard || holdCard
    ? <Pressable onPress={() => tapCard && tap(cfg.tap_action)} onLongPress={() => holdCard && tap(cfg.hold_action)}>{content}</Pressable>
    : content;
}

function Details({ row, c }: { row: Row; c: Ctx }) {
  const { s, f } = c;
  const ev = row.ev;
  const day = intl(f.locale, { weekday: "long", year: "numeric", month: "long", day: "numeric" }, ev.start);
  const when = ev.allDay ? `${day} · ${s.allDay}` : `${day}, ${timeStr(ev.start, f)} - ${timeStr(ev.end, f)}`;
  return (
    <VStack spacing={8} align="leading" padding={12}>
      <Text weight="semibold">{when}</Text>
      {row.location ? <HStack spacing={4}><Icon name="mdi:map-marker-outline" size={16} color="secondary" /><Text color="secondary">{row.location}</Text></HStack> : null}
      {row.description ? <Text color="secondary">{row.description}</Text> : null}
      <Text size={12} color="secondary">{str(row.en.cfg.name) ?? row.en.id}</Text>
    </VStack>
  );
}

function Message({ title, text, error }: { title: string; text: string; error?: boolean }) {
  return (
    <VStack spacing={4} align="leading" padding={12} background={error ? "error" : "warning"} cornerRadius={12}>
      <Text weight="semibold" color={error ? "error" : "warning"}>{title}</Text>
      <Text style="subheadline" color="secondary">{text}</Text>
    </VStack>
  );
}
