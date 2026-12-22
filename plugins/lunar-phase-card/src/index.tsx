import { useState, type ReactNode } from "react";
import { HStack, Icon, Image, Modal, Path, Pressable, Spacer, Text, VStack, ZStack, polylinePath, useAction, useConfig, useEntity, useLayout, useLocale, useNow, useTheme, type HomaticError } from "@homatic/sdk";
import { elongation, horizontal, illumination, moonAge, moonDay, nextPhases, phaseIndex, phaseTime, type Day } from "./astro.ts";
import {
  EMOJI, FIELDS, ICONS, SECTIONS, addDays, circlePath, clamp, colourOf, dayStart, fieldOf, headerSize, isObj, labelSize, litPath, localPath, numOf, round1, starfield, str, transform,
  type Field, type Obj, type Section,
} from "./model.ts";
import { hasStrings, strings, type Strings } from "./strings.ts";

const SECTION_ICON: Record<Section, string> = { base: "mdi:moon-waning-crescent", calendar: "mdi:calendar-clock", horizon: "mdi:chart-bell-curve", full_calendar: "mdi:calendar-month" };
const HOUR = 3_600_000;

interface Palette { bg: string | undefined; text: string; muted: string; lit: string; dark: string; rim: string; accent: string; stars: boolean }

function Moon({ elong, size, south, pal }: { elong: number; size: number; south: boolean; pal: Palette }) {
  const lit = litPath(50, 50, 48, elong, south);
  const common = { viewBox: "0 0 100 100", width: size, height: size } as const;
  return (
    <ZStack width={size} height={size}>
      <Path d={circlePath(50, 50, 48)} fill={pal.dark} stroke={pal.rim} strokeWidth={1.5} {...common} />
      {lit ? <Path d={lit} fill={pal.lit} {...common} /> : null}
    </ZStack>
  );
}

