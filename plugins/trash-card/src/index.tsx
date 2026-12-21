import { HStack, Icon, Image, Spacer, Text, VStack, useCalendarEvents, useConfig, useLayout, useLocale, useNow } from "@homatic/sdk";
import type { ColorValue, JSONValue } from "@homatic/sdk";
import { useEffect, useRef } from "react";
import { DAY, startOfDay, toEv, type Ev } from "./dates.ts";
import {
  activeEvents, bool, contrastText, dropSeconds, isObj, num, patterns, str, toItems, whenText, type Item, type Obj, type Opts, type TextOpts,
} from "./model.ts";
import { strings, type Strings } from "./strings.ts";

const MAX_ITEMS = 40;
const MAX_DAYS = 60; // the calendar window of the host is 62 days

const calendars = (c: Obj): string[] => {
  const list = Array.isArray(c.entities) ? c.entities : typeof c.entity === "string" ? [c.entity] : [];
  return list.filter((e): e is string => typeof e === "string" && e.startsWith("calendar."));
};

const safeImage = (p: string | undefined): string | undefined => (p && /^\/local\/(?!.*\.\.)[A-Za-z0-9._~/-]+$/.test(p) ? p : undefined);

function Glyph({ item, size, color }: { item: Item; size: number; color: ColorValue }) {
  const pic = safeImage(item.picture);
  return pic ? <Image path={pic} contentMode="fit" width={size} height={size} /> : <Icon name={item.icon} size={size} color={color} />;
}

function Message({ title, text, color }: { title: string; text: string; color: "error" | "warning" | "secondary" }) {
  return (
    <VStack spacing={4} align="leading" padding={12} background={color === "secondary" ? "none" : color} cornerRadius={12}>
      <Text weight="semibold" color={color === "secondary" ? "secondary" : color}>{title}</Text>
      <Text style="subheadline" color="secondary">{text}</Text>
    </VStack>
  );
}

function CardItem({ item, text, cfg, vertical }: { item: Item; text: string; cfg: Obj; vertical: boolean }) {
  const bg = cfg.color_mode !== "icon";
  const ink = bg ? contrastText(item.color) : undefined;
  const label = bool(cfg.with_label, true);
  const lines = text.split("\n");
  const body = (
    <VStack spacing={2} align={vertical ? "center" : "leading"} fillWidth={vertical}>
      <Text weight="semibold" lineLimit={2} alignment={vertical ? "center" : "leading"} {...(ink ? { color: ink } : {})}>{label ? item.label : lines[0]}</Text>
      {(label ? lines : lines.slice(1)).map((l, i) => (
        <Text key={i} style="caption" lineLimit={2} alignment={vertical ? "center" : "leading"} color={ink ?? "secondary"}>{l}</Text>
      ))}
    </VStack>
  );
  const glyph = <Glyph item={item} size={24} color={bg ? (ink as ColorValue) : item.color} />;
  const frame = { padding: 10, cornerRadius: 12, fillWidth: true, background: bg ? item.color : "secondary", backgroundOpacity: bg ? 1 : 0.15 } as const;
  return vertical
    ? <VStack spacing={6} align="center" {...frame}>{glyph}{body}</VStack>
    : <HStack spacing={10} align="center" {...frame}>{glyph}{body}<Spacer /></HStack>;
}

function Chip({ item, text, cfg }: { item: Item; text: string; cfg: Obj }) {
  const bg = cfg.color_mode !== "icon";
  const ink = bg ? contrastText(item.color) : undefined;
  const label = bool(cfg.with_label, true);
  const content = text.replace(/\n/g, " ");
  return (
    <HStack spacing={6} align="center" padding={8} cornerRadius={16} background={bg ? item.color : "secondary"} backgroundOpacity={bg ? 1 : 0.15}>
      <Glyph item={item} size={16} color={bg ? (ink as ColorValue) : item.color} />
      <Text style="caption" weight="semibold" lineLimit={1} {...(ink ? { color: ink } : {})}>{label ? `${item.label} ${content}` : content}</Text>
    </HStack>
  );
}

/** Greedy rows of chips for a width, by their text length. */
export const chipRows = (widths: number[], width: number): number[][] => {
  const rows: number[][] = [];
  let used = 0;
  widths.forEach((w, i) => {
    if (!rows.length || used + w > width) { rows.push([i]); used = w; } else { rows[rows.length - 1].push(i); used += w + 8; }
  });
  return rows;
};

function IconItem({ item, days, next, size }: { item: Item; days: number; next: boolean; size: number }) {
  return (
    <VStack spacing={4} align="center" opacity={next ? 1 : 0.55}>
      <Glyph item={item} size={size} color={item.color} />
      <Text style="caption" weight="bold" monospacedDigit background={item.color} backgroundOpacity={1} cornerRadius={8} padding={3} color={contrastText(item.color)}>{String(days)}</Text>
    </VStack>
  );
}

