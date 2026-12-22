import { HStack, Icon, Pressable, Progress, ScrollView, Spacer, Text, VStack, entityIcon, useAction, useCalendarEvents, useConfig, useEntities, useLayout, useLocale, useNow } from "@homatic/sdk";
import type { ColorValue, JSONValue } from "@homatic/sdk";
import { useEffect, useRef, useState } from "react";
import type { ReactElement } from "react";
import { toEv, type Ev } from "./dates.ts";
import {
  DAY, addDays, addMonths, bool, color, dateFormat, dayDiff, emptyDays, entries, finished, groupByDay, hoursText, intl, isMode, isObj, isoWeek, monthGrid, monthStart, num, pipeline,
  px, relativeText, remainingText, running, startOfDay, str, type Entry, type Fmt, type Item, type Mode, type Obj,
} from "./model.ts";
import { strings, type Strings } from "./strings.ts";

const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
const NODE_BUDGET = 420;

interface Ctx {
  cfg: Obj; s: Strings; f: Fmt; now: number; width: number; names: Map<string, string>; icons: Map<string, string>; first: number;
  tap: (kind: "tap" | "hold" | "double", i: Item) => void;
}

const nameOf = (en: Entry, c: Ctx): string => {
  const n = en.cfg.name;
  if (typeof n === "string" && n) return n;
  const friendly = c.names.get(en.id) ?? en.id;
  if (Array.isArray(n)) {
    const parts = n.filter(isObj).map((p) => (p.type === "text" ? str(p.text) : p.type === "entity" ? friendly : undefined)).filter(Boolean);
    if (parts.length) return parts.join(" ");
  }
  return friendly;
};
const titleColor = (i: Item, c: Ctx): ColorValue => color(i.en.cfg.color) ?? color(c.cfg.eventTitleColor, "primary") ?? "primary";
const finishedOpacity = (i: Item, c: Ctx): number => (bool(c.cfg.dimFinishedEvents, true) && finished(i, c.now) ? clamp(num(c.cfg.finishedEventOpacity, 0.6), 0, 1) : 1);

function Title({ i, c, size }: { i: Item; c: Ctx; size?: number }) {
  const cfg = c.cfg;
  let title = i.title;
  const max = num(cfg.titleLength, 0);
  if (max > 0 && title.length > max) title = `${title.slice(0, max)}...`;
  const parts = bool(cfg.showMultiDayEventParts, false) && i.part ? ` (${i.part.n}/${i.part.of})` : "";
  const fs = i.en.cfg.fontSize !== undefined ? px(i.en.cfg.fontSize, 14) : size;
  const w = i.en.cfg.fontWeight;
  const weight = w === "bold" || (typeof w === "number" && w >= 700) ? "bold" : w === "normal" || w === 400 ? "regular" : w === 500 || w === 600 ? "medium" : running(i, c.now) ? "bold" : "semibold";
  return (
    <HStack spacing={4} align="center">
      {bool(cfg.showEventIcon, false) ? <Icon name={str(i.en.cfg.icon) ?? c.icons.get(i.en.id) ?? "mdi:calendar"} size={16} color={titleColor(i, c)} /> : null}
      <Text weight={weight} {...(fs ? { size: clamp(fs, 8, 40) } : {})} color={titleColor(i, c)} lineLimit={bool(cfg.compactMode, false) ? 1 : 3}>{`${title}${parts}`}</Text>
    </HStack>
  );
}

function Location({ i, c, size }: { i: Item; c: Ctx; size: number }) {
  if (!i.location || !bool(c.cfg.showLocation, true)) return null;
  return (
    <HStack spacing={2} align="center">
      <Icon name="mdi:map-marker" size={clamp(size + 2, 10, 24)} color={color(c.cfg.locationIconColor, "secondary") ?? "secondary"} />
      <Text size={size} color="secondary" lineLimit={1}>{i.location}</Text>
    </HStack>
  );
}

function Description({ i, c, force }: { i: Item; c: Ctx; force?: boolean }) {
  const show = force ?? bool(i.en.cfg.showDescription, bool(c.cfg.showDescription, false));
  if (!show || !i.description) return null;
  const max = num(c.cfg.descLength, 0);
  const text = max > 0 && i.description.length > max ? `${i.description.slice(0, max)}...` : i.description;
  return <Text size={clamp(14 * num(c.cfg.descSize, 80) / 100, 8, 24)} color={color(c.cfg.descColor, "secondary") ?? "secondary"} lineLimit={4}>{text}</Text>;
}

