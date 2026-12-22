import { HStack, Icon, Modal, Pressable, Spacer, Text, VStack, useAction, useCalendarEvents, useConfig, useForecast, useLayout, useLocale, useNow } from "@homatic/sdk";
import type { ForecastItem, JSONValue } from "@homatic/sdk";
import { useEffect, useRef, useState } from "react";
import type { ReactElement } from "react";
import { intl, startOfDay, toEv } from "./dates.ts";
import { luxon } from "./luxon.ts";
import {
  bool, calendars, color, columnsFor, eventsByDay, isMonth, isObj, isoDow, num, str, viewOf, type DayData, type Item, type Obj,
} from "./model.ts";
import { strings, type Strings } from "./strings.ts";

const BUDGET = 400;
const WEATHER_ICON: Record<string, string> = { "clear-night": "mdi:weather-night", sunny: "mdi:weather-sunny", cloudy: "mdi:weather-cloudy", partlycloudy: "mdi:weather-partly-cloudy", rainy: "mdi:weather-rainy", pouring: "mdi:weather-pouring", snowy: "mdi:weather-snowy", "snowy-rainy": "mdi:weather-snowy-rainy", fog: "mdi:weather-fog", lightning: "mdi:weather-lightning", "lightning-rainy": "mdi:weather-lightning-rainy", windy: "mdi:weather-windy", hail: "mdi:weather-hail", exceptional: "mdi:alert-outline" };
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
const strip = (html: string): string => html.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").trim();

interface Ctx { cfg: Obj; s: Strings; t: (k: keyof Strings) => string; locale: string; now: number; weather: Map<number, ForecastItem>; wcfg: Obj; onEvent: (i: Item) => void; onWeather: () => void; inner: boolean }

const timeFmt = (c: Ctx) => str(c.cfg.timeFormat) ?? "HH:mm";
const eventTime = (i: Item, c: Ctx): string => {
  if (i.multiDay && (str(c.cfg.multiDayMode) ?? "default") !== "default") {
    const f = str(c.cfg.multiDayTimeFormat) ?? "d LL HH:mm";
    const a = luxon(i.origStart, f, c.locale), b = luxon(i.origEnd, f, c.locale);
    return a !== b ? `${a} - ${b}` : a;
  }
  if (i.fullDay) return c.t("fullDay");
  const f = timeFmt(c);
  const a = luxon(i.start, f, c.locale), b = luxon(i.end, f, c.locale);
  return i.end > i.start && a !== b ? `${a} - ${b}` : a;
};

function EventCard({ i, c, compact }: { i: Item; c: Ctx; compact: boolean }) {
  const bg = color(c.cfg.eventBackground);
  const bar = i.colors[0] ?? "accent";
  const showDesc = bool(c.cfg.showDescription, false) && i.description;
  const showLoc = bool(c.cfg.showLocation, false) && i.location;
  const card = (
      <HStack spacing={6} align="top" fillWidth cornerRadius={8} {...(bg ? { background: bg, backgroundOpacity: 1 } : { background: "secondary", backgroundOpacity: 0.1 })} opacity={i.past ? 0.6 : 1}>
        <VStack width={4} fillHeight background={bar} backgroundOpacity={1} />
        {i.colors.slice(1).filter((x, k, a) => x !== bar && a.indexOf(x) === k).map((x, k) => <VStack key={k} width={4} fillHeight background={x} backgroundOpacity={1} />)}
        <VStack spacing={compact ? 0 : 2} align="leading" fillWidth padding={compact ? 4 : 6}>
          <Text size={compact ? 11 : 12} color="secondary">{eventTime(i, c)}</Text>
          {bool(c.cfg.showTitle, true) ? <Text weight="semibold" size={compact ? 12 : 14} lineLimit={3}>{i.summary}</Text> : null}
          {showDesc ? <Text size={11} color="secondary" lineLimit={3}>{strip(i.description!)}</Text> : null}
          {showLoc ? <HStack spacing={2}><Icon name="mdi:map-marker" size={12} color="secondary" /><Text size={11} color="secondary" lineLimit={2}>{i.location!}</Text></HStack> : null}
        </VStack>
        {i.icon ? <Icon name={i.icon} size={16} color={bar} padding={6} /> : null}
      </HStack>
  );
  return c.inner ? <Pressable onPress={() => c.onEvent(i)} accessibilityLabel={i.summary || eventTime(i, c)}>{card}</Pressable> : card;
}