export default function TrashCard() {
  const cfg = useConfig<Record<string, JSONValue>>() as Obj;
  const { language, uses24h } = useLocale();
  const s: Strings = strings(language);
  const now = useNow(60_000);
  const { width } = useLayout();
  const ids = calendars(cfg);
  const nextDays = Math.max(0, Math.min(MAX_DAYS - 2, Math.floor(num(cfg.next_days, 2))));
  const today = startOfDay(now);
  const refreshMs = Math.max(5, Math.min(1440, Math.floor(num(cfg.refresh_rate, 60)))) * 60_000;
  const tick = useNow(refreshMs);
  const cal = useCalendarEvents(ids.length ? ids : undefined, { start: today, end: today + (nextDays + 2) * DAY });
  const refresh = cal.refresh;
  const first = useRef(tick);
  useEffect(() => { if (first.current !== tick) { first.current = tick; refresh(); } }, [tick, refresh]);

  const pats = patterns(cfg.pattern);
  const o: Opts = {
    now, nextDays, location: str(cfg.location), onlyAllDay: bool(cfg.only_all_day_events, false), filterEvents: bool(cfg.filter_events, false),
    dropFrom: dropSeconds(cfg.drop_todayevents_from), useSummary: bool(cfg.use_summary, false), grouping: bool(cfg.event_grouping, true), patterns: pats,
  };
  const t: TextOpts = {
    hideTime: bool(cfg.hide_time_range, false), dayStyle: str(cfg.day_style) ?? "default", dayFormat: str(cfg.day_style_format), locale: language, h24: uses24h, now, s,
  };
  const title = str(cfg.name) ?? str(cfg.title);
  const pad = bool(cfg.full_size, false) ? 0 : 4;

  const head = title ? <Text style="headline">{title}</Text> : null;
  if (!ids.length) return <Message title={s.noEntities} text={s.noEntitiesHint} color="error" />;
  if (cal.error) return <Message title="Trash" text={cal.error.code === "EDENIED" ? s.denied : s.failed} color="error" />;
  if (!cal.data) return <Text color="secondary">{s.loading}</Text>;

  const events: Ev[] = cal.data.map(toEv);
  const active = activeEvents(events, o);
  const items = toItems(active, o).slice(0, MAX_ITEMS);
  const debug = bool(cfg.debug, false) ? (
    <VStack spacing={2} align="leading" padding={8} background="secondary" cornerRadius={8}>
      <Text style="caption" weight="bold">{s.debug}</Text>
      <Text style="caption" color="secondary">{`events: ${events.length}, active: ${active.length}, items: ${items.length}`}</Text>
      {items.map((it, i) => <Text key={i} style="caption" color="secondary" lineLimit={1}>{`${it.type}: ${it.ev.summary} (${new Date(it.ev.start).toISOString().slice(0, 10)})`}</Text>)}
    </VStack>
  ) : null;

  let body;
  if (!items.length) body = <Text color="secondary">{s.empty}</Text>;
  else if (cfg.card_style === "chip") {
    const texts = items.map((it) => whenText(it, t).replace(/\n/g, " "));
    const label = bool(cfg.with_label, true);
    const widths = items.map((it, i) => 30 + (label ? it.label.length + 1 : 0) * 6.5 + texts[i].length * 6.5);
    const align = cfg.alignment_style;
    body = (
      <VStack spacing={8} align={align === "center" ? "center" : align === "right" ? "trailing" : "leading"} fillWidth>
        {chipRows(widths, width - 16).map((row, r) => (
          <HStack key={r} spacing={8}>
            {align === "right" || align === "center" ? <Spacer /> : null}
            {row.map((i, k) => (
              <HStack key={i} spacing={0}>
                {align === "space" && k > 0 ? <Spacer /> : null}
                <Chip item={items[i]} text={texts[i]} cfg={cfg} />
              </HStack>
            ))}
            {align !== "right" ? <Spacer /> : null}
          </HStack>
        ))}
      </VStack>
    );
  } else if (cfg.card_style === "icon") {
    const size = Math.max(16, Math.min(64, Math.floor(num(cfg.icon_size, 40))));
    body = (
      <HStack spacing={12} align="top">
        {items.map((it, i) => <IconItem key={i} item={it} days={Math.abs(Math.round((startOfDay(it.ev.start) - today) / DAY))} next={i === 0} size={size} />)}
        <Spacer />
      </HStack>
    );
  } else {
    const per = Math.max(1, Math.min(4, Math.floor(num(cfg.items_per_row, 1))));
    const vertical = cfg.layout === "vertical";
    const rows: Item[][] = [];
    for (let i = 0; i < items.length; i += per) rows.push(items.slice(i, i + per));
    body = (
      <VStack spacing={8}>
        {rows.map((row, r) => (
          <HStack key={r} spacing={8} align="top">
            {row.map((it, i) => <CardItem key={i} item={it} text={whenText(it, t)} cfg={cfg} vertical={vertical} />)}
            {Array.from({ length: per - row.length }, (_, i) => <VStack key={`f${i}`} fillWidth />)}
          </HStack>
        ))}
      </VStack>
    );
  }
  return <VStack spacing={8} align="leading" padding={pad}>{head}{body}{debug}</VStack>;
}