function EventRow({ i, c, di, isNext, firstOfDay }: { i: Item; c: Ctx; di: number; isNext: boolean; firstOfDay: boolean }) {
  const { cfg, s, f, now } = c;
  const compact = bool(cfg.compactMode, false);
  const showHours = bool(i.en.cfg.showHours, bool(cfg.showHours, true)) && !i.empty;
  const hours = showHours ? hoursText(i, now, f, bool(cfg.showEndTime, true), bool(cfg.showAllDayHours, true)) : "";
  const rel = !i.empty && bool(cfg.showRelativeTime, true) && i.start > now ? relativeText(i.start, now, f) : "";
  const remaining = !i.empty && bool(cfg.showTimeRemaining, false) && i.start <= now && i.end > now ? remainingText(i.end, now, f) : "";
  const progressOn = !i.empty && di === 0 && running(i, now) && ((i.ev.allDay && bool(cfg.showFullDayProgress, false)) || (!i.ev.allDay && bool(cfg.showProgressBar, true)));
  const frac = i.ev.allDay ? (now - i.ev.start) / Math.max(1, i.ev.end - i.ev.start) : (now - i.ev.start) / Math.max(1, i.ev.end - i.ev.start);
  const showDate = bool(cfg.showEventDate, true) && (firstOfDay || bool(cfg.showDatePerEvent, false));
  const left = bool(cfg.showEventDate, true) ? (
    <VStack width={compact ? 44 : 56} align="center">
      {showDate ? <DateText ms={i.start >= i.day ? i.day : i.day} c={c} width={compact ? 44 : 56} /> : null}
    </VStack>
  ) : null;
  const hoursLine = [hours, rel ? `(${rel})` : "", remaining].filter(Boolean).join(" ");
  const calName = bool(cfg.showCalendarName, false) && i.en.cfg.name !== undefined ? nameOf(i.en, c) : "";
  const body = (
    <VStack spacing={compact ? 0 : 2} align="leading" fillWidth opacity={i.empty ? 0.7 : finishedOpacity(i, c)}>
      <HStack spacing={6} align="top">
        <VStack align="leading" fillWidth><Title i={i} c={c} size={compact ? 13 : undefined} /></VStack>
        {!i.empty && !(bool(cfg.hoursOnSameLine, false) && hours) ? <Location i={i} c={c} size={clamp(px(cfg.locationTextSize, 90) * 0.13, 9, 16)} /> : null}
      </HStack>
      {bool(cfg.hoursOnSameLine, false) && hoursLine ? <Text size={12} color="secondary">{hoursLine}</Text> : null}
      {calName ? <HStack spacing={2}><Icon name="mdi:calendar" size={12} color={color(cfg.eventCalNameColor, "secondary") ?? "secondary"} /><Text size={clamp(num(cfg.eventCalNameSize, 90) * 0.13, 8, 16)} color={color(cfg.eventCalNameColor, "secondary") ?? "secondary"}>{calName}</Text></HStack> : null}
      {!bool(cfg.hoursOnSameLine, false) && hoursLine ? <Text size={12} color="secondary">{hoursLine}</Text> : null}
      <Description i={i} c={c} />
      {progressOn ? <Progress value={clamp(frac, 0, 1)} color={color(cfg.progressBarColor, "accent") ?? "accent"} trackColor={color(cfg.progressBarBackgroundColor)} thickness={4} /> : null}
    </VStack>
  );
  return (
    <VStack spacing={2} fillWidth>
      {bool(cfg.showCurrentEventLine, false) && isNext ? <VStack height={2} fillWidth background={color(cfg.eventBarColor, "accent") ?? "accent"} backgroundOpacity={1} /> : null}
      {i.empty ? <HStack spacing={6} align="top" fillWidth>{left}{body}</HStack> : (
        <Pressable onPress={() => c.tap("tap", i)} onLongPress={() => c.tap("hold", i)} onDoubleTap={() => c.tap("double", i)} accessibilityLabel={i.title}>
          <HStack spacing={6} align="top" fillWidth>{left}{body}</HStack>
        </Pressable>
      )}
    </VStack>
  );
}

