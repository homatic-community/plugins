import type { ReactNode } from "react";
import { arcPath, Chart, HStack, Icon, Image, Path, Pressable, Text, VStack, ZStack, entityIcon, useAction, useConfig, useEntity, useHistory, useLayout, useLocale, useNow, useTemplate, type HassEntity, type HomaticError, type JSONValue } from "@homatic/sdk";
import { useState } from "react";
import {
  MAX_TEMPLATES, NEEDLES, TIME_FORMATS, arcD, at, clamp, colourOf, direction, entityUnit, formatDuration, gradientAt, isJsTemplate, isObj, isTemplate, mix, numOf, parseDuration, round2, segmentAt, segmentsOf, str,
  templatePaths, transformPath, withRendered, type Obj, type Segment,
} from "./model.ts";
import { strings } from "./strings.ts";

const SLICES = 24;
const circle = (cx: number, cy: number, r: number) => arcPath(cx, cy, r, 0, 360);

interface Level {
  id?: string; e?: HassEntity; cfg: Obj; value?: number; timeBased: boolean; min: number; max: number; segs: Segment[];
  frac: number | undefined; color?: string; text: string; unit: string; label?: string; showGauge: "none" | "inner" | "outer";
}

const UNIT_SECONDS: Record<string, number> = { ms: 0.001, s: 1, min: 60, h: 3600, d: 86400 };

/** Everything one gauge level (primary, secondary, tertiary) shows, from its config and entity. */
function levelOf(cfg: Obj, e: HassEntity | undefined, id: string | undefined, now: number, defaults: { max: number }): Level {
  const attr = str(cfg.attribute);
  const raw = e ? (attr ? e.attributes[attr] : e.state) : undefined;
  const domain = id?.split(".")[0];
  const dc = e?.attributes.device_class;
  let value = numOf(raw);
  let timeBased = false;
  let min = numOf(cfg.min) ?? 0, max = numOf(cfg.max) ?? defaults.max;
  if (e && !attr && domain === "timer") {
    timeBased = true;
    const duration = parseDuration(e.attributes.duration);
    if (e.state === "active" && typeof e.attributes.finishes_at === "string") value = Math.max(0, (Date.parse(e.attributes.finishes_at) - now) / 1000);
    else if (e.state === "paused") value = parseDuration(e.attributes.remaining) ?? 0;
    else value = e.state === "idle" ? 0 : duration ?? 0;
    if (numOf(cfg.max) === undefined && duration) max = duration;
  } else if (e && !attr && dc === "timestamp" && typeof raw === "string" && !Number.isNaN(Date.parse(raw))) {
    timeBased = true;
    value = (Date.parse(raw) - now) / 1000;
  } else if (e && !attr && dc === "duration" && value !== undefined) {
    timeBased = true;
    value *= UNIT_SECONDS[entityUnit(e)] ?? 1;
  }
  if (max === min) max = min + 1;
  const segs = segmentsOf(cfg.segments);
  const state = str(cfg.state_format) ?? "default";
  const decimals = numOf(cfg.decimals);
  const seg = value !== undefined ? segmentAt(segs, value) : undefined;
  const frac = value !== undefined ? clamp((value - min) / (max - min), 0, 1) : undefined;
  let text: string, unit = typeof cfg.unit === "string" ? cfg.unit : attr ? "" : entityUnit(e);
  const override = typeof cfg.state_text === "string" && cfg.state_text.trim() !== "" ? cfg.state_text : undefined;
  if (override !== undefined) { text = override; unit = ""; }
  else if (seg?.label !== undefined) { text = seg.label; unit = ""; }
  else if (value === undefined) { text = raw === undefined || raw === null ? "" : String(raw); unit = ""; }
  else if (timeBased && !(typeof cfg.unit === "string")) {
    text = formatDuration(value, TIME_FORMATS.includes(cfg.time_format as never) ? (cfg.time_format as string) : "digital", cfg.show_seconds !== false);
    unit = "";
  } else if (state === "direction") { text = direction(value); unit = ""; }
  else if (state === "percentage") { text = String(Math.round((frac ?? 0) * 100)); unit = "%"; }
  else text = decimals !== undefined ? value.toFixed(clamp(Math.round(decimals), 0, 10)) : typeof raw === "string" ? raw : String(round2(value));
  return {
    id, e, cfg, value, timeBased, min, max, segs, frac, color: seg?.color, text, unit: cfg.show_unit === false ? "" : unit, label: str(cfg.label),
    showGauge: cfg.show_gauge === "inner" || cfg.show_gauge === "outer" ? cfg.show_gauge : "none",
  };
}

