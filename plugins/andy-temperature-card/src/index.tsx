import { useState } from "react";
import { Chart, HStack, Icon, Path, Pressable, Spacer, Text, VStack, ZStack, entityIcon, useAction, useConfig, useEntity, useHistory, useLayout, useLocale, useNow } from "@homatic/sdk";
import { colourOf, mix } from "./colors.ts";
import {
  clamp, columnsOf, fmt, fraction, intervalFor, intervalsOf, isObj, numOf, periodOf, statsOf, str, thermometer, windowOf,
  type Obj,
} from "./model.ts";

const T = {
  en: { noEntity: "You need to define an entity.", gone: (id: string) => `Entity not available: ${id}`, unavailable: "Unavailable", min: "Min", avg: "Avg", max: "Max", noHistory: "No history", failed: "The tap action failed." },
  hu: { noEntity: "Add meg az entitást.", gone: (id: string) => `Az entitás nem elérhető: ${id}`, unavailable: "Nem elérhető", min: "Min", avg: "Átl", max: "Max", noHistory: "Nincs előzmény", failed: "A koppintási művelet nem sikerült." },
};

/** The decimals option (`unit: ""` means the entity's own unit). */
const decimalsOf = (c: Obj) => clamp(Math.round(numOf(c.decimals) ?? 1), 0, 4);

function Extra({ cfg, n, vertical }: { cfg: Obj; n: 1 | 2 | 3; vertical: boolean }) {
  const id = str(cfg[`extra_entity_${n}`]);
  const e = useEntity(id);
  const { language } = useLocale();
  if (!id) return null;
  const unit = str(e.attributes.unit_of_measurement);
  const num = numOf(e.state);
  const text = e.state === "unavailable" || e.state === "unknown" ? "–" : `${num !== undefined ? fmt(num, num % 1 === 0 ? 0 : 1, language) : e.state}${unit ? ` ${unit}` : ""}`;
  const bg = cfg[`extra_background_${n}`] !== false;
  const label = str(cfg[`extra_label_${n}`]);
  return (
    <HStack spacing={4} padding={bg ? 5 : 0} background={bg ? "off" : "none"} backgroundOpacity={0.18} cornerRadius={8}>
      <Icon name={str(cfg[`extra_icon_${n}`]) ?? entityIcon(e)} size={16} color="secondary" />
      {label ? <Text size={11} color="secondary" lineLimit={1}>{label}</Text> : null}
      <Text size={12} weight="medium" lineLimit={1}>{text}</Text>
      {vertical ? null : null}
    </HStack>
  );
}

