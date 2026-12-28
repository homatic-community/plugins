import { useEffect, useState } from "react";
import { HStack, Icon, Pressable, Spacer, Swipe, Text, VStack, ZStack, useAction, useConfig, useEntities, useEntity, useLayout, useLocale } from "@homatic/sdk";
import type { HassEntity } from "@homatic/sdk";
import {
  clamp, decimalsOf, isObj, levelOf, metricOf, numOf, paletteColour, profileFor, roomsOf, scaleFor, sortRooms, str, toC, type Metric, type Obj,
} from "./model.ts";
import { strings } from "./strings.ts";

const ICONS: Record<Metric, string> = { temperature: "mdi:thermometer", humidity: "mdi:water-percent", co2: "mdi:molecule-co2", pm1: "mdi:blur", pm25: "mdi:blur", pm4: "mdi:blur", pm10: "mdi:blur", co: "mdi:molecule-co" };
const VIEWS = ["range", "range_scale", "scale", "extremes"] as const;
type View = (typeof VIEWS)[number];

export default function Card() {
  const c = useConfig<Obj>();
  const { language } = useLocale();
  const { width } = useLayout();
  const lang = str(c.language) && str(c.language) !== "auto" ? str(c.language)! : language;
  const s = strings(lang);
  const run = useAction();
  const all = useEntities();
  const byId = new Map(all.map((x) => [x.entity_id, x]));
  const main = useEntity(str(c.entity));
  const rangeE = useEntity(str(c.range_entity));
  const trendE = useEntity(str(c.trend_entity));
  const [error, setError] = useState<string | undefined>();
  const [index, setIndex] = useState(0);
  const rooms = roomsOf(c.rooms);
  const show = isObj(c.show) ? c.show : {};
  const on = (k: string) => show[k] !== false;

  // Values.
  const read = (e: HassEntity | undefined) => { const n = e ? numOf(e.state) : undefined; return e && n !== undefined && e.state !== "unavailable" ? n : undefined; };
  const roomVals = rooms.map((r) => { const e = byId.get(r.entity); return { ...r, value: read(e), unit: str(e?.attributes.unit_of_measurement), e }; });
  const usable = roomVals.filter((r) => r.value !== undefined);
  const avg = usable.length ? usable.reduce((a, r) => a + r.value!, 0) / usable.length : undefined;
  const mainVal = str(c.entity) ? read(main) : undefined;
  const value = mainVal ?? avg;
  const firstE = (str(c.entity) && main.state !== "unavailable" && Object.keys(main.attributes).length ? main : undefined) ?? usable[0]?.e ?? roomVals[0]?.e;
  const metric: Metric | undefined = metricOf(firstE?.attributes.device_class, firstE?.attributes.unit_of_measurement);
  const unit = str(main.attributes.unit_of_measurement) ?? usable[0]?.unit ?? "";

  // Auto-slide.
  const views: View[] = (() => {
    const hasRange = numOf(rangeE.attributes.minimum) !== undefined && numOf(rangeE.attributes.maximum) !== undefined;
    if (Array.isArray(c.views)) {
      return c.views.map((v) => (isObj(v) ? (v.enabled === false ? undefined : str(v.type)) : str(v))).filter((v): v is View => !!v && (VIEWS as readonly string[]).includes(v));
    }
    const list: View[] = [];
    if (hasRange) list.push("range");
    list.push("scale");
    if (usable.length >= 2) list.push("extremes");
    return list;
  })();
  const startView = str(c.start_view) as View | undefined;
  const current = views.length ? views[((index % views.length) + views.length) % views.length]! : "scale";
  useEffect(() => {
    const start = startView ? views.indexOf(startView) : 0;
    if (start > 0) setIndex(start);
  }, [startView]);
  const seconds = clamp(numOf(c.rotation_seconds) ?? 14, 1, 3600);
  const slide = c.auto_slide !== false && views.length > 1;
  useEffect(() => {
    if (!slide) return;
    const t = setInterval(() => setIndex((i) => i + 1), seconds * 1000);
    return () => clearInterval(t);
  }, [slide, seconds, views.length]);

  if (!str(c.entity) && !rooms.length) return <Text color="error">{s.noSource}</Text>;
  if (value === undefined || !metric) {
    return (
      <VStack spacing={4} align="leading">
        <Text style="headline">{str(c.title) ?? s.title("temperature")}</Text>
        <Text color="warning" style="subheadline">{s.noValue}</Text>
      </VStack>
    );
  }

  const classification = c.classification;
  const { profile } = profileFor(metric, classification);
  const sizeFactor = typeof c.size === "number" ? clamp(c.size, 1, 2) : c.size === "medium" ? 1.25 : c.size === "large" ? 1.5 : 1;
  const decimals = decimalsOf(c.decimals, metric);
  const asProfile = (v: number) => (metric === "temperature" ? toC(v, unit) : v);
  const level = levelOf(profile, asProfile(value));
  const colour = paletteColour(level.color, c.palette);
  const f = (v: number) => { try { return new Intl.NumberFormat(lang, { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(v); } catch { return v.toFixed(decimals); } };
  const title = c.title === "" ? undefined : str(c.title) ?? s.title(metric);
  const subtitle = c.subtitle === "" ? undefined : str(c.subtitle) ?? (usable.length > 1 && mainVal === undefined ? s.average(usable.length) : undefined);
  const label = c.entity_label === "" ? undefined : str(c.entity_label) ?? (!str(c.entity) && rooms.length === 1 ? rooms[0]!.name : undefined);
  const icon = str(c.icon) ?? ICONS[metric];
  const accentBottom = c.accent_line === "bottom";
  const accent = <HStack width={Math.floor(width)} height={4} background={colour as never} backgroundOpacity={0.9} cornerRadius={2} />;

  // Taps.
  const act = (a: unknown, id: string | undefined, fallbackMore: boolean) => {
    setError(undefined);
    const cfg = isObj(a) ? a : fallbackMore ? { action: "more-info" } : undefined;
    if (cfg) run(cfg, id).catch(() => setError(s.failed));
  };
  const mainId = str(c.entity) ?? (rooms.length === 1 ? rooms[0]!.entity : undefined);

  // The scale.
  const showRooms = c.show && isObj(c.show) && c.show.rooms !== undefined ? c.show.rooms : "auto";
  const trend = numOf(trendE.state);
  const sw = Math.floor(width) - 8;
  const scaleView = (withRange: boolean) => {
    const vals = [value, ...usable.map((r) => asProfile(r.value!)), ...(withRange ? [numOf(rangeE.attributes.minimum), numOf(rangeE.attributes.maximum)].filter((x): x is number => x !== undefined).map(asProfile) : [])];
    const [lo, hi] = scaleFor(profile, vals);
    const x = (v: number) => clamp(((v - lo) / (hi - lo)) * sw, 0, sw);
    const band = (a: number, b: number, op: number) => <HStack width={Math.max(0, x(b) - x(a))} height={14} background={colour as never} backgroundOpacity={op} offsetX={x(a)} />;
    const opt = profile.optimal, com = profile.comfort;
    const sorted = [...usable].sort((a, b) => a.value! - b.value!);
    const markers: { v: number; k: string; big: boolean }[] = [{ v: asProfile(value), k: "now", big: true }];
    if (usable.length >= 2) { markers.push({ v: asProfile(sorted[0]!.value!), k: "lo", big: false }, { v: asProfile(sorted[sorted.length - 1]!.value!), k: "hi", big: false }); }
    return (
      <VStack spacing={4} align="leading" width={sw}>
        <ZStack align="leading" width={sw} height={22}>
          <HStack width={sw} height={14} background="off" backgroundOpacity={0.15} cornerRadius={7} offsetY={0} />
          {band(com[0], com[1], 0.25)}
          {band(opt[0], opt[1], 0.5)}
          {markers.map((m) => <HStack key={m.k} width={m.big ? 6 : 4} height={m.big ? 22 : 16} background={m.big ? "primary" : "secondary"} backgroundOpacity={1} cornerRadius={3} offsetX={x(m.v) - 3} />)}
        </ZStack>
        <HStack><Text size={11} color="secondary" monospacedDigit>{f(lo)}</Text><Spacer /><Text size={11} color="secondary">{`${s.optimal} ${f(opt[0])}–${f(opt[1])}`}</Text><Spacer /><Text size={11} color="secondary" monospacedDigit>{f(hi)}</Text></HStack>
        {usable.length >= 2 ? <Text size={11} color="secondary">{`${s.spread} ${f(sorted[sorted.length - 1]!.value! - sorted[0]!.value!)} ${unit}`}</Text> : null}
        {trend !== undefined ? <HStack spacing={4}><Icon name={trend > 0.05 ? "mdi:trending-up" : trend < -0.05 ? "mdi:trending-down" : "mdi:trending-neutral"} size={14} color="secondary" /><Text size={11} color="secondary" monospacedDigit>{`${f(trend)} ${str(trendE.attributes.unit_of_measurement) ?? ""}`}</Text></HStack> : null}
      </VStack>
    );
  };
  const extremesView = () => {
    const sorted = [...usable].sort((a, b) => a.value! - b.value!);
    if (sorted.length < 2) return <Text size={12} color="secondary">{s.needRooms}</Text>;
    const lo = sorted[0]!, hi = sorted[sorted.length - 1]!;
    const card = (r: typeof lo, k: string) => (
      <VStack spacing={2} align="leading" padding={8} background={paletteColour(levelOf(profile, asProfile(r.value!)).color, c.palette) as never} backgroundOpacity={0.2} cornerRadius={10}>
        <Text size={11} color="secondary">{k}</Text>
        <Text size={18} weight="semibold" monospacedDigit>{`${f(r.value!)} ${unit}`}</Text>
        <Text size={12} lineLimit={1}>{r.name}</Text>
      </VStack>
    );
    return <HStack spacing={8}>{card(lo, metric === "temperature" ? s.coldest : s.lowest)}{card(hi, metric === "temperature" ? s.warmest : s.highest)}</HStack>;
  };
  const rangeView = () => {
    const mn = numOf(rangeE.attributes.minimum), mx = numOf(rangeE.attributes.maximum);
    if (mn === undefined || mx === undefined) return <Text size={12} color="secondary">{s.noRange}</Text>;
    return <HStack spacing={8}>
      {([[s.min, mn, rangeE.attributes.minimum_timestamp], [s.max, mx, rangeE.attributes.maximum_timestamp]] as const).map(([k, v, ts]) => (
        <VStack key={k} spacing={2} align="leading" padding={8} background="off" backgroundOpacity={0.15} cornerRadius={10}>
          <Text size={11} color="secondary">{k}</Text>
          <Text size={18} weight="semibold" monospacedDigit>{`${f(v)} ${unit}`}</Text>
          {typeof ts === "string" ? <Text size={11} color="secondary">{new Date(ts).toLocaleTimeString(lang, { hour: "2-digit", minute: "2-digit" })}</Text> : null}
        </VStack>
      ))}
    </HStack>;
  };
  const viewEl = current === "extremes" ? extremesView() : current === "range" ? rangeView() : scaleView(current === "range_scale");

  // Chips.
  const chipsOn = showRooms === false ? false : showRooms === true ? true : !(rooms.length === 1 && !str(c.entity)) && rooms.length > 0;
  const chipRooms = chipsOn ? sortRooms(c.unavailable_rooms === undefined && show.unavailable_rooms === false ? usable : roomVals, c.room_sort) : [];
  const columns = clamp(numOf(c.room_columns) ?? Math.min(4, Math.max(1, chipRooms.length)), 1, 20);
  const chipW = Math.floor((Math.floor(width) - 8 * (columns - 1)) / columns);
  const useName = c.room_label === "name";
  const chipRows: (typeof chipRooms)[] = [];
  for (let i = 0; i < chipRooms.length; i += columns) chipRows.push(chipRooms.slice(i, i + columns));
  void sizeFactor;

  return (
    <Swipe disabled={c.swipe === false || views.length < 2} onSwipe={({ direction }) => { if (direction === "left") setIndex(index + 1); else if (direction === "right") setIndex(index - 1); }}>
      <VStack spacing={10} align="leading">
        {on("accent_line") && !accentBottom ? accent : null}
        {on("icon") || on("title") || on("pill") ? (
          <HStack spacing={8}>
            {on("icon") ? <Icon name={icon} size={24} color={colour as never} /> : null}
            {on("title") || on("subtitle") ? (
              <VStack spacing={0} align="leading">
                {on("title") && title ? <Text style="headline" lineLimit={1}>{title}</Text> : null}
                {on("subtitle") && subtitle ? <Text size={12} color="secondary" lineLimit={1}>{subtitle}</Text> : null}
              </VStack>
            ) : null}
            <Spacer />
            {on("pill") ? <Text size={12} weight="semibold" color={colour as never} background={colour as never} backgroundOpacity={0.18} cornerRadius={10} padding={5}>{s.level(level.key)}</Text> : null}
          </HStack>
        ) : null}
        {on("panel") ? (
          <VStack spacing={8} align="leading">
            <Pressable onPress={() => act(c.tap_action, mainId, true)} onLongPress={() => act(c.hold_action, mainId, true)} accessibilityLabel={`${title ?? ""} ${f(value)} ${unit}`}>
              <VStack spacing={0} align="leading">
                {on("entity_label") && label ? <Text size={12} color="secondary">{label}</Text> : null}
                <HStack spacing={4}>
                  <Text size={Math.round(44 * Math.min(1.5, sizeFactor))} weight="semibold" monospacedDigit color={colour as never}>{f(value)}</Text>
                  <Text size={18} color="secondary">{unit}</Text>
                </HStack>
              </VStack>
            </Pressable>
            {viewEl}
            {views.length > 1 ? <HStack spacing={5}>{views.map((v, i) => <HStack key={v} width={6} height={6} background={v === current ? "primary" : "off"} backgroundOpacity={v === current ? 0.8 : 0.4} cornerRadius={3} />)}</HStack> : null}
          </VStack>
        ) : null}
        {chipRows.map((row, i) => (
          <HStack key={i} spacing={8}>
            {row.map((r) => (
              <Pressable key={r.entity} onPress={() => act(r.cfg.tap_action ?? c.tap_action, r.entity, true)} onLongPress={() => act(r.cfg.hold_action ?? c.hold_action, r.entity, true)} accessibilityLabel={r.name}>
                <VStack spacing={0} align="center" width={chipW} padding={6} background={(r.value === undefined ? "off" : paletteColour(levelOf(profile, asProfile(r.value)).color, c.palette)) as never} backgroundOpacity={0.22} cornerRadius={10}>
                  <Text size={11} color="secondary" lineLimit={1}>{useName ? r.name : r.short}</Text>
                  <Text size={15} weight="semibold" monospacedDigit>{r.value === undefined ? "--" : f(r.value)}</Text>
                </VStack>
              </Pressable>
            ))}
          </HStack>
        ))}
        {on("accent_line") && accentBottom ? accent : null}
        {error ? <Text style="caption" color="error">{error}</Text> : null}
      </VStack>
    </Swipe>
  );
}