function DateText({ ms, c, width }: { ms: number; c: Ctx; width: number }) {
  const { cfg, s, now } = c;
  let text: string;
  const d = dayDiff(now, ms);
  if (bool(cfg.showTodayTomorrow, false) && d === 0) text = s.today;
  else if (bool(cfg.showTodayTomorrow, false) && d === 1) text = s.tomorrow;
  else text = dateFormat(ms, str(cfg.eventDateFormat) ?? "ddd D MMM", c.f.locale);
  const lines = text.split(/\s+/).filter(Boolean).slice(0, 3);
  return (
    <VStack align="center" spacing={0}>
      {/* A one-word label ("Tomorrow", "Übermorgen") shrinks to the column instead of being cut off. */}
      {lines.map((l, k) => <Text key={k} size={k === 1 && lines.length > 2 ? 20 : Math.max(8, Math.min(12, Math.floor(width / (0.6 * l.length))))} weight={k === 1 ? "bold" : "regular"} color={d === 0 ? "accent" : "primary"} lineLimit={1}>{l}</Text>)}
      {bool(cfg.showMonth, false) && lines.length < 3 ? <Text size={11} color="secondary">{intl(c.f.locale, { month: "short" }, ms)}</Text> : null}
    </VStack>
  );
}

function EventMode({ groups, c, hiddenCount, emptyText }: { groups: { day: number; items: Item[] }[]; c: Ctx; hiddenCount: number; emptyText: string }) {
  const { cfg, s, now } = c;
  const weekNums = bool(cfg.showWeekNumber, false);
  let week = -1, nodes = 0, cut = 0;
  const out: ReactElement[] = [];
  groups.forEach((g, di) => {
    const cost = g.items.length * 14 + 2;
    if (nodes + cost > NODE_BUDGET) { cut += g.items.filter((i) => !i.empty).length; return; }
    nodes += cost;
    const w = isoWeek(g.day);
    if (weekNums && w !== week) {
      out.push(<Text key={`w${g.day}`} size={11} color="secondary" weight="semibold">{`${s.week} ${w}`}</Text>);
      week = w;
    }
    g.items.forEach((i, k) => out.push(<EventRow key={`${g.day}:${i.key}:${k}`} i={i} c={c} di={di} firstOfDay={k === 0} isNext={di === 0 && i.start > now && (k === 0 || !(g.items[k - 1].start > now))} />));
  });
  const hidden = hiddenCount + cut;
  return (
    <VStack spacing={bool(cfg.compactMode, false) ? 2 : 6} align="leading" fillWidth>
      {out.length ? out : <Text color="secondary">{emptyText}</Text>}
      {hidden > 0 && bool(cfg.showHiddenText, true) ? <Text size={12} color="secondary">{`${hidden} ${str(cfg.hiddenEventText) ?? s.hidden}`}</Text> : null}
    </VStack>
  );
}