function Column({ cfg, cw, language, now, onError, shared }: { cfg: Obj; cw: number; language: string; now: number; onError: (m: string | undefined) => void; shared: boolean }) {
  const t = language.toLowerCase().startsWith("hu") ? T.hu : T.en;
  const id = str(cfg.entity);
  const e = useEntity(id);
  const run = useAction();
  const wantStats = cfg.show_stats === true && !shared;
  const wantGraph = cfg.show_graph === true && !shared;
  const sp = windowOf(periodOf(cfg.stats_period), numOf(cfg.stats_hours) ?? 24, now);
  const gp = windowOf(periodOf(cfg.graph_period), numOf(cfg.graph_hours) ?? 24, now);
  const win = wantGraph ? gp : sp;
  const history = useHistory(id && (wantStats || wantGraph) ? id : undefined, { ...win, maxPoints: clamp(numOf(cfg.graph_max_points) ?? 160, 30, 600) });
  if (!id) return null;
  if (e.state === "unavailable" && !Object.keys(e.attributes).length) return <Text color="warning" style="subheadline">{t.gone(id)}</Text>;

  const min = numOf(cfg.min) ?? -20, max = numOf(cfg.max) ?? 40;
  const decimals = decimalsOf(cfg);
  const value = numOf(e.state);
  const unitCfg = typeof cfg.unit === "string" ? cfg.unit : "";
  const unit = unitCfg || str(e.attributes.unit_of_measurement) || "";
  const intervals = intervalsOf(cfg.intervals);
  const iv = value === undefined ? undefined : intervalFor(intervals, value);
  const f = value === undefined ? 0 : fraction(value, min, max);
  const vertical = cfg.orientation !== "horizontal";
  const scale = clamp(numOf(cfg.card_scale) ?? 1, 0.5, 2);
  const tubeLen = Math.round((vertical ? 110 : Math.max(60, cw - 120)) * (vertical ? scale : 1));
  const th = thermometer(vertical, f, tubeLen);
  const fillColour = (iv?.color ?? "#9e9e9e");
  const slices = iv?.gradient ? 6 : 1;
  const name = str(cfg.name) ?? str(e.attributes.friendly_name) ?? "Temperature";
  const vp = str(cfg.value_position) ?? "top_right";
  const shown = value === undefined ? t.unavailable : `${fmt(value, decimals, language)}${unit ? ` ${unit}` : ""}`;
  const valueSize = clamp(numOf(cfg.value_font_size) ?? 0, 0, 96) || 22;
  const valueEl = <Text size={valueSize} weight="semibold" monospacedDigit color={(iv?.value_color ?? fillColour) as never} lineLimit={1}>{shown}</Text>;
  const nameSize = clamp(numOf(cfg.name_font_size) ?? 0, 0, 96) || 14;
  const namePos = str(cfg.name_position) ?? "auto";
  const nameEl = <Text size={nameSize} weight="medium" color="secondary" lineLimit={1}>{name}</Text>;
  const top = vp.startsWith("top"), bottom = vp.startsWith("bottom"), inside = vp === "inside";
  const side = vp.endsWith("right") ? "right" : vp.endsWith("left") ? "left" : "center";

  // Statistics and graph from the history.
  const pts = history.data?.[id] ?? [];
  const values = pts.map((p) => p.v).filter((x): x is number => x !== undefined);
  const stats = wantStats ? statsOf(values) : undefined;
  const showScale = cfg.show_scale === true || cfg.scale_markers === true;
  const outline = iv?.outline ?? "#ffffff";
  const outlineColour = colourOf(outline) ?? "#ffffff";
  const glass = cfg.glass !== false;
  const extras = ([1, 2, 3] as const).filter((n) => str(cfg[`extra_entity_${n}`]));
  const extraBelow = extras.filter((n) => str(cfg[`extra_position_${n}`]) === "below");
  const extraRight = extras.filter((n) => str(cfg[`extra_position_${n}`]) !== "below");
  const tap = () => { onError(undefined); run(isObj(cfg.tap_action) ? cfg.tap_action : { action: "more-info" }, id).catch(() => onError(t.failed)); };
  const draw = (d: string, extra: Record<string, unknown>) => <Path d={d} viewBox={`0 0 ${th.w} ${th.h}`} width={th.w} height={th.h} {...(extra as object)} />;
  const sliceColour = (i: number) => (iv?.gradient ? mix(iv.gradient.from, iv.gradient.to, slices === 1 ? 0 : i / (slices - 1)) : fillColour);

  const thermo = (
    <ZStack width={th.w} height={th.h}>
      {draw(th.outline, { fill: "off", opacity: glass ? 0.14 : 0.08 })}
      {draw(th.liquid[0]!, { fill: sliceColour(slices - 1) as never })}
      {draw(th.bulb, { fill: sliceColour(0) as never })}
      {draw(th.outline, { stroke: outlineColour as never, strokeWidth: 2, lineJoin: "round", opacity: 0.9 })}
      {showScale ? draw(th.ticks.map((a) => (vertical ? `M${th.w - 6} ${a}L${th.w - 1} ${a}` : `M${th.w - a} 2L${th.w - a} 7`)).join(""), { stroke: "secondary", strokeWidth: 1 }) : null}
      {/* Inside: the number sits in the bulb (radius 17, centre 21 pt from its end); the tube is too narrow. */}
      {inside ? (
        <VStack width={th.w} height={th.h} align={vertical ? "center" : "leading"}>
          {vertical ? <Spacer /> : null}
          <VStack width={42} height={42} align="center"><Spacer /><Text size={11} weight="bold" monospacedDigit color="#ffffff" lineLimit={1}>{value === undefined ? "–" : `${fmt(value, decimals, language)}°`}</Text><Spacer /></VStack>
          {vertical ? null : <Spacer />}
        </VStack>
      ) : null}
    </ZStack>
  );
  const scaleCol = showScale && vertical ? (
    <VStack spacing={0} align="leading" height={th.h}>
      <Text size={10} color="secondary" monospacedDigit>{fmt(max, 0, language)}</Text>
      <Spacer />
      <Text size={10} color="secondary" monospacedDigit>{fmt((min + max) / 2, 0, language)}</Text>
      <Spacer />
      <Text size={10} color="secondary" monospacedDigit>{fmt(min, 0, language)}</Text>
      <Spacer minLength={24} />
    </VStack>
  ) : null;
  const headerValue = top && !inside;
  const header = (
    <HStack spacing={6}>
      {namePos === "center" || (namePos === "auto" && side === "center" && headerValue) ? <Spacer /> : null}
      {side === "left" && headerValue ? <>{valueEl}<Spacer /></> : null}
      {nameEl}
      {namePos === "center" || (namePos === "auto" && side === "center" && headerValue) ? <Spacer /> : null}
      {side === "center" && headerValue && namePos !== "center" ? <><Spacer />{valueEl}<Spacer /></> : null}
      {side === "right" && headerValue ? <><Spacer />{valueEl}</> : null}
    </HStack>
  );
  const series = pts.length > 1 ? [{ name, color: fillColour as never, x: pts.map((p) => p.t), y: pts.map((p) => p.v ?? null) }] : [];

  return (
    <Pressable onPress={tap} accessibilityLabel={`${name}: ${shown}`}>
      <VStack spacing={6} align="center" width={cw}>
        {header}
        <HStack spacing={8} align="center">{vertical ? <>{thermo}{scaleCol}</> : thermo}
          {extraRight.length ? <VStack spacing={4} align="leading">{extraRight.map((n) => <Extra key={n} cfg={cfg} n={n} vertical={vertical} />)}</VStack> : null}
        </HStack>
        {bottom ? <HStack>{side !== "left" ? <Spacer /> : null}{valueEl}{side !== "right" ? <Spacer /> : null}</HStack> : null}
        {extraBelow.length ? <HStack spacing={4}>{extraBelow.map((n) => <Extra key={n} cfg={cfg} n={n} vertical={vertical} />)}</HStack> : null}
        {stats ? (
          <HStack spacing={10}>
            {([["min", stats.min], ["avg", stats.avg], ["max", stats.max]] as const).map(([k, v]) => <Text key={k} size={11} color="secondary" monospacedDigit>{`${t[k]} ${fmt(v, decimals, language)}`}</Text>)}
          </HStack>
        ) : null}
        {wantGraph && series.length ? <Chart kind="line" smooth axes="none" height={clamp(numOf(cfg.graph_height) ?? 58, 30, 220)} width={cw - 8} lineWidth={clamp(numOf(cfg.graph_line_width) ?? 1.5, 0.5, 8)} xKind="time" series={series} accessibilityLabel={name} /> : null}
      </VStack>
    </Pressable>
  );
}