/** The span of the gauge that is filled, as fractions of the whole sweep. */
function fillSpan(l: Level): [number, number] | undefined {
  if (l.frac === undefined) return undefined;
  if (l.cfg.inverted_mode === true) return [0, 1 - l.frac];
  if (l.cfg.start_from_zero === true) { const z = clamp((0 - l.min) / (l.max - l.min), 0, 1); return [Math.min(z, l.frac), Math.max(z, l.frac)]; }
  return [0, l.frac];
}

export default function ModernCircularGauge() {
  const raw = useConfig<Obj>();
  const paths = templatePaths(raw).slice(0, MAX_TEMPLATES);
  const rendered = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => useTemplate(paths[k] ?? null)); // eslint-disable-line react-hooks/rules-of-hooks
  const results: Record<string, string | undefined> = {};
  paths.forEach((p, k) => { results[p] = rendered[k]!.result ?? ""; });
  const config = withRendered(raw, results);

  const { language } = useLocale();
  const s = strings(language);
  const { width } = useLayout();
  const run = useAction();
  const [failed, setFailed] = useState<string | null>(null);

  const badge = config.type === "custom:modern-circular-gauge-badge";
  const secCfg: Obj = isObj(config.secondary) ? config.secondary : {};
  const terCfg: Obj = isObj(config.tertiary) ? config.tertiary : {};
  const id = str(config.entity);
  const e = useEntity(id && !isTemplate(raw.entity) ? id : undefined);
  const secId = str(secCfg.entity), terId = str(terCfg.entity);
  const sec = useEntity(secId);
  const ter = useEntity(terId);
  const hasTime = [id, secId, terId].some((x) => x?.startsWith("timer.")) || [e, sec, ter].some((x) => x.attributes.device_class === "timestamp" || x.attributes.device_class === "duration");
  const now = useNow(hasTime ? 1000 : 60_000);

  const hours = clamp(numOf(config.graph_hours_to_show) ?? 24, 1, 168);
  const pph = clamp(numOf(config.graph_points_per_hour) ?? 2, 0.1, 60);
  const graphOn = !badge && config.show_graph === true;
  const graphIds = graphOn ? [id && config.show_in_graph !== false ? id : undefined, secCfg.show_in_graph === true ? secId : undefined, terCfg.show_in_graph === true ? terId : undefined].filter((x): x is string => !!x) : [];
  const history = useHistory(graphIds.length ? graphIds : null, { hours, maxPoints: clamp(Math.round(hours * pph), 2, 1000) });

  if (!id) return <Text color="error">{s.noEntity}</Text>;
  if (isTemplate(raw.entity) || !/^[a-z_]+\.[a-z0-9_]+$/.test(id)) return <Text color="error">{s.badEntity(String(raw.entity))}</Text>;
  const jsTpl = Object.values(raw).some(isJsTemplate) || [secCfg, terCfg].some((o) => Object.values(o).some(isJsTemplate));
  const primary = levelOf(config, e, id, now, { max: 100 });
  const secondary = levelOf(secCfg, sec, secId, now, { max: 100 });
  const tertiary = levelOf(terCfg, ter, terId, now, { max: 100 });
  const secText = typeof config.secondary === "string" ? config.secondary : undefined;
  const terText = typeof config.tertiary === "string" ? config.tertiary : undefined;

  const go = (action: unknown) => () => {
    setFailed(null);
    if (isObj(action) && action.action === "none") return;
    const a: Obj = isObj(action) ? action : { action: "more-info" };
    void run(a, id).catch((err: HomaticError) => setFailed(s.failed(err.code)));
  };

  const gaugeType = config.gauge_type === "half" || config.gauge_type === "full" ? config.gauge_type : "standard";
  const S = Math.round(clamp(width - 16, 100, 320));
  const k = S / 200;
  const start = gaugeType === "standard" ? -135 : gaugeType === "half" ? -90 : config.rotate_gauge === true ? 0 : 180;
  const sweep = gaugeType === "standard" ? 270 : gaugeType === "half" ? 180 : 360;
  const vbH = gaugeType === "half" ? 58 : 100;
  const gh = Math.round((S * vbH) / 100);
  const vb = `0 0 100 ${vbH}`;
  const common = { viewBox: vb, width: S, height: gh } as const;

  const style = (cfg: Obj, which: "gauge_background_style" | "gauge_foreground_style") => (isObj(cfg[which]) ? (cfg[which] as Obj) : {});

  /** One gauge ring: track, fill (or segment colours with a needle) and the needle. */
  const ring = (l: Level, r: number, defWidth: number, key: string): ReactNode[] => {
    const out: ReactNode[] = [];
    const bg = style(l.cfg, "gauge_background_style"), fg = style(l.cfg, "gauge_foreground_style");
    const wBg = clamp(numOf(bg.width) ?? defWidth, 0.5, 30), wFg = clamp(numOf(fg.width) ?? defWidth, 0.5, 30);
    const d = arcD(50, 50, r, start, sweep );
    const smooth = l.cfg.smooth_segments === true && l.segs.length > 1;
    const adaptiveBg = bg.color === "adaptive", adaptiveFg = fg.color === "adaptive";
    const needle = l.cfg.needle === true;
    const bgOpacity = numOf(bg.opacity) ?? (adaptiveBg || (needle && l.segs.length) ? 0.5 : 0.25);
    const span = fillSpan(l);
    const slice = (from: number, to: number, color: string, w: number, opacity: number | undefined, kk: string) =>
      <Path key={kk} d={d} stroke={color} strokeWidth={w} trimStart={round2(from)} trimEnd={round2(to)} lineCap="butt" opacity={opacity} {...common} />;
    const valueAt = (f: number) => l.min + f * (l.max - l.min);
    // Track.
    if (needle && l.segs.length && !adaptiveBg) {
      // The needle replaces the fill: the track shows the segments.
      const edges = [l.min, ...l.segs.map((x) => x.from).filter((x) => x > l.min && x < l.max), l.max];
      for (let i = 0; i < edges.length - 1; i++) {
        const c = segmentAt(l.segs, edges[i]!) ?? l.segs[0]!;
        out.push(slice((edges[i]! - l.min) / (l.max - l.min), (edges[i + 1]! - l.min) / (l.max - l.min), c.color, wBg, bgOpacity === 0.5 ? 0.6 : bgOpacity, `${key}b${i}`));
      }
    } else if (adaptiveBg && smooth) {
      for (let i = 0; i < SLICES; i++) { const f0 = i / SLICES, f1 = (i + 1) / SLICES + 0.002; out.push(slice(f0, Math.min(1, f1), gradientAt(l.segs, valueAt((f0 + f1) / 2)) ?? "accent", wBg, bgOpacity, `${key}g${i}`)); }
    } else {
      const col = adaptiveBg ? l.color ?? "accent" : colourOf(bg.color) ?? "secondary";
      out.push(<Path key={`${key}bg`} d={d} stroke={col} strokeWidth={wBg} lineCap="round" opacity={bgOpacity} {...common} />);
    }
    // Fill.
    if (!needle && span && span[1] > span[0]) {
      if (adaptiveFg && smooth) {
        const n = Math.max(2, Math.ceil((span[1] - span[0]) * SLICES));
        for (let i = 0; i < n; i++) { const f0 = span[0] + ((span[1] - span[0]) * i) / n, f1 = span[0] + ((span[1] - span[0]) * (i + 1)) / n; out.push(slice(f0, f1, gradientAt(l.segs, valueAt((f0 + f1) / 2)) ?? "accent", wFg, numOf(fg.opacity), `${key}f${i}`)); }
      } else {
        const col = fg.color === "adaptive" || fg.color === undefined ? l.color ?? "accent" : colourOf(fg.color) ?? "accent";
        out.push(<Path key={`${key}fg`} d={d} stroke={col} strokeWidth={wFg} trimStart={round2(span[0])} trimEnd={round2(span[1])} lineCap="round" opacity={numOf(fg.opacity)} {...common} />);
      }
    }
    // Needle.
    if (needle && l.frac !== undefined) {
      const f = l.cfg.inverted_mode === true ? 1 - l.frac : l.frac;
      const deg = start + f * sweep;
      const [x, y] = at(50, 50, r, deg);
      const cfgN = isObj(l.cfg.needle_config) ? l.cfg.needle_config : {};
      const type = str(cfgN.type) ?? "default";
      const bw = numOf(cfgN.border_width) ?? 2, sc = numOf(cfgN.scale) ?? 1, extra = numOf(cfgN.rotate) ?? 0;
      const fill = colourOf(fg.color === "adaptive" ? undefined : fg.color) ?? l.color ?? "accent";
      const shape = type === "custom" ? str(cfgN.custom_path) : NEEDLES[type];
      const d2 = shape ? transformPath(shape, deg - 90 + extra, sc, x, y) : "";
      if (d2) out.push(<Path key={`${key}n`} d={d2} fill={type === "line" ? "none" : fill} stroke={type === "line" ? fill : "primary"} strokeWidth={type === "line" ? Math.max(1, bw) : bw / 2} lineJoin="round" {...common} />);
      else out.push(<Path key={`${key}n`} d={circle(x, y, wBg * 0.55 * sc)} fill={fill} stroke="primary" strokeWidth={bw / 2} {...common} />);
    }
    return out;
  };

  const dials: ReactNode[] = [];
  const radius = clamp(numOf(config.gauge_radius) ?? 47, 5, 60);
  const baseW = gaugeType === "half" || gaugeType === "full" ? 6 : 6;
  // combine_gauges: the full gauge is split in proportion to the two values.
  const combined = config.combine_gauges === true && gaugeType === "full" && primary.value !== undefined && secondary.value !== undefined;
  if (combined) {
    const p = Math.max(0, primary.value!), q = Math.max(0, secondary.value!), total = p + q;
    const d = arcD(50, 50, radius, start, 359.99);
    dials.push(<Path key="cbg" d={d} stroke="secondary" strokeWidth={baseW} opacity={0.25} {...common} />);
    if (total > 0) {
      dials.push(<Path key="c1" d={d} stroke={primary.color ?? "accent"} strokeWidth={baseW} trimStart={0} trimEnd={round2(p / total - 0.004)} lineCap="butt" {...common} />);
      dials.push(<Path key="c2" d={d} stroke={secondary.color ?? "warning"} strokeWidth={baseW} trimStart={round2(p / total + 0.004)} trimEnd={1} lineCap="butt" {...common} />);
    }
  } else dials.push(...ring(primary, radius, baseW, "p"));
  const inner: [Level, number, number, string][] = [[secondary, clamp(numOf(secCfg.gauge_radius) ?? 42, 5, 60), 4, "s"], [tertiary, clamp(numOf(terCfg.gauge_radius) ?? 37, 5, 60), 4, "t"]];
  for (const [l, r, w, key] of inner) {
    if (!l.id || l.showGauge === "none" || combined && key === "s") continue;
    if (l.showGauge === "inner") dials.push(...ring(l, r, w, key));
    else if (l.frac !== undefined) {
      const f = l.cfg.inverted_mode === true ? 1 - l.frac : l.frac;
      const [x, y] = at(50, 50, radius, start + f * sweep);
      dials.push(<Path key={`${key}dot`} d={circle(x, y, baseW * 0.45 + 1)} fill={l.color ?? "warning"} stroke="primary" strokeWidth={1} {...common} />);
    }
  }

  // The values in the middle.
  const base = clamp(numOf(config.state_font_size) ?? 24, 8, 96);
  const stateSize = Math.round(clamp(base * k, 10, 64));
  const small = Math.round(clamp(10 * k * 1.2, 9, 20));
  const labelPt = (cfg: Obj) => Math.round(clamp((numOf(cfg.label_font_size) ?? 0.49 * base) * k, 8, 40));
  const colorFor = (l: Level, adaptive: unknown, def: string) => (adaptive === true ? l.color ?? def : def);
  const value = (l: Level, size: number, sup: boolean, adaptive: unknown, key: string): ReactNode => (
    <HStack key={key} spacing={2} align={sup ? "top" : "bottom"}>
      {config.show_state === false && key === "p" ? null : l.cfg.show_state === false ? null : <Text size={size} weight="semibold" color={colorFor(l, adaptive, "primary")} lineLimit={1} monospacedDigit>{l.value === undefined && l.e?.state === "unavailable" && l.cfg.state_text === undefined ? s.unavailable : l.text}</Text>}
      {l.unit && l.cfg.show_unit !== false && l.cfg.show_state !== false && !(key === "p" && config.show_state === false) ? <Text size={Math.max(8, Math.round(size * 0.5))} color="secondary" lineLimit={1}>{l.unit}</Text> : null}
    </HStack>
  );
  const lines: ReactNode[] = [];
  if (terId || terText) {
    lines.push(terText ? <Text key="t" size={small} color="secondary" lineLimit={1}>{terText}</Text> : (
      <VStack key="t" spacing={0} align="center">
        {tertiary.label ? <Text size={labelPt(terCfg)} color={colorFor(tertiary, terCfg.adaptive_label_color, "secondary")} lineLimit={1}>{tertiary.label}</Text> : null}
        {value(tertiary, small, terCfg.unit_superscript === true, terCfg.adaptive_state_color, "t")}
      </VStack>
    ));
  }
  const graphBox = graphOn && history.data ? (
    <Chart key="g" kind="line" axes="none" smooth lineWidth={1.5} width={Math.round(S * 0.5)} height={Math.round(S * 0.12)}
      yMin={config.adaptive_graph_range === true ? undefined : primary.min} yMax={config.adaptive_graph_range === true ? undefined : primary.max}
      series={graphIds.map((gid, i) => ({ color: i === 0 ? primary.color ?? "accent" : "secondary", y: (history.data![gid] ?? []).map((p) => p.v ?? null) })).filter((x) => x.y.length > 1).slice(0, 3)} />
  ) : null;
  if (graphBox && (graphBox.props as { series: unknown[] }).series.length) lines.push(graphBox);
  const bigSecondary = secCfg.state_size === "big";
  lines.push(value(primary, stateSize, config.unit_superscript !== false, config.adaptive_state_color, "p"));
  if (bigSecondary && primary.label !== undefined) lines.push(<Text key="pl" size={labelPt(config)} color={colorFor(primary, config.adaptive_label_color, "secondary")} lineLimit={1}>{primary.label}</Text>);
  if (secId && secCfg.show_state !== false) {
    lines.push(bigSecondary ? (
      <VStack key="s" spacing={0} align="center">
        {value(secondary, Math.round(stateSize * 0.7), secCfg.unit_superscript === true, secCfg.adaptive_state_color, "s")}
        {secondary.label ? <Text size={labelPt(secCfg)} color={colorFor(secondary, secCfg.adaptive_label_color, "secondary")} lineLimit={1}>{secondary.label}</Text> : null}
      </VStack>
    ) : value(secondary, small, secCfg.unit_superscript === true, secCfg.adaptive_state_color, "s"));
  } else if (secText) lines.push(<Text key="s" size={small} color="secondary" lineLimit={1}>{secText}</Text>);

  // Icon, header.
  const iconOwner = config.icon_entity === "secondary" && sec ? sec : config.icon_entity === "tertiary" && ter ? ter : e;
  const iconLevel = config.icon_entity === "secondary" ? secondary : config.icon_entity === "tertiary" ? tertiary : primary;
  const iconName = str(config.icon) ?? entityIcon(iconOwner);
  const iconPct = clamp(numOf(config.icon_size) ?? 12, 4, 40);
  const iconSize = Math.round(clamp((S * iconPct) / 100, 12, 56));
  // A half gauge centres its value low in the arc, so its icon sits above the value.
  const iconY = clamp(numOf(config.icon_vertical_position) ?? (gaugeType === "half" ? 30 : 80), 0, 100);
  const iconColor = config.adaptive_icon_color === true ? iconLevel.color ?? "secondary" : "secondary";
  const picture = config.show_entity_picture === true && typeof iconOwner.attributes.entity_picture === "string";
  const showIcon = config.show_icon !== false && !badge;
  const iconNode = showIcon ? (
    <ZStack key="icon" width={S} height={gh} align="top">
      {picture
        ? <Image entity={iconOwner.entity_id} width={iconSize} height={iconSize} cornerRadius={Math.min(24, iconSize / 2)} contentMode="fill" offsetY={Math.round((gh * iconY) / 100 - iconSize / 2)} />
        : <Icon name={iconName} size={iconSize} color={iconColor} offsetY={Math.round((gh * iconY) / 100 - iconSize / 2)} />}
    </ZStack>
  ) : null;
  const nameCfg = config.name;
  const name = typeof nameCfg === "string" ? nameCfg : isObj(nameCfg) ? String(e.attributes.friendly_name ?? id) : String(e.attributes.friendly_name ?? id);
  const headerPt = Math.round(clamp((numOf(config.header_font_size) ?? 14) * k, 9, 30));
  const header = config.show_header !== false && name ? (
    <Text key="hdr" size={headerPt} weight="medium" color="primary" lineLimit={1} alignment="center" offsetY={numOf(config.header_offset) ?? 0}>{name}</Text>
  ) : null;
  const top = config.header_position === "top";

  const renderBadge = () => {
    const ring = 34;
    const common2 = { viewBox: "0 0 100 100", width: ring, height: ring } as const;
    const l = primary;
    const span = fillSpan(l);
    const dd = arcD(50, 50, 40, start, sweep );
    const fg = style(config, "gauge_foreground_style"), bg = style(config, "gauge_background_style");
    const w = clamp(numOf(bg.width) ?? 14, 2, 30);
    return (
      <Pressable accessibilityLabel={`${name} ${l.text} ${l.unit}`} onPress={go(config.tap_action)} onLongPress={go(config.hold_action)} onDoubleTap={go(config.double_tap_action)}>
        <HStack spacing={8} align="center" padding={6} background="secondary" backgroundOpacity={0.12} cornerRadius={20}>
          <ZStack width={ring} height={ring}>
            <Path d={dd} stroke={colourOf(bg.color) ?? "secondary"} strokeWidth={w} lineCap="round" opacity={numOf(bg.opacity) ?? 0.25} {...common2} />
            {span && span[1] > span[0] ? <Path d={dd} stroke={fg.color === "adaptive" || fg.color === undefined ? l.color ?? "accent" : colourOf(fg.color) ?? "accent"} strokeWidth={clamp(numOf(fg.width) ?? w, 2, 30)} trimStart={round2(span[0])} trimEnd={round2(span[1])} lineCap="round" opacity={numOf(fg.opacity)} {...common2} /> : null}
            {config.show_icon !== false ? <Icon name={iconName} size={14} color={config.adaptive_icon_color === true ? l.color ?? "secondary" : "secondary"} /> : null}
          </ZStack>
          <VStack spacing={0} align="leading">
            {config.show_name === true ? <Text size={10} color="secondary" lineLimit={1}>{name}</Text> : null}
            {config.show_state !== false ? <Text size={13} weight="semibold" color="primary" lineLimit={1}>{`${l.text}${l.unit && config.show_unit !== false ? ` ${l.unit}` : ""}`}</Text> : null}
          </VStack>
        </HStack>
      </Pressable>
    );
  };
  if (badge) return renderBadge();

  const centerShift = gaugeType === "half" ? Math.round(gh * 0.18) : gaugeType === "standard" ? -Math.round(gh * 0.04) : 0;
  return (
    <Pressable accessibilityLabel={s.gauge} onPress={go(config.tap_action)} onLongPress={go(config.hold_action)} onDoubleTap={go(config.double_tap_action)}>
      <VStack spacing={4} align="center" fillWidth>
        {top ? header : null}
        <ZStack width={S} height={gh}>
          {dials}
          {iconNode}
          <VStack spacing={1} align="center" offsetY={centerShift} width={Math.round(S * 0.62)}>{lines}</VStack>
        </ZStack>
        {top ? null : header}
        {jsTpl ? <Text style="caption" color="warning">{s.jsTemplate}</Text> : null}
        {failed ? <Text style="caption" color="error">{failed}</Text> : null}
      </VStack>
    </Pressable>
  );
}