function Wrap({ on, onPress, label, children }: { on: boolean; onPress: () => void; label: string; children: ReactElement }) {
  return on ? <Pressable onPress={onPress} accessibilityLabel={label}>{children}</Pressable> : children;
}

function DayCard({ day, c, compact, maxDay, budget }: { day: DayData; c: Ctx; compact: boolean; maxDay: number; budget: { left: number } }) {
  const { cfg } = c;
  const today = startOfDay(c.now);
  const d = day.date;
  const diff = Math.round((d - today) / 86_400_000);
  const name = (() => {
    const t = (k: "today" | "tomorrow" | "yesterday") => (isObj(cfg.texts) && cfg.texts[k] !== undefined ? String(cfg.texts[k]) : c.t(k));
    if (diff === 0 && t("today")) return t("today");
    if (diff === 1 && t("tomorrow")) return t("tomorrow");
    if (diff === -1 && t("yesterday")) return t("yesterday");
    const key = ["", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"][isoDow(d)];
    return isObj(cfg.texts) && typeof cfg.texts[key] === "string" ? String(cfg.texts[key]) : intl(c.locale, { weekday: "long" }, d);
  })();
  if (day.outside) return <VStack />;
  const showWeekText = bool(cfg.showWeekDayText, true) || (!isMonth(cfg.days) && num(cfg.days, 7) < 7);
  const dayFormat = str(cfg.dayFormat);
  const w = c.weather.get(d);
  const wc = c.wcfg;
  const items = day.items.slice(0, maxDay > 0 ? maxDay : undefined);
  const more = maxDay > 0 && day.items.length > maxDay;
  const room = Math.max(0, Math.floor(budget.left / 11));
  const shown = items.slice(0, room);
  budget.left -= 8 + shown.length * 11;
  const tint = diff === 0 ? "accent" : "secondary";
  return (
    <VStack spacing={4} align="leading" fillWidth padding={compact ? 6 : 8} cornerRadius={12} background={tint} backgroundOpacity={diff === 0 ? 0.12 : 0.05} opacity={diff < 0 ? 0.8 : 1}>
      <HStack spacing={6} align="center">
        {dayFormat
          ? <Text weight="semibold" lineLimit={2}>{luxon(d, strip(dayFormat), c.locale)}</Text>
          : <>
            <Text weight="bold" size={compact ? 18 : 22} color={diff === 0 ? "accent" : "primary"}>{String(new Date(d).getDate())}</Text>
            {showWeekText ? <Text color="secondary" size={13}>{name}</Text> : null}
          </>}
        <Spacer />
        {w ? (
          <Wrap on={c.inner} onPress={c.onWeather} label="Weather">
            <HStack spacing={3} align="center">
              {bool(wc.showCondition, true) ? <Icon name={WEATHER_ICON[w.condition ?? ""] ?? "mdi:weather-cloudy"} size={18} color="secondary" /> : null}
              {bool(wc.showTemperature, false) ? <Text size={12}>{String(bool(wc.roundTemperature, false) ? Math.round(w.temperature ?? 0) : w.temperature ?? "")}</Text> : null}
              {bool(wc.showLowTemperature, false) && w.templow !== undefined ? <Text size={12} color="secondary">{String(bool(wc.roundTemperature, false) ? Math.round(w.templow) : w.templow)}</Text> : null}
            </HStack>
          </Wrap>
        ) : null}
      </HStack>
      {shown.length ? shown.map((i) => <EventCard key={i.key} i={i} c={c} compact={compact} />) : <Text size={12} color="secondary">{isObj(cfg.texts) && typeof cfg.texts.noEvents === "string" ? cfg.texts.noEvents : c.s.noEvents}</Text>}
      {more || shown.length < items.length ? <Text size={11} color="secondary">{isObj(cfg.texts) && typeof cfg.texts.moreEvents === "string" ? cfg.texts.moreEvents : c.s.moreEvents}</Text> : null}
    </VStack>
  );
}

export default function WeekPlannerCard() {
  const cfg = useConfig<Record<string, JSONValue>>() as Obj;
  const { language, uses24h } = useLocale();
  const s = strings(language);
  const now = useNow(60_000);
  const { width } = useLayout();
  const run = useAction();
  const cals = calendars(cfg);
  const [offset, setOffset] = useState(0);
  const [hidden, setHidden] = useState<Set<string> | undefined>();
  const [selected, setSelected] = useState<Item | undefined>();
  const [failed, setFailed] = useState(false);
  const locale = str(cfg.locale) ?? language;

  const v = viewOf(cfg, now, offset);
  const ids = [...new Set(cals.map((x) => x.entity))].slice(0, 16);
  const cal = useCalendarEvents(ids.length ? ids : undefined, { start: v.start, end: v.end });
  const tick = useNow(Math.max(30, num(cfg.updateInterval, 60)) * 1000);
  const first = useRef(tick);
  const refresh = cal.refresh;
  useEffect(() => { if (first.current !== tick) { first.current = tick; refresh(); } }, [tick, refresh]);

  const wcfg = isObj(cfg.weather) ? cfg.weather : {};
  const wId = str(wcfg.entity);
  const fc = useForecast(wId, bool(wcfg.useTwiceDaily, false) ? "twice_daily" : "daily");
  const weather = new Map<number, ForecastItem>();
  for (const it of fc.forecast ?? []) {
    const day = startOfDay(Date.parse(it.datetime));
    const prev = weather.get(day);
    if (!prev || it.is_daytime !== false) weather.set(day, it);
  }

  const hide = hidden ?? new Set(cals.filter((x) => x.cfg.initiallyHidden === true).map((x) => x.entity));
  const t = (k: keyof Strings) => (isObj(cfg.texts) && typeof cfg.texts[k] === "string" ? String(cfg.texts[k]) : s[k]);
  const actions = isObj(cfg.actions) && isObj(cfg.actions.tap_action) && str(cfg.actions.tap_action.action) && cfg.actions.tap_action.action !== "none" ? cfg.actions.tap_action : undefined;
  const c: Ctx = {
    cfg, s, t, locale, now, weather, wcfg, inner: !actions,
    onEvent: (i) => setSelected(i),
    onWeather: () => { if (wId) run({ action: "more-info" }, wId).catch(() => setFailed(true)); },
  };

  if (!cals.length) return <Message title={s.noCalendars} text={s.noCalendarsHint} />;
  if (cal.error) return <Message title={s.failed} text={cal.error.code === "EDENIED" ? s.denied : cal.error.code} error />;
  if (!cal.data) return <Text color="secondary">{s.loading}</Text>;

  const events = cal.data.map(toEv);
  let days = eventsByDay(events, cals, cfg, v, now, hide);
  const compact = bool(cfg.compact, false);
  // maxEvents: stop once this many events are listed
  const maxEvents = Math.floor(num(cfg.maxEvents, 0));
  if (maxEvents > 0) {
    let n = 0;
    const out: DayData[] = [];
    for (const d of days) {
      const keep = d.items.slice(0, Math.max(0, maxEvents - n));
      n += d.items.length;
      out.push({ ...d, items: keep });
      if (n >= maxEvents) break;
    }
    days = out;
  }
  const today = startOfDay(now);
  if (bool(cfg.hideDaysWithoutEvents, false)) days = days.filter((d) => d.outside || d.items.length > 0 || (!bool(cfg.hideTodayWithoutEvents, false) && d.date === today));
  const cols = isObj(cfg.columns) ? cfg.columns : {};
  const n = Math.min(columnsFor(width, { extraLarge: num(cols.extraLarge, 0) || undefined, large: num(cols.large, 0) || undefined, medium: num(cols.medium, 0) || undefined, small: num(cols.small, 0) || undefined, extraSmall: num(cols.extraSmall, 0) || undefined }, compact), 7);
  const maxDay = Math.floor(num(cfg.maxDayEvents, 0));
  const budget = { left: BUDGET };

  const weekHeader = !bool(cfg.showWeekDayText, true) && days.length >= 7 && n >= 7;
  const dayRows: DayData[][] = [];
  const list = days.filter((d) => !d.outside || n > 1);
  for (let k = 0; k < list.length; k += n) dayRows.push(list.slice(k, k + n));
  const body = dayRows.map((row, r) => (
    <HStack key={r} spacing={6} align="top" fillWidth>
      {row.map((d) => <DayCard key={d.date} day={d} c={c} compact={compact} maxDay={maxDay} budget={budget} />)}
      {Array.from({ length: n - row.length }, (_, k) => <VStack key={`f${k}`} fillWidth />)}
    </HStack>
  ));

  const legendCals = cals.filter((x) => x.cfg.hideInLegend !== true);
  const toggleLegend = (e: string) => { if (!bool(cfg.legendToggle, false)) return; const next = new Set(hide); if (next.has(e)) next.delete(e); else next.add(e); setHidden(next); };
  const nav = bool(cfg.showNavigation, false);
  const showLegend = bool(cfg.showLegend, false) && legendCals.length > 0;
  const header: ReactElement | null = nav || showLegend ? (
    <VStack spacing={6} align="leading" fillWidth>
      {nav ? (
        <HStack spacing={8} align="center">
          <Pressable onPress={() => setOffset(offset - 1)} accessibilityLabel={s.prev}><Icon name="mdi:arrow-left" size={20} color="accent" /></Pressable>
          <Pressable onPress={() => setOffset(offset + 1)} accessibilityLabel={s.next}><Icon name="mdi:arrow-right" size={20} color="accent" /></Pressable>
          <Text weight="semibold">{luxon(v.start, "MMMM", locale)}</Text>
        </HStack>
      ) : null}
      {showLegend ? (
        <HStack spacing={10}>
          {legendCals.map((x) => {
            const off = hide.has(x.entity);
            return (
              <Pressable key={x.index} onPress={() => toggleLegend(x.entity)} accessibilityLabel={str(x.cfg.name) ?? x.entity}>
                <HStack spacing={4} align="center" opacity={off ? 0.4 : 1}>
                  {str(x.cfg.icon) ? <Icon name={String(x.cfg.icon)} size={14} color={x.color ?? "accent"} /> : <VStack width={10} height={10} cornerRadius={5} background={x.color ?? "accent"} backgroundOpacity={1} />}
                  <Text size={12} lineLimit={1}>{str(x.cfg.name) ?? x.entity.replace("calendar.", "")}</Text>
                </HStack>
              </Pressable>
            );
          })}
        </HStack>
      ) : null}
    </VStack>
  ) : null;

  const wdNames = weekHeader ? days.slice(0, 7).map((d) => intl(locale, { weekday: "short" }, d.date)) : [];
  const title = str(cfg.title);
  const sel = selected;
  const detailDate = sel ? luxon(sel.start, str(cfg.dateFormat) ?? "cccc d LLLL yyyy", locale) : "";
  const content = (
    <VStack spacing={8} align="leading" fillWidth>
      {title ? <Text style="headline">{title}</Text> : null}
      {header}
      {weekHeader ? <HStack spacing={6}>{wdNames.map((w, k) => <Text key={k} size={11} color="secondary" alignment="center" fillWidth>{w}</Text>)}</HStack> : null}
      {days.length === 0 ? <Text color="secondary">{t("noEvents")}</Text> : body}
      {failed ? <Text size={11} color="error">!</Text> : null}
      <Modal presented={!!sel} title={sel?.summary ?? ""} onDismiss={() => setSelected(undefined)}>
        {sel ? (
          <VStack spacing={8} align="leading" padding={12}>
            <Text weight="semibold">{`${detailDate}, ${eventTime(sel, c)}`}</Text>
            {sel.location ? <HStack spacing={4}><Icon name="mdi:map-marker" size={16} color="secondary" /><Text color="secondary">{sel.location}</Text></HStack> : null}
            {sel.description ? <Text color="secondary">{strip(sel.description)}</Text> : null}
            {sel.names.length ? <Text size={12} color="secondary">{sel.names.join(", ")}</Text> : null}
          </VStack>
        ) : null}
      </Modal>
    </VStack>
  );
  return actions ? <Pressable onPress={() => run(actions as never, str(actions.entity)).catch(() => setFailed(true))} accessibilityLabel={title ?? "Action"}>{content}</Pressable> : content;
}

function Message({ title, text, error }: { title: string; text: string; error?: boolean }) {
  return (
    <VStack spacing={4} align="leading" padding={12} background={error ? "error" : "warning"} cornerRadius={12}>
      <Text weight="semibold" color={error ? "error" : "warning"}>{title}</Text>
      <Text style="subheadline" color="secondary">{text}</Text>
    </VStack>
  );
}

