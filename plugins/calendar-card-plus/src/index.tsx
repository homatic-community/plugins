import { useState } from "react";
import { HStack, Icon, Pressable, Progress, Text, VStack, useCalendarEvents, useConfig, useEntities, useLocale, useNow } from "@homatic/sdk";
import type { CalendarEvent, ColorValue } from "@homatic/sdk";
import { strings, type Strings } from "./strings.ts";

type Cfg = Record<string, unknown>;
const HEX = /^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/;
const color = (v: unknown): ColorValue | undefined => (typeof v === "string" && HEX.test(v) ? (v as ColorValue) : undefined);
const strList = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
const map = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const num = (v: unknown) => (Number.isFinite(Number(v)) && v !== null && v !== "" ? Number(v) : 0);

/** A calendar event with parsed local times; all-day events start at local midnight. */
interface Ev { calendar: string; summary: string; start: Date; end: Date; allDay: boolean; location?: string; empty?: boolean }

const parse = (s: string): Date => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(s);
};
const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

export const minutesWindow = (c: Cfg): number | undefined => {
  if (c.upcoming_events !== true) return undefined;
  if (c.days !== undefined || c.hours !== undefined || c.minutes !== undefined) return num(c.days) * 1440 + num(c.hours) * 60 + num(c.minutes);
  if (c.max_minutes_until_start !== undefined) return num(c.max_minutes_until_start);
  return 1440;
};