function MonthGrid({ c, items, anchor, selected, onSelect, inline }: { c: Ctx; items: Item[]; anchor: number; selected: number | undefined; onSelect: (d: number) => void; inline: boolean }) {
  const { cfg, now } = c;
  const g = monthGrid(anchor, c.first, bool(cfg.showLastCalendarWeek, false));
  const weekCol = bool(cfg.showWeekNumber, false) ? 22 : 0;
  const cellW = Math.floor((c.width - weekCol) / 7);
  const gridColor = color(cfg.calGridColor, "secondary") ?? "secondary";
  const byDay = new Map<number, Item[]>();
  for (const i of items) {
    const s0 = startOfDay(i.ev.start), l = Math.round((i.ev.allDay ? addDays(startOfDay(i.ev.end), -1) : startOfDay(i.ev.end - 1)) / 1);
    for (let d = s0; d <= Math.max(s0, l) && d < addDays(g.start, g.weeks * 7); d = addDays(d, 1)) {
      if (d < g.start) continue;
      const a = byDay.get(d) ?? []; a.push(i); byDay.set(d, a);
    }
  }
  const today = startOfDay(now);
  const rows: ReactElement[] = [];
  for (let w = 0; w < g.weeks; w++) {
    const wk = addDays(g.start, w * 7);
    const cells: ReactElement[] = [];
    for (let k = 0; k < 7; k++) {
      const day = addDays(wk, k);
      const evs = byDay.get(day) ?? [];
      const isToday = day === today, other = new Date(day).getMonth() !== new Date(anchor).getMonth(), sel = selected === day;
      const dow = new Date(day).getDay();
      const bg = sel ? color(cfg.calActiveEventBackgroundColor, "accent") ?? "accent" : evs.length ? color(cfg.calEventBackgroundColor, "accent") ?? "accent" : undefined;
      const icons = [...new Map(evs.map((e) => [`${c.icons.get(e.en.id)}|${e.en.cfg.icon}`, e])).values()].slice(0, 3);
      cells.push(
        <Pressable key={day} onPress={() => onSelect(day)} accessibilityLabel={intl(c.f.locale, { dateStyle: "full" }, day)}>
          <VStack spacing={1} align="center" width={cellW} height={inline ? 64 : 44} padding={1} cornerRadius={4} opacity={other ? 0.4 : 1}
            borderColor={gridColor} borderWidth={0.5} {...(bg ? { background: bg, backgroundOpacity: sel ? 0.5 : 0.25 } : dow === 6 || dow === 0 ? { background: "secondary", backgroundOpacity: 0.06 } : {})}>
            <Text size={12} weight={isToday ? "bold" : "regular"} color={isToday ? "accent" : color(cfg.calDayColor, "primary") ?? "primary"}>{String(new Date(day).getDate())}</Text>
            {inline
              ? evs.slice(0, 2).map((e, n) => <Text key={n} size={9} lineLimit={1} background={color(e.en.cfg.color) ?? (e.ev.allDay ? "accent" : "none")} backgroundOpacity={e.ev.allDay ? 0.4 : 0} color={color(e.en.cfg.color, "primary") ?? "primary"}>{e.title}</Text>)
              : <HStack spacing={1}>{icons.map((e, n) => <Icon key={n} name={str(e.en.cfg.icon) ?? c.icons.get(e.en.id) ?? "mdi:calendar"} size={11} color={color(e.en.cfg.color, "accent") ?? "accent"} />)}</HStack>}
          </VStack>
        </Pressable>,
      );
    }
    rows.push(<HStack key={w} spacing={0} align="center">{weekCol ? <Text size={9} color="secondary" width={weekCol} alignment="center">{String(isoWeek(wk))}</Text> : null}{cells}</HStack>);
  }
  const head = Array.from({ length: 7 }, (_, k) => addDays(g.start, k)).map((d) => <Text key={d} size={11} color={color(cfg.calWeekDayColor, "secondary") ?? "secondary"} alignment="center" width={cellW}>{intl(c.f.locale, { weekday: "short" }, d)}</Text>);
  return <VStack spacing={1} align="leading"><HStack spacing={0}>{weekCol ? <VStack width={weekCol} /> : null}{head}</HStack>{rows}</VStack>;
}

function Summary({ day, items, c }: { day: number; items: Item[]; c: Ctx }) {
  const { cfg, f } = c;
  const list = items.filter((i) => day >= startOfDay(i.ev.start) && day <= (i.ev.allDay ? addDays(startOfDay(i.ev.end), -1) : startOfDay(i.ev.end - 1)));
  if (!list.length) return <Text size={12} color="secondary">{c.s.noEvent}</Text>;
  return (
    <VStack spacing={4} align="leading" fillWidth>
      {list.slice(0, 12).map((i, k) => {
        const col = color(i.en.cfg.color, "accent") ?? "accent";
        const t = i.ev.allDay ? c.s.allDay : bool(i.en.cfg.showHours, bool(cfg.showHours, true)) ? `${intl(f.locale, { hour: "numeric", minute: "2-digit", hour12: !f.h24 }, i.start)}${bool(cfg.showEndTime, true) ? ` - ${intl(f.locale, { hour: "numeric", minute: "2-digit", hour12: !f.h24 }, i.end)}` : ""}` : "";
        return (
          <Pressable key={k} onPress={() => c.tap("tap", i)} onLongPress={() => c.tap("hold", i)} onDoubleTap={() => c.tap("double", i)} accessibilityLabel={i.title}>
            <HStack spacing={6} align="center" opacity={finishedOpacity(i, c)}>
              <VStack width={8} height={8} cornerRadius={4} background={col} backgroundOpacity={i.ev.allDay ? 1 : 0.5} borderColor={col} borderWidth={1} />
              <VStack align="leading" fillWidth spacing={1}>
                <Text size={13} weight="semibold" color={color(i.en.cfg.color, "primary") ?? "primary"} lineLimit={2}>{t && bool(cfg.calEventTime, true) ? `${t}  ${i.title}` : i.title}</Text>
                {bool(cfg.showLocation, true) && i.location && !bool(cfg.disableCalLocationLink, false) || (bool(cfg.showLocation, true) && i.location) ? <Location i={i} c={c} size={11} /> : null}
                <Description i={i} c={c} force={bool(cfg.calShowDescription, false)} />
              </VStack>
            </HStack>
          </Pressable>
        );
      })}
    </VStack>
  );
}