export default function LunarPhaseCard() {
  const config = useConfig<Obj>();
  const { language, uses24h } = useLocale();
  const { colorScheme } = useTheme();
  const { width } = useLayout();
  const now = useNow(60_000);
  const run = useAction();

  const source = config.location_source === "entity" || config.location_source === "custom" ? config.location_source : "default";
  const locEntity = useEntity(source === "entity" ? str(config.entity) : source === "default" ? "zone.home" : undefined);
  const [section, setSection] = useState<Section | undefined>(undefined);
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [monthShift, setMonthShift] = useState(0);
  const [modal, setModal] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);

  const lang = str(config.language) && hasStrings(str(config.language)!) ? str(config.language)! : language;
  const s = strings(lang);
  const locale = str(config.language) ?? language;
  const hour12 = typeof config["12hr_format"] === "boolean" ? config["12hr_format"] : !uses24h;
  const decimals = clamp(Math.round(numOf(config.number_decimals) ?? 2), 0, 5);
  const south = config.southern_hemisphere === true;
  const miles = config.mile_unit === true;

  // Location: custom coordinates, an entity's latitude/longitude, or Home Assistant's home zone.
  const latLon = (a: Record<string, unknown>): [number, number] | undefined => { const la = numOf(a.latitude), lo = numOf(a.longitude); return la !== undefined && lo !== undefined && Math.abs(la) <= 90 && Math.abs(lo) <= 180 ? [la, lo] : undefined; };
  const where = source === "custom" ? latLon(config) : latLon(locEntity.attributes);

  const fmt = (o: Intl.DateTimeFormatOptions, t: number) => { try { return new Intl.DateTimeFormat(locale, { ...o, hour12: o.hour ? hour12 : undefined }).format(new Date(t)); } catch { return new Intl.DateTimeFormat("en", { ...o, hour12: o.hour ? hour12 : undefined }).format(new Date(t)); } };
  const time = (t: number) => fmt({ hour: "numeric", minute: "2-digit" }, t);
  const dateTime = (t: number) => fmt({ month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }, t);
  const num = (n: number, d = decimals) => { try { return new Intl.NumberFormat(locale, { minimumFractionDigits: d, maximumFractionDigits: d }).format(n); } catch { return n.toFixed(d); } };

  const t = selected ?? now;
  const elong = elongation(t);
  const phase = phaseIndex(elong);
  const compact = config.compact_view === true;
  const minimal = config.compact_mode === "minimal";

  // Palette: the original draws on a starry night sky; `theme_mode` and `hide_background` choose its look.
  const mode = config.theme_mode === "light" || config.theme_mode === "dark" ? config.theme_mode : colorScheme;
  const bgOn = config.hide_background !== true;
  const dark = mode === "dark";
  const pal: Palette = bgOn
    ? dark
      ? { bg: "#0b1026", text: "#f2f2f7", muted: "#a9b0c8", lit: "#f4f1de", dark: "#262a3c", rim: "#4a5068", accent: "#8ab4ff", stars: config.hide_starfield !== true }
      : { bg: "#e8edf8", text: "#1b2233", muted: "#55607a", lit: "#fffdf2", dark: "#8f98b3", rim: "#6b7390", accent: "#2f5bd1", stars: false }
    : { bg: undefined, text: "primary", muted: "secondary", lit: dark ? "#f4f1de" : "#f7f3e0", dark: dark ? "#3a3f55" : "#9aa2bb", rim: dark ? "#5a6180" : "#6b7390", accent: "accent", stars: false };
  const headerPt = headerSize(isObj(config.font_config) ? config.font_config.header_font_size : undefined);
  const font = isObj(config.font_config) ? config.font_config : {};
  const headerColor = colourOf(font.header_font_color) ?? pal.text;
  const labelColor = colourOf(font.label_font_color) ?? pal.muted;
  const labelPt = labelSize(font.label_font_size);
  const hideLabel = font.hide_label === true;
  const headerStyle = typeof font.header_font_style === "string" ? font.header_font_style : "capitalize";
  const labelStyle = font.label_font_style;

  // The values.
  const loc = where;
  const day = (): Day | undefined => (loc ? moonDay(dayStart(t), loc[0], loc[1]) : undefined);
  const info = (f: Field): string => {
    switch (f) {
      case "phaseName": return s.phases[phase]!;
      case "moonAge": return `${num(moonAge(t))} ${s.day}`;
      case "moonFraction": return `${num(illumination(t) * 100)} %`;
      case "azimuth": return loc ? `${num(horizontal(t, loc[0], loc[1]).az)}°` : "—";
      case "altitude": return loc ? `${num(horizontal(t, loc[0], loc[1]).alt)}°` : "—";
      case "distance": { const d = horizontal(t, 0, 0).dist * (miles ? 0.621371 : 1); return `${num(d, Math.min(decimals, 1))} ${miles ? "mi" : "km"}`; }
      case "position": {
        if (!loc) return "—";
        const a = horizontal(t, loc[0], loc[1]), b = horizontal(t + 10 * 60_000, loc[0], loc[1]);
        return a.alt < -0.5667 ? s.below : b.alt > a.alt ? s.aboveRising : s.aboveSetting;
      }
      case "moonRise": { const d = day(); return !loc ? "—" : d?.rise !== undefined ? time(d.rise) : s.none; }
      case "moonSet": { const d = day(); return !loc ? "—" : d?.set !== undefined ? time(d.set) : s.none; }
      case "moonHighest": { const d = day(); return !loc ? "—" : d?.highest !== undefined ? `${time(d.highest)} · ${num(d.highestAlt, Math.min(decimals, 1))}°` : s.none; }
      case "nextFullMoon": return dateTime(phaseTime(t, 180));
      case "nextNewMoon": return dateTime(phaseTime(t, 0));
      case "nextPhase": { const n = nextPhases(t, 1)[0]!; return `${s.quarters[n.index / 2]!}, ${dateTime(n.at)}`; }
    }
  };

  // Actions (badge).
  const go = (action: unknown) => () => {
    setFailed(null);
    if (!isObj(action) || action.action === "none") return;
    void run(action, str(config.entity)).catch((e: HomaticError) => setFailed(s.failed(e.code)));
  };

  const badge = () => {
    const iconType = config.icon_type === "emoji" || config.icon_type === "icon" ? config.icon_type : "image";
    const keys = (Array.isArray(config.state_content) ? config.state_content : config.state_content !== undefined ? [config.state_content] : ["phaseName"]).map(fieldOf).filter((x): x is Field => !!x);
    const state = (keys.length ? keys : (["phaseName"] as Field[])).map(info).join(" · ");
    const nameKey = fieldOf(config.name);
    const name = config.custom_name === true ? str(config.name) : nameKey ? s.fields[nameKey] : undefined;
    const px = 22;
    return (
      <Pressable accessibilityLabel={`${s.moon} ${state}`} onPress={go(config.tap_action)} onLongPress={go(config.hold_action)} onDoubleTap={go(config.double_tap_action)}>
        <HStack spacing={8} align="center" padding={6} background={pal.bg ?? "accent"} backgroundOpacity={pal.bg ? 1 : 0.12} cornerRadius={16}>
          {config.show_icon !== false ? (iconType === "emoji" ? <Text size={px}>{EMOJI[phase]!}</Text> : iconType === "icon" ? <Icon name={ICONS[phase]!} size={px} color={pal.accent} /> : <Moon elong={elong} size={px} south={south} pal={pal} />) : null}
          <VStack spacing={0} align="leading">
            {config.show_name === true && name ? <Text size={10} color={pal.muted} lineLimit={1}>{name}</Text> : null}
            {config.show_state !== false ? <Text size={13} weight="semibold" color={pal.text} lineLimit={1}>{state}</Text> : null}
            {failed ? <Text size={10} color="error" lineLimit={1}>{failed}</Text> : null}
          </VStack>
        </HStack>
      </Pressable>
    );
  };
  if (config.type === "custom:lunar-phase-badge") return badge();

  const W = Math.max(160, Math.round(width));
  const hide = new Set((Array.isArray(config.hide_items) ? config.hide_items : []).map(fieldOf).filter(Boolean));
  const items = FIELDS.filter((f) => !hide.has(f));
  const perPage = clamp(Math.round(numOf(config.max_data_per_page) ?? 4), 1, 12);
  const pages = Math.max(1, Math.ceil(items.length / perPage));
  const pageNow = Math.min(page, pages - 1);
  const first = SECTIONS.includes(config.default_section as Section) ? (config.default_section as Section) : "base";
  const current: Section = section ?? first;
  const today = dayStart(now);

  const hdr = (text: string) => <Text size={headerPt} weight="semibold" color={headerColor} lineLimit={1}>{transform(text, headerStyle)}</Text>;
  const caption = (text: string, key?: string) => <Text key={key} size={labelPt} color={labelColor} lineLimit={1}>{transform(text, labelStyle)}</Text>;

  // ---- sections ----
  const moonSize = compact ? (minimal ? 44 : 64) : Math.round(clamp(W * 0.33, 80, 130));
  let body: ReactNode;
  let starsH: number; // the starfield covers this much of the top: content is never shorter, so it never stretches the card

  if (current === "base") {
    const shown = items.slice(pageNow * perPage, pageNow * perPage + perPage);
    const dateLine = selected !== null ? new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date(selected)) : undefined;
    const moon = <Moon elong={elong} size={moonSize} south={south} pal={pal} />;
    const rows = compact
      ? minimal ? [] : shown.slice(0, 2)
      : shown;
    const list = (
      <VStack spacing={5} align="leading">
        {rows.map((f) => (
          <VStack key={f} spacing={0} align="leading">
            {hideLabel || (compact && config.hide_compact_label === true) ? null : caption(s.fields[f]!)}
            <Text size={Math.round(labelPt * 1.2)} weight="medium" color={pal.text} lineLimit={1}>{info(f)}</Text>
          </VStack>
        ))}
      </VStack>
    );
    const right = config.moon_position === "left" ? false : true;
    const showPager = !compact && pages > 1;
    starsH = compact ? (minimal ? 60 : 90) : 200;
    body = (
      <VStack spacing={8} align="leading" width={W - 24}>
        {hdr(s.phases[phase]!)}
        {dateLine ? (
          <HStack spacing={8}>
            {caption(dateLine)}
            <Pressable accessibilityLabel={s.today} onPress={() => setSelected(null)}><Text size={labelPt} weight="semibold" color={pal.accent}>{s.today}</Text></Pressable>
          </HStack>
        ) : null}
        <HStack spacing={14} align="center">
          {right ? [<VStack key="l">{list}</VStack>, <Spacer key="s" />, <VStack key="m">{moon}</VStack>] : [<VStack key="m">{moon}</VStack>, <VStack key="l">{list}</VStack>, <Spacer key="s" />]}
        </HStack>
        {showPager ? (
          <HStack spacing={12} align="center">
            <Pressable accessibilityLabel={s.prev} disabled={pageNow === 0} onPress={() => setPage(pageNow - 1)} padding={4}><Icon name="mdi:chevron-left" size={20} color={pageNow === 0 ? pal.muted : pal.text} /></Pressable>
            {caption(s.page(pageNow + 1, pages))}
            <Pressable accessibilityLabel={s.next} disabled={pageNow >= pages - 1} onPress={() => setPage(pageNow + 1)} padding={4}><Icon name="mdi:chevron-right" size={20} color={pageNow >= pages - 1 ? pal.muted : pal.text} /></Pressable>
          </HStack>
        ) : null}
      </VStack>
    );
  } else if (current === "calendar") {
    const list = nextPhases(t, 4);
    starsH = 200;
    body = (
        <VStack spacing={8} align="leading" width={W - 24}>
          {hdr(s.upcoming)}
          {list.map((n) => (
            <HStack key={n.at} spacing={12} align="center">
              <Moon elong={n.index * 45} size={36} south={south} pal={pal} />
              <VStack spacing={0} align="leading">
                <Text size={Math.round(labelPt * 1.2)} weight="medium" color={pal.text} lineLimit={1}>{s.quarters[n.index / 2]!}</Text>
                {caption(dateTime(n.at))}
              </VStack>
            </HStack>
          ))}
        </VStack>
    );
  } else if (current === "horizon") {
    const g = isObj(config.graph_chart_config) ? config.graph_chart_config : {};
    const dynamic = g.graph_type === "dynamic";
    const stepMin = clamp(Math.round(numOf(g.time_step_size) ?? 30), 5, 120);
    const yStep = clamp(numOf(g.y_ticks_step_size) ?? 30, 5, 90);
    const t0 = dynamic ? Math.round(t / HOUR) * HOUR - 12 * HOUR : dayStart(t);
    const H = 120, left = g.y_ticks_position === "right" ? 8 : 30, right = g.y_ticks_position === "right" ? 30 : 8, top = 8, bottom = g.show_time === false ? 8 : 22;
    const gw = W - 24, plotW = gw - left - right, plotH = H - top - bottom;
    const samples: [number, number][] = [];
    if (loc) for (let m = 0; m <= 1440; m += stepMin) samples.push([t0 + m * 60_000, horizontal(t0 + m * 60_000, loc[0], loc[1]).alt]);
    const alts = samples.map((p) => p[1]);
    const lo = Math.min(0, ...alts), hi = Math.max(0, ...alts);
    let yMin = Math.floor(lo / yStep) * yStep, yMax = Math.ceil(hi / yStep) * yStep;
    if (yMax === yMin) { yMax += yStep; yMin -= yStep; }
    const X = (ms: number) => left + ((ms - t0) / (24 * HOUR)) * plotW;
    const Y = (a: number) => top + ((yMax - a) / (yMax - yMin)) * plotH;
    const vb = `0 0 ${gw} ${H}`;
    const at = (x: number, y: number) => ({ offsetX: Math.round(x - gw / 2), offsetY: Math.round(y - H / 2) });
    const hiPoint = samples.reduce<[number, number] | undefined>((b, p) => (!b || p[1] > b[1] ? p : b), undefined);
    const children: ReactNode[] = [];
    children.push(<Path key="h0" d={`M${left} ${round1(Y(0))}L${gw - right} ${round1(Y(0))}`} stroke={pal.muted} strokeWidth={1} dash={[3, 3]} viewBox={vb} width={gw} height={H} />);
    if (g.x_ticks === true) {
      let d = "";
      for (let m = 0; m <= 1440; m += stepMin) d += `M${round1(X(t0 + m * 60_000))} ${H - bottom}L${round1(X(t0 + m * 60_000))} ${H - bottom + 4}`;
      children.push(<Path key="xt" d={d.slice(0, 8000)} stroke={pal.muted} strokeWidth={1} viewBox={vb} width={gw} height={H} />);
    }
    if (samples.length > 1) children.push(<Path key="curve" d={polylinePath(samples.map(([ms, a]) => [round1(X(ms)), round1(Y(a))] as [number, number]), { smooth: true })} stroke={pal.accent} strokeWidth={2} lineCap="round" viewBox={vb} width={gw} height={H} />);
    if (g.y_ticks === true) for (let a = yMin; a <= yMax; a += yStep) children.push(<Text key={`y${a}`} size={9} color={pal.muted} {...at(g.y_ticks_position === "right" ? gw - 14 : 14, Y(a))}>{`${a}°`}</Text>);
    if (g.show_time !== false) {
      for (let h = 0; h <= 24; h += 6) { const ms = t0 + h * HOUR; children.push(<Text key={`x${h}`} size={9} color={pal.muted} {...at(X(ms), H - 9)}>{fmt({ hour: "numeric", hour12 }, ms)}</Text>); }
    }
    const showCurrent = g.show_current !== false && loc && t >= t0 && t <= t0 + 24 * HOUR;
    if (showCurrent) children.push(<Path key="now" d={circlePath(X(t), Y(horizontal(t, loc![0], loc![1]).alt), 4)} fill={pal.accent} stroke={pal.text} strokeWidth={1} viewBox={vb} width={gw} height={H} />);
    if (g.show_highest !== false && hiPoint && hiPoint[1] > -90) children.push(<Path key="high" d={circlePath(X(hiPoint[0]), Y(hiPoint[1]), 3)} fill="#ffb74d" viewBox={vb} width={gw} height={H} />);
    const legend = g.show_legend === true ? (
      <HStack key="legend" spacing={10} align="center">
        <HStack spacing={3}><Text size={labelPt} color={pal.accent}>—</Text>{caption(s.legendAltitude)}</HStack>
        {g.show_current !== false ? <HStack spacing={3}><Text size={labelPt} color={pal.accent}>●</Text>{caption(s.legendNow)}</HStack> : null}
        {g.show_highest !== false ? <HStack spacing={3}><Text size={labelPt} color="#ffb74d">●</Text>{caption(s.legendHighest)}</HStack> : null}
      </HStack>
    ) : null;
    const alignment = g.legend_align === "left" ? "leading" : g.legend_align === "right" ? "trailing" : "center";
    const legendTop = g.legend_position === "top";
    starsH = 180;
    body = (
      <VStack spacing={8} align="leading" width={W - 24}>
        {hdr(s.sections.horizon!)}
        {legend && legendTop ? <VStack align={alignment} fillWidth>{legend}</VStack> : null}
        {loc ? <ZStack width={gw} height={H}>{children}</ZStack> : <Text size={labelPt} color={pal.muted}>{s.noLocation}</Text>}
        {legend && !legendTop ? <VStack align={alignment} fillWidth>{legend}</VStack> : null}
      </VStack>
    );
  } else {
    const base = new Date(now);
    const first = new Date(base.getFullYear(), base.getMonth() + monthShift, 1);
    const daysIn = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    const lead = (first.getDay() + 6) % 7; // Monday first
    const cell = Math.floor((W - 24) / 7);
    const rowsN = Math.ceil((lead + daysIn) / 7);
    const cells: ReactNode[][] = [];
    for (let r = 0; r < rowsN; r++) {
      const row: ReactNode[] = [];
      for (let c = 0; c < 7; c++) {
        const n = r * 7 + c - lead + 1;
        if (n < 1 || n > daysIn) { row.push(<VStack key={c} width={cell} height={Math.round(cell * 0.62) + 16} />); continue; }
        const noon = new Date(first.getFullYear(), first.getMonth(), n, 12).getTime();
        const isToday = dayStart(noon) === today;
        row.push(
          <Pressable key={c} accessibilityLabel={fmt({ dateStyle: "medium" } as Intl.DateTimeFormatOptions, noon)} onPress={() => { setSelected(isToday ? null : noon); setSection("base"); }}>
            <VStack spacing={1} align="center" width={cell} padding={1} background={isToday ? pal.accent : "none"} backgroundOpacity={0.25} cornerRadius={8}>
              <Moon elong={elongation(noon)} size={Math.round(cell * 0.62)} south={south} pal={pal} />
              <Text size={11} weight={isToday ? "bold" : "regular"} color={pal.text} lineLimit={1}>{String(n)}</Text>
            </VStack>
          </Pressable>,
        );
      }
      cells.push(row);
    }
    const mondays = [0, 1, 2, 3, 4, 5, 6].map((i) => fmt({ weekday: "narrow" }, new Date(2024, 0, 1 + i).getTime()));
    starsH = 240;
    body = (
      <VStack spacing={4} align="leading" width={W - 24}>
        <HStack spacing={6} align="center">
          <Pressable accessibilityLabel={s.prev} onPress={() => setMonthShift(monthShift - 1)} padding={4}><Icon name="mdi:chevron-left" size={20} color={pal.text} /></Pressable>
          <Text size={Math.round(headerPt * 0.8)} weight="semibold" color={headerColor} lineLimit={1}>{transform(fmt({ month: "long", year: "numeric" }, first.getTime()), headerStyle)}</Text>
          <Spacer />
          <Pressable accessibilityLabel={s.next} onPress={() => setMonthShift(monthShift + 1)} padding={4}><Icon name="mdi:chevron-right" size={20} color={pal.text} /></Pressable>
        </HStack>
        <HStack spacing={0}>{mondays.map((d, i) => <VStack key={i} width={cell} align="center"><Text size={11} color={pal.muted}>{d}</Text></VStack>)}</HStack>
        {cells.map((row, i) => <HStack key={i} spacing={0}>{row}</HStack>)}
      </VStack>
    );
  }

  // ---- menu ----
  // Icons only when asked, or when the labelled tabs wouldn't fit (a narrow card).
  const labelled = SECTIONS.reduce((a, k) => a + 16 + 4 + 12 + s.sections[k]!.length * 11 * 0.6, 0) + 6 * (SECTIONS.length - 1);
  const menuCompact = config.compact_menu_button === true || labelled > W - 24;
  const menu = config.hide_buttons === true || (compact && minimal) ? null : (
    <HStack spacing={6} align="center" width={W - 24}>
      {SECTIONS.map((k) => (
        <Pressable key={k} accessibilityLabel={s.sections[k]!} onPress={() => { if (k === "calendar" && config.calendar_modal === true) setModal(true); else { setSection(k); setPage(0); } }}>
          <HStack spacing={4} align="center" padding={6} background={current === k ? pal.accent : "none"} backgroundOpacity={0.25} cornerRadius={10}>
            <Icon name={SECTION_ICON[k]} size={16} color={current === k ? pal.accent : pal.muted} />
            {menuCompact ? null : <Text size={11} color={current === k ? pal.text : pal.muted} lineLimit={1}>{s.sections[k]!}</Text>}
          </HStack>
        </Pressable>
      ))}
    </HStack>
  );

  const bgImage = localPath(str(config.custom_background));
  const content = (
    <VStack spacing={8} align="leading" padding={12} width={W}>
      {body}
      {menu}
      {failed ? <Text size={11} color="error">{failed}</Text> : null}
    </VStack>
  );
  const sky = (
    <ZStack align="top" width={W} background={pal.bg} backgroundOpacity={1} cornerRadius={16}>
      {bgOn && bgImage ? <Image path={bgImage} width={W} height={starsH} contentMode="fill" opacity={0.6} /> : null}
      {pal.stars ? <Path d={starfield(W, starsH)} stroke="#ffffff" strokeWidth={1.6} lineCap="round" opacity={0.7} viewBox={`0 0 ${W} ${starsH}`} width={W} height={starsH} /> : null}
      {content}
    </ZStack>
  );
  return (
    <>
      {sky}
      <Modal presented={modal} title={s.sections.calendar!} onDismiss={() => setModal(false)}>
        <VStack spacing={8} align="leading" padding={12}>
          {(modal ? nextPhases(t, 4) : []).map((n) => (
            <HStack key={n.at} spacing={12} align="center">
              <Moon elong={n.index * 45} size={40} south={south} pal={pal} />
              <VStack spacing={0} align="leading">
                <Text weight="medium">{s.quarters[n.index / 2]!}</Text>
                <Text style="caption" color="secondary">{dateTime(n.at)}</Text>
              </VStack>
            </HStack>
          ))}
        </VStack>
      </Modal>
    </>
  );
}