export default function CalendarCardPlus() {
  const cfg = useConfig<Cfg>();
  const { language, uses24h } = useLocale();
  const s = strings(language);
  const now = new Date(useNow(60_000));
  const [open, setOpen] = useState(false);

  const excluded = strList(cfg.exclude_entities);
  const ids = strList(cfg.entities).filter((id) => id.startsWith("calendar.") && !excluded.includes(id));
  const names = useEntities({ domain: "calendar" });

  const upcoming = minutesWindow(cfg);
  const endOfToday = new Date(startOfDay(now).getTime() + 86_400_000 - 1);
  const windowEnd = upcoming !== undefined ? new Date(now.getTime() + upcoming * 60_000) : endOfToday;
  const hideMin = num(cfg.hide_days) * 1440 + num(cfg.hide_hours) * 60 + num(cfg.hide_minutes);
  const hideEnd = cfg.hide_if_no_events === true ? (hideMin > 0 ? new Date(now.getTime() + hideMin * 60_000) : endOfToday) : undefined;
  const reach = Math.max(windowEnd.getTime(), hideEnd?.getTime() ?? 0);
  const days = Math.max(1, Math.min(62, Math.ceil((reach - startOfDay(now).getTime()) / 86_400_000)));
  const req = useCalendarEvents(ids.length ? ids : null, { days });

  if (ids.length === 0) return <Text color="warning">{s.noCalendars}</Text>;
  if (req.error) return <Text color="error">{s.failed}</Text>;

  const nameOf = (id: string) => String(names.find((e) => e.entity_id === id)?.attributes.friendly_name ?? id);
  const raw: Ev[] = (req.data ?? []).map((e: CalendarEvent) => ({ calendar: e.calendar, summary: e.summary, start: parse(e.start), end: parse(e.end), allDay: e.allDay, location: e.location }))
    .filter((e) => !Number.isNaN(e.start.getTime()) && !Number.isNaN(e.end.getTime()));
  const inWindow = raw.filter((e) => e.end.getTime() > now.getTime() && e.start.getTime() <= windowEnd.getTime());
  if (hideEnd && req.data && !raw.some((e) => e.end.getTime() > now.getTime() && e.start.getTime() <= hideEnd.getTime())) return null;

  let events = inWindow;
  if (cfg.show_empty_days === true) {
    const have = new Set(inWindow.map((e) => dayKey(e.allDay || e.start > now ? e.start : now)));
    const extra: Ev[] = [];
    for (let d = startOfDay(now); d.getTime() <= windowEnd.getTime(); d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
      if (!have.has(dayKey(d))) extra.push({ calendar: "", summary: "", start: d, end: d, allDay: true, empty: true });
    }
    events = [...inWindow, ...extra];
  }
  events.sort((a, b) => a.start.getTime() - b.start.getTime());

  const lang = language || "en";
  const fmtTime = (d: Date) => d.toLocaleTimeString(lang, { hour: "2-digit", minute: "2-digit", hour12: !uses24h });
  const fmtDate = (d: Date) => d.toLocaleDateString(lang, { year: "numeric", month: "numeric", day: "numeric" });
  const longWeekday = cfg.show_weekday_long === true;
  const iconColor = (cal: string): ColorValue => color(map(cfg.calendar_colors)[cal]) ?? color(cfg.calendar_icon_color) ?? "#fa3e3e";
  const bgOf = (cal: string): ColorValue | undefined => color(map(cfg.calendar_background_colors)[cal]) ?? color(cfg.background_color);
  const showDate = cfg.show_date === true, showTime = cfg.show_time === true;

  const duration = (e: Ev) => {
    const min = Math.round((e.end.getTime() - e.start.getTime()) / 60_000);
    if (e.allDay) { const d = Math.max(1, Math.round(min / 1440)); return language.startsWith("hu") ? `${d} nap` : `${d} d`; }
    const h = Math.floor(min / 60), m = min % 60;
    return h ? (m ? `${h} h ${m} min` : `${h} h`) : `${m} min`;
  };
  const timeText = (e: Ev, relative: boolean): string => {
    if (e.empty) return "";
    const active = e.start <= now && e.end >= now;
    let text: string;
    if (showDate || showTime) {
      const parts: string[] = [];
      if (showDate) parts.push(fmtDate(e.start));
      if (showTime) parts.push(e.allDay ? s.allDay : `${fmtTime(e.start)} - ${fmtTime(e.end)}`);
      text = parts.join(", ");
    } else if (relative && e.start > now) text = s.inTime(Math.ceil((e.start.getTime() - now.getTime()) / 60_000));
    else text = e.allDay ? s.allDay : fmtTime(e.start);

    if (cfg.show_duration === true) { const d = duration(e); if (!text.endsWith(d)) text += ` • ${d}`; }
    if (cfg.show_weekday === true) {
      const w = e.start.toLocaleDateString(lang, cfg.icon_show_weekday === true ? { month: longWeekday ? "long" : "short" } : { weekday: longWeekday ? "long" : "short" });
      if (!text.includes(w)) text += ` • ${w}`;
    }
    return text;
  };

  const dateIcon = (d: Date, cal: string) => {
    const dark = cfg.dark_mode === true;
    const top = (cfg.icon_show_weekday === true ? d.toLocaleDateString(lang, { weekday: "short" }) : d.toLocaleDateString(lang, { month: "short" })).replace(".", "").toUpperCase();
    return (
      <VStack width={44} spacing={0} align="center" cornerRadius={8} background={dark ? "#222222" : "#ffffff"} backgroundOpacity={1} borderColor="#00000033" borderWidth={1}>
        <VStack fillWidth align="center" background={iconColor(cal)} backgroundOpacity={1}><Text size={10} weight="bold" color="#ffffff" lineLimit={1}>{top}</Text></VStack>
        <Text size={20} weight="bold" color={dark ? "#ffffff" : "#333333"}>{String(d.getDate())}</Text>
      </VStack>
    );
  };

  const body = (e: Ev, relative: boolean, more = "", badge = 0) => {
    const t = timeText(e, relative) + more;
    return (
      <VStack spacing={1} align="leading" fillWidth>
        <HStack spacing={6} align="center" fillWidth>
          <Text weight="semibold" lineLimit={2}>{e.empty ? (typeof cfg.empty_text === "string" && cfg.empty_text ? cfg.empty_text : s.empty) : e.summary}</Text>
          {badge ? <Text style="caption" color="secondary">{`… (${badge})`}</Text> : null}
        </HStack>
        {t ? (
          <HStack spacing={4} align="center">
            {showDate || showTime ? <Icon name="mdi:clock-time-four-outline" size={13} color="secondary" /> : null}
            <Text style="caption" color="secondary" lineLimit={2}>{t}</Text>
          </HStack>
        ) : null}
        {!e.empty && cfg.show_location === true && e.location ? (
          <HStack spacing={4} align="center"><Icon name="mdi:map-marker" size={13} color="secondary" /><Text style="caption" color="secondary" lineLimit={2}>{e.location}</Text></HStack>
        ) : null}
        {cfg.show_calendar_name === true && e.calendar ? (
          <HStack spacing={4} align="center"><Icon name="mdi:calendar-blank-multiple" size={13} color="secondary" /><Text style="caption" color="secondary" lineLimit={1}>{nameOf(e.calendar)}</Text></HStack>
        ) : null}
      </VStack>
    );
  };

  const item = (e: Ev, i: number, o: { progress?: boolean; more?: string; badge?: number; onPress?: () => void } = {}) => {
    const active = e.start <= now && e.end >= now;
    const prog = o.progress && !e.empty && !e.allDay && active && e.end > e.start ? (now.getTime() - e.start.getTime()) / (e.end.getTime() - e.start.getTime()) : -1;
    const content = (
      <HStack spacing={12} align="center" fillWidth padding={bgOf(e.calendar) ? 8 : 0} background={bgOf(e.calendar) ?? "none"} backgroundOpacity={1} cornerRadius={10}>
        {dateIcon(active ? now : e.start, e.calendar)}
        <VStack spacing={4} align="leading" fillWidth>
          {body(e, true, o.more, o.badge)}
          {prog >= 0 ? <Progress value={Math.min(1, Math.max(0, prog))} color={iconColor(e.calendar)} trackColor="secondary" thickness={3} accessibilityLabel="progress" /> : null}
        </VStack>
      </HStack>
    );
    return (
      <VStack key={i} spacing={6} fillWidth>
        {cfg.show_divider === true && i > 0 ? <VStack fillWidth height={1} background="secondary" backgroundOpacity={0.25} /> : null}
        {o.onPress ? <Pressable fillWidth onPress={o.onPress} accessibilityLabel={e.summary}>{content}</Pressable> : content}
      </VStack>
    );
  };

  if (req.loading && !req.data) return <Text color="secondary">{s.loading}</Text>;
  if (events.length === 0) {
    return (
      <HStack spacing={12} align="center" fillWidth>
        <Icon name="mdi:calendar-remove" size={28} color="secondary" padding={8} />
        <Text color="secondary">{s.none}</Text>
      </HStack>
    );
  }

  const real = events.filter((e) => !e.empty);
  const unfold = cfg.unfold_events === true || open;
  const toggle = () => setOpen(!open);

  if (!unfold) {
    const more = real.length > 1 ? ` ${s.more(real.length - 1)}` : "";
    return item(events[0]!, 0, { progress: true, more, onPress: real.length ? toggle : undefined });
  }

  const grouped = cfg.group_by_date === true || cfg.group_by_date_and_calendar === true;
  if (grouped) {
    const groups: { key: string; date: Date; cal: string; list: Ev[] }[] = [];
    for (const e of events) {
      const key = dayKey(e.start) + (cfg.group_by_date_and_calendar === true ? `|${e.calendar}` : "");
      const g = groups.find((x) => x.key === key);
      if (g) g.list.push(e); else groups.push({ key, date: e.start, cal: e.calendar, list: [e] });
    }
    return (
      <VStack spacing={10} fillWidth>
        {groups.map((g, i) => (
          <VStack key={g.key} spacing={6} fillWidth>
            {cfg.show_divider === true && i > 0 ? <VStack fillWidth height={1} background="secondary" backgroundOpacity={0.25} /> : null}
            <HStack spacing={12} align="top" fillWidth>
              {dateIcon(g.date, g.cal)}
              <VStack spacing={8} align="leading" fillWidth>{g.list.map((e, j) => <VStack key={j} fillWidth align="leading">{body(e, false)}</VStack>)}</VStack>
            </HStack>
          </VStack>
        ))}
        {!cfg.unfold_events ? <Pressable onPress={toggle} accessibilityLabel={s.all}><Icon name="mdi:chevron-up" size={20} color="secondary" /></Pressable> : null}
      </VStack>
    );
  }

  const max = Math.floor(num(cfg.max_lines));
  const limited = cfg.unfold_events === true && !open && max > 0 ? events.slice(0, max) : events;
  const remaining = events.slice(limited.length).filter((e) => !e.empty).length;
  return (
    <VStack spacing={10} fillWidth>
      {limited.map((e, i) => item(e, i, { progress: true, badge: remaining > 0 && i === limited.length - 1 ? remaining : 0, onPress: remaining > 0 && i === limited.length - 1 ? toggle : undefined }))}
      {open && !cfg.unfold_events ? <Pressable onPress={toggle} accessibilityLabel={s.all}><Icon name="mdi:chevron-up" size={20} color="secondary" /></Pressable> : null}
    </VStack>
  );
}