function Planner({ c, groups, ens, plannerDays }: { c: Ctx; groups: { day: number; items: Item[] }[]; ens: Entry[]; plannerDays: number }) {
  const { cfg, f } = c;
  const colW = clamp(Math.floor((c.width - 64) / Math.max(1, ens.length)), 96, 200);
  const head = (
    <HStack spacing={4} align="center">
      <VStack width={60} />
      {ens.map((e) => <Text key={e.index} size={12} weight="semibold" color={color(e.cfg.color, "accent") ?? "accent"} width={colW} lineLimit={1}>{nameOf(e, c)}</Text>)}
    </HStack>
  );
  const rows = groups.slice(0, plannerDays).map((g) => (
    <HStack key={g.day} spacing={4} align="top">
      <VStack width={60} align="leading" spacing={0}>
        <Text size={12} weight="semibold">{intl(f.locale, { weekday: "short" }, g.day)}</Text>
        <Text size={11} color="secondary">{dateFormat(g.day, "D MMM", f.locale)}</Text>
      </VStack>
      {ens.map((e) => (
        <VStack key={e.index} width={colW} align="leading" spacing={3}>
          {g.items.filter((i) => i.en.index === e.index && !i.empty).slice(0, 4).map((i, k) => (
            <Pressable key={k} onPress={() => c.tap("tap", i)} onLongPress={() => c.tap("hold", i)} onDoubleTap={() => c.tap("double", i)} accessibilityLabel={i.title}>
              <VStack spacing={0} align="leading" padding={3} cornerRadius={6} background={color(e.cfg.color, "accent") ?? "accent"} backgroundOpacity={0.12} opacity={finishedOpacity(i, c)} fillWidth>
                <Title i={i} c={c} size={12} />
                <Text size={10} color="secondary">{i.ev.allDay ? c.s.allDay : `${intl(f.locale, { hour: "numeric", minute: "2-digit", hour12: !f.h24 }, i.start)}${bool(cfg.showEndTime, true) ? ` - ${intl(f.locale, { hour: "numeric", minute: "2-digit", hour12: !f.h24 }, i.end)}` : ""}`}</Text>
              </VStack>
            </Pressable>
          ))}
        </VStack>
      ))}
    </HStack>
  ));
  return <ScrollView axis="horizontal"><VStack spacing={8} align="leading">{head}{rows}</VStack></ScrollView>;
}