export default function Card() {
  const c = useConfig<Obj>();
  const { language } = useLocale();
  const { width } = useLayout();
  const now = useNow(60_000);
  const t = language.toLowerCase().startsWith("hu") ? T.hu : T.en;
  const [error, setError] = useState<string | undefined>();
  const cols = columnsOf(c);
  const sharedGraph = c.graph_mode === "shared" && c.show_shared_graph !== false && cols.length > 1;
  const sharedStats = c.graph_mode === "shared" && c.show_shared_stats === true && cols.length > 1;
  const ids = cols.map((x) => str(x.entity)).filter((x): x is string => !!x);
  const win = windowOf(periodOf(c.shared_graph_period), numOf(c.shared_graph_hours) ?? 24, now);
  const shist = useHistory(sharedGraph || sharedStats ? ids : undefined, { ...win, maxPoints: clamp(numOf(c.shared_graph_max_points) ?? 160, 30, 600) });
  if (!cols.length) return <Text color="error">{t.noEntity}</Text>;
  const gap = 12;
  const minW = clamp(numOf(c.shared_column_min_width) ?? numOf(c.column_min_width) ?? 120, 80, 260);
  const compact = c.compact_columns !== false && c.shared_compact_columns !== false;
  const perRow = Math.max(1, compact ? Math.min(cols.length, Math.floor((width + gap) / (minW + gap))) : Math.min(cols.length, 1));
  const cw = Math.floor((width - gap * (perRow - 1)) / perRow);
  const rows: Obj[][] = [];
  for (let i = 0; i < cols.length; i += perRow) rows.push(cols.slice(i, i + perRow));
  const COLORS = ["#22c55e", "#39c0ff", "#f59e0b", "#ef4444", "#a855f7", "#14b8a6"];
  const sharedSeries = sharedGraph ? ids.flatMap((id, i) => { const p = shist.data?.[id]; return p && p.length > 1 ? [{ name: str(cols[i]!.name) ?? id, color: COLORS[i % COLORS.length] as never, x: p.map((q) => q.t), y: p.map((q) => q.v ?? null) }] : []; }) : [];
  const allVals = Object.values(shist.data ?? {}).flat().map((p) => p.v).filter((x): x is number => x !== undefined);
  const sstats = sharedStats ? statsOf(allVals) : undefined;
  const dec = decimalsOf(cols[0]!);
  return (
    <VStack spacing={10} align="leading">
      {str(c.title) ? <Text style="headline">{str(c.title)}</Text> : null}
      {rows.map((r, i) => (
        <HStack key={i} spacing={gap} align="top">
          {r.map((col, j) => <Column key={`${i}-${j}`} cfg={sharedGraph || sharedStats ? { ...col, show_graph: false, show_stats: false } : col} cw={cw} language={language} now={now} onError={setError} shared={false} />)}
        </HStack>
      ))}
      {sstats ? <HStack spacing={12}>{([["min", sstats.min], ["avg", sstats.avg], ["max", sstats.max]] as const).map(([k, v]) => <Text key={k} size={12} color="secondary" monospacedDigit>{`${t[k]} ${fmt(v, dec, language)}`}</Text>)}</HStack> : null}
      {sharedSeries.length ? <Chart kind="line" smooth axes="none" height={clamp(numOf(c.shared_graph_height) ?? 58, 40, 220)} fillWidth lineWidth={clamp(numOf(c.shared_graph_line_width) ?? 1.5, 0.5, 8)} xKind="time" series={sharedSeries} accessibilityLabel={str(c.title) ?? "Temperature"} /> : null}
      {error ? <Text style="caption" color="error">{error}</Text> : null}
    </VStack>
  );
}