// --- card ----------------------------------------------------------------------------------------------------------
export default function AtomicCalendarRevive() {
  const cfg = useConfig<Record<string, JSONValue>>() as Obj;
  const { language, uses24h } = useLocale();
  const s = strings(language);
  const now = useNow(60_000);
  const { width } = useLayout();
  const run = useAction();
  const cals = useEntities({ domain: "calendar" });
  const [modeSel, setModeSel] = useState<Mode | undefined>();
  const [offset, setOffset] = useState(0);
  const [picked, setPicked] = useState<number | undefined>();
  const [failed, setFailed] = useState(false);

  const mode: Mode = modeSel ?? (isMode(cfg.defaultMode) ? cfg.defaultMode : "Event");
  const ens = entries(cfg);
  const first = clamp(Math.floor(num(cfg.firstDayOfWeek, 1)), 0, 6) % 7;
  const today = startOfDay(now);
  const maxDays = Math.floor(num(cfg.maxDaysToShow, 7));
  const plannerDays = clamp(Math.floor(num(cfg.plannerDaysToShow, 7)), 1, 31);

  let start = today, days = 1;
  const ahead = Math.floor(num(cfg.startDaysAhead, 0));
  if (mode === "Event") {
    start = addDays(today, ahead);
    if (bool(cfg.showPastDaysOfWeek, false)) start = addDays(start, -((new Date(start).getDay() - first + 7) % 7));
    days = clamp(maxDays <= 0 ? 1 : maxDays, 1, 60);
  } else if (mode === "Planner") {
    start = bool(cfg.plannerRollingWeek, false) ? today : addDays(today, -((new Date(today).getDay() - first + 7) % 7));
    days = plannerDays;
  }
  const anchor = addMonths(startOfDay(now), offset);
  if (mode === "Calendar" || mode === "Inline") {
    const g = monthGrid(anchor, first, bool(cfg.showLastCalendarWeek, false));
    start = g.start; days = g.weeks * 7;
  }
  const ids = [...new Set(ens.map((e) => e.id))].slice(0, 16);
  const cal = useCalendarEvents(ids.length ? ids : undefined, { start, end: addDays(start, days) });
  const refreshMs = Math.max(30, num(cfg.refreshInterval, 60)) * 1000;
  const tick = useNow(refreshMs);
  const firstTick = useRef(tick);
  const refresh = cal.refresh;
  useEffect(() => { if (firstTick.current !== tick) { firstTick.current = tick; refresh(); } }, [tick, refresh]);

  const names = new Map(cals.map((e) => [e.entity_id, String(e.attributes.friendly_name ?? e.entity_id)]));
  const icons = new Map(cals.map((e) => [e.entity_id, entityIcon(e)]));
  const f: Fmt = { locale: str(cfg.language) && str(cfg.language) !== "gb" ? str(cfg.language)! : language, h24: uses24h, s, untilText: str(cfg.untilText), allDayText: str(cfg.fullDayEventText) };
  const tap = (kind: "tap" | "hold" | "double", i: Item) => {
    const a = (kind === "tap" ? { ...(isObj(cfg.tap_action) ? cfg.tap_action : { action: "more-info" }) } : isObj(cfg[`${kind === "hold" ? "hold" : "double_tap"}_action`]) ? cfg[`${kind === "hold" ? "hold" : "double_tap"}_action`] : undefined) as Obj | undefined;
    const merged = a ? { ...a, ...(isObj(i.en.cfg[`${kind === "tap" ? "tap" : kind === "hold" ? "hold" : "double_tap"}_action`]) ? (i.en.cfg[`${kind === "tap" ? "tap" : kind === "hold" ? "hold" : "double_tap"}_action`] as Obj) : {}) } : undefined;
    if (!merged || merged.action === "none") return;
    run(merged as never, i.en.id).catch(() => setFailed(true));
  };
  const c: Ctx = { cfg, s, f, now, width, names, icons, first, tap };

  if (!ens.length) return <Message title={s.noEntities} text={s.noEntitiesHint} />;
  if (cal.error) return <Message title={s.failed} text={cal.error.code === "EDENIED" ? s.denied : cal.error.code} error />;
  if (!cal.data) return <Text color="secondary">{bool(cfg.showLoader, true) ? s.loading : ""}</Text>;

  const events: Ev[] = cal.data.map(toEv);
  const { items } = pipeline(events, ens, {
    now, win: { start, days }, mode, maxDays, showMultiDay: bool(cfg.showMultiDay, false), showAllDay: bool(cfg.showAllDayEvents, true), hideDuplicates: bool(cfg.hideDuplicates, false),
    hideFinished: bool(cfg.hideFinishedEvents, false), sortBy: str(cfg.sortBy) ?? "start", allDayBottom: bool(cfg.allDayBottom, false), eventTitle: str(cfg.eventTitle),
  });

  // header
  const title = str(cfg.name);
  const toggleable = bool(cfg.enableModeChange, false) && !!title;
  const headDate = bool(cfg.showDate, false) ? dateFormat(addDays(today, bool(cfg.offsetHeaderDate, false) ? ahead : 0), str(cfg.dateFormat) ?? "LL", language) : "";
  const header = title || headDate ? (
    <HStack spacing={8} align="center">
      {title ? (toggleable
        ? <Pressable onPress={() => { setModeSel(mode === "Event" ? "Calendar" : "Event"); setPicked(undefined); }} accessibilityLabel={title}><Text style="headline" color={color(cfg.nameColor, "primary") ?? "primary"}>{title}</Text></Pressable>
        : <Text style="headline" color={color(cfg.nameColor, "primary") ?? "primary"}>{title}</Text>) : null}
      <Spacer />
      {headDate ? <Text size={12} color="secondary">{headDate}</Text> : null}
    </HStack>
  ) : null;

  let body: ReactElement;
  if (mode === "Event" || mode === "Planner") {
    const showEmpty = bool(cfg.showNoEventDays, false);
    let groups = groupByDay(items);
    if (mode === "Planner") groups = emptyDays(groups, start, days);
    else if (showEmpty) groups = emptyDays(groups, start, days);
    const emptyItem = (day: number): Item => ({ key: `e${day}`, en: ens[0], ev: { calendar: ens[0].id, summary: "", start: day, end: day, allDay: true }, title: str(cfg.noEventText) ?? s.noEvent, raw: "", start: day, end: day, day, empty: true });
    if (mode === "Event") {
      groups = groups.map((g) => (g.items.length ? g : { ...g, items: [emptyItem(g.day)] }));
      if (bool(cfg.showNoEventsForToday, false) && !groups.some((g) => g.day === start)) groups = [{ day: start, items: [emptyItem(start)] }, ...groups];
    }
    // maxEventCount / softLimit
    let hiddenCount = 0;
    const maxCount = Math.floor(num(cfg.maxEventCount, 0));
    if (mode === "Event" && maxCount > 0) {
      const real = groups.reduce((n, g) => n + g.items.filter((i) => !i.empty).length, 0);
      const soft = Math.floor(num(cfg.softLimit, 0));
      if (real > maxCount && real > maxCount + soft) {
        let left = maxCount;
        groups = groups.map((g) => { const keep = g.items.filter((i) => i.empty || left-- > 0); return { ...g, items: keep }; }).filter((g) => g.items.length > 0);
        hiddenCount = real - maxCount;
      }
    }
    const real = items.length;
    if (mode === "Event" && real === 0 && !showEmpty && !bool(cfg.showNoEventsForToday, false)) {
      if (bool(cfg.hideCardIfNoEvents, false)) return <VStack />;
      body = <Text color="secondary">{maxDays === 1 || maxDays === 0 ? str(cfg.noEventText) ?? s.noEvent : str(cfg.noEventsForNextDaysText) ?? s.noEventsNext}</Text>;
    } else body = mode === "Planner" ? <Planner c={c} groups={groups} ens={ens} plannerDays={plannerDays} /> : <EventMode groups={groups} c={c} hiddenCount={hiddenCount} emptyText={s.noEvent} />;
  } else {
    const label = intl(language, { month: "long", year: "numeric" }, anchor);
    const sel = picked ?? (offset === 0 ? today : undefined);
    body = (
      <VStack spacing={6} align="leading" fillWidth>
        <HStack spacing={8} align="center">
          <Pressable onPress={() => { setOffset(offset - 1); setPicked(undefined); }} accessibilityLabel={s.prev}><Icon name="mdi:chevron-left" size={22} color={color(cfg.calDateColor, "accent") ?? "accent"} /></Pressable>
          <Spacer />
          <Text weight="semibold" color={color(cfg.calDateColor, "primary") ?? "primary"}>{label}</Text>
          <Spacer />
          <Pressable onPress={() => { setOffset(offset + 1); setPicked(undefined); }} accessibilityLabel={s.next}><Icon name="mdi:chevron-right" size={22} color={color(cfg.calDateColor, "accent") ?? "accent"} /></Pressable>
        </HStack>
        <MonthGrid c={c} items={items} anchor={anchor} selected={sel} onSelect={(d) => setPicked(d)} inline={mode === "Inline"} />
        {sel !== undefined ? <Summary day={sel} items={items} c={c} /> : null}
      </VStack>
    );
  }
  const maxH = px(cfg.cardHeight, 0);
  const inner = <VStack spacing={8} align="leading" fillWidth>{header}{body}{failed ? <Text size={11} color="error">!</Text> : null}</VStack>;
  return maxH > 80 ? <ScrollView maxHeight={clamp(maxH, 80, 2000)}>{inner}</ScrollView> : inner;
}

function Message({ title, text, error }: { title: string; text: string; error?: boolean }) {
  return (
    <VStack spacing={4} align="leading" padding={12} background={error ? "error" : "warning"} cornerRadius={12}>
      <Text weight="semibold" color={error ? "error" : "warning"}>{title}</Text>
      <Text style="subheadline" color="secondary">{text}</Text>
    </VStack>
  );
}
