import { useState, type ReactNode } from "react";
import { Chart, HStack, Icon, Image, Path, Pressable, ScrollView, Spacer, Text, VStack, ZStack, useAction, useConfig, useEntities, useHistory, useLayout, useLocale, useNow, useStatistics, type HassEntity, type HomaticError } from "@homatic/sdk";
import {
  DEFAULT_INTERVALS, DAY, H, MAX_ENTITIES, MODES, applyBound, applyValues, boundOf, bucketHistory, bucketStats, bucketing, fmtDuration, fmtExpression, fmtNumber, rollingMs, samplesOf, seriesOf, statisticsPeriod, stopColor, thresholdsOf, windowOf,
  type Pick, type Pt, type Sample, type Series,
} from "./model.ts";
import * as modes from "./modes.tsx";
import { strings } from "./strings.ts";
import { boolOf, clamp, colourOf, isObj, numOf, objs, round2, str, type Obj } from "./util.ts";

const MODE_FNS: Record<string, (P: modes.P) => ReactNode> = { pie: modes.pie, ranking: modes.ranking, radialbar: modes.radialbar, polararea: modes.polararea, radar: modes.radar, gauge: modes.gauge, heatmap: modes.heatmap, calendar: modes.calendar, waterfall: modes.waterfall, histogram: modes.histogram, box: modes.box };
const KIND = { line: "line", step: "step", bar: "bar" } as const;

export default function StatisticsGraphChartCard() {
  const raw = useConfig<Obj>();
  const cfg: Obj = isObj(raw) ? raw : {};
  const { language } = useLocale();
  const s = strings(language);
  const { width } = useLayout();
  const all = useEntities();
  const run = useAction();
  const byId: Record<string, HassEntity> = Object.fromEntries(all.map((e) => [e.entity_id, e]));
  const [pick, setPick] = useState<Pick>(() => {
    const dp = boolOf(cfg.show_date_picker, false), mode = str(cfg.date_picker_default_mode) ?? (Array.isArray(cfg.date_picker_modes) ? str(cfg.date_picker_modes[0]) : undefined) ?? "day";
    const di = str(cfg.default_interval);
    return dp ? { mode, offset: 0 } : { offset: 0, interval: boolOf(cfg.show_interval_picker, false) ? di : undefined };
  });
  const [hidden, setHidden] = useState<number[]>([]);
  const [only, setOnly] = useState<number | null>(null);
  const [sel, setSel] = useState<number | null>(null);
  const [slotPick, setSlotPick] = useState<number | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  const mode = MODES.find((m) => m === cfg.chart_mode) ?? "timeline";
  const unknownMode = cfg.chart_mode !== undefined && cfg.chart_mode !== "timeline" && !MODES.some((m) => m === cfg.chart_mode);
  const series = seriesOf(cfg, byId).slice(0, MAX_ENTITIES);
  const refresh = clamp(numOf(cfg.update_interval) ?? 60, 5, 3600) * 1000;
  const now = useNow(Math.max(1000, refresh));
  const win = windowOf(cfg, now, pick);
  const tooMany = (Array.isArray(cfg.entities) ? cfg.entities.length : 0) > MAX_ENTITIES;

  // ---- which source each entity reads ----
  const cardSource = str(cfg.data_source) ?? "auto";
  const spanH = (win.end - win.start) / H;
  const useStats = (x: Series): boolean => {
    const src = str(x.def.data_source) ?? cardSource, g = bucketing(cfg, x.def).kind;
    return src === "statistics" || (src === "auto" && (spanH > 240 || (["date", "week", "month", "year"].includes(g) && spanH >= 24))) || (!!str(x.def.statistic_id) && !str(x.def.entity));
  };
  const extra = (x: Series, k: "ref_entity" | "price_entity") => str(x.def[k]);
  const histSeries = series.filter((x) => !useStats(x) && x.def.fixed_value !== true);
  const attrs = [...new Set(histSeries.map((x) => x.attribute).filter((a): a is string => !!a))].slice(0, 2);
  const extraIds = series.flatMap((x) => [extra(x, "ref_entity"), extra(x, "price_entity")]).filter((x): x is string => !!x);
  const extraStats = series.filter((x) => useStats(x)).flatMap((x) => [extra(x, "ref_entity"), extra(x, "price_entity")]).filter((x): x is string => !!x);
  const stateIds = [...new Set([...histSeries.filter((x) => !x.attribute).map((x) => x.id), ...extraIds.filter((id) => !series.some((x) => x.id === id && useStats(x)))])].slice(0, MAX_ENTITIES);
  const attrIds = (a: string | undefined) => (a ? histSeries.filter((x) => x.attribute === a).map((x) => x.id) : []);
  const statIds = [...new Set([...series.filter((x) => useStats(x)).map((x) => x.id), ...extraStats])].slice(0, MAX_ENTITIES);
  const winOpts = win.rolling ? { hours: (win.end - win.start) / H } : win.live ? { start: win.start } : { start: win.start, end: win.end };
  const maxPoints = 1000;
  const h0 = useHistory(stateIds, { ...winOpts, maxPoints });
  const h1 = useHistory(attrIds(attrs[0]), { ...winOpts, maxPoints, attribute: attrs[0] });
  const h2 = useHistory(attrIds(attrs[1]), { ...winOpts, maxPoints, attribute: attrs[1] });
  const periodSeries = series.find((x) => useStats(x));
  const st = useStatistics(statIds, { ...winOpts, period: periodSeries ? statisticsPeriod(bucketing(cfg, periodSeries.def)) : "hour" });
  const denied = [h0, h1, h2, st].some((r) => r.error);
  const loading = [h0, h1, h2, st].some((r) => r.loading && !r.data);

  // ---- data per entity ----
  const histOf = (x: Series) => (x.attribute ? (x.attribute === attrs[0] ? h1 : x.attribute === attrs[1] ? h2 : undefined) : h0)?.data?.[x.id];
  const stateMap = (x: Series): Map<string, number> | undefined => {
    if (Array.isArray(x.def.state_map) && x.def.state_map.length) return new Map(x.def.state_map.map((e, k) => [String(isObj(e) ? e.value : e), k] as const));
    return /^(binary_sensor|input_boolean|switch)\./.test(x.entity) && x.graphType !== "line" ? new Map([["off", 0], ["on", 1]]) : undefined;
  };
  const buckets = (id: string, x: Series, attribute: string | undefined, func: string): { pts: Pt[]; samples: Sample[] } => {
    const b = bucketing(cfg, x.def);
    if (stateIds.includes(id) || attrIds(attribute).includes(id)) {
      const hp = (attribute ? (attribute === attrs[0] ? h1 : h2) : h0).data?.[id];
      const samples = samplesOf(hp, attribute, id === x.id ? stateMap(x) : undefined);
      return { samples, pts: bucketHistory(samples, b, win.start, win.end, func, boolOf(x.def.break_on_null, false)) };
    }
    const rows = st.data?.[id] ?? [];
    return { samples: rows.map((r) => ({ t: r.start, v: r.mean ?? r.state ?? r.sum ?? 0 })), pts: bucketStats(rows, b, win.start, win.end, func) };
  };
  const built = series.map((x) => {
    const own = useStats(x) ? buckets(x.id, x, undefined, x.func) : x.def.fixed_value === true ? { pts: [], samples: [] } : buckets(x.id, x, x.attribute, x.func);
    const ref = extra(x, "ref_entity"), price = extra(x, "price_entity");
    const exOf = (id: string | undefined) => (id ? buckets(id, { ...x, id, attribute: undefined }, undefined, str(x.def.ref_entity) === id ? "avg" : "last").pts : undefined);
    let pts = own.pts;
    if (x.def.fixed_value === true) { const v = numOf(byId[x.entity]?.state); pts = v === undefined ? [] : [{ t: win.start, v }, { t: win.end, v }]; }
    pts = applyValues(pts, x, { ref: exOf(ref), price: exOf(price) });
    return { pts, samples: own.samples };
  });
  const pts = built.map((b) => b.pts), samples = built.map((b) => b.samples);
  const histRaw = series.map((x) => histOf(x) ?? []);

  const fmtV = (i: number, v: number) => {
    const x = series[i]!, ax = x.def.y_axis === "secondary" ? str(cfg.y2_axis_format) : str(cfg.y_axis_format);
    void ax;
    return fmtNumber(v, numOf(x.def.decimals) ?? 1, language, x.def.number_format);
  };
  const act = (a: unknown, id: string | undefined) => { setFailed(null); if (!isObj(a) || a.action === "none") return; void run(a, id).catch((e: HomaticError) => setFailed(s.failed(e.code))); };
  const tapEntity = (i: number) => { const x = series[i]; if (x) act(x.def.tap_action ?? { action: "more-info" }, x.entity); };

  if (!series.length) return <Text color="error">{s.noEntities}</Text>;

  const W = Math.round(width - 8);
  const height = Math.round(clamp(numOf(cfg.height) ?? 150, 40, 600));
  const sparkline = cfg.sparkline === true && mode === "timeline";
  const visible = series.filter((x) => x.def.show_graph !== false && !hidden.includes(x.idx) && (only === null || only === x.idx));
  const lang = language;
  const P: modes.P = { W, height, series: series.filter((x) => visible.includes(x) || mode === "gauge"), pts: [], samples: [], hist: [], cfg, lang, s, ents: {} as never, win, now, fmt: fmtV, tap: tapEntity, pick: slotPick, setPick: setSlotPick };
  P.pts = P.series.map((x) => pts[x.idx]!); P.samples = P.series.map((x) => samples[x.idx]!); P.hist = P.series.map((x) => histRaw[x.idx]!);
  // modes index by position in P.series, so remap the tap handler
  P.tap = (k) => tapEntity(P.series[k]!.idx);
  P.fmt = (k, v) => fmtV(P.series[k]!.idx, v);

  // ---- helpers for rows ----
  const statOf = (i: number, f: string): number | undefined => {
    const v = pts[i]!.map((p) => p.v).filter((x): x is number => x !== null);
    if (!v.length) return undefined;
    return f === "min" ? Math.min(...v) : f === "max" ? Math.max(...v) : f === "first" ? v[0] : f === "last" ? v[v.length - 1] : f === "sum" ? v.reduce((a, b) => a + b, 0) : v.reduce((a, b) => a + b, 0) / v.length;
  };
  const liveOf = (x: Series): number | undefined => { const e = byId[x.entity]; return e ? numOf(x.attribute ? e.attributes[x.attribute] : e.state) : undefined; };
  const withUnit = (x: Series, t: string) => (x.unit ? `${t} ${x.unit}` : t);
  const dateText = (t: number) => { try { return new Date(t).toLocaleString(language, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }); } catch { return new Date(t).toISOString(); } };

  // ---- timeline ----
  const timeline = (): ReactNode => {
    const strips = series.filter((x) => x.graphType === "state_strip" && !hidden.includes(x.idx));
    const plotted = visible.filter((x) => x.graphType !== "state_strip" && x.graphType !== "candlestick").slice(0, 8);
    const candles = visible.filter((x) => x.graphType === "candlestick");
    const stacked = cfg.stacked === true;
    const perCap = Math.max(10, Math.floor(2000 / Math.max(1, plotted.length)));
    const groups = new Map<string, number[]>();
    const cum = new Map<number, (number | null)[]>();
    if (stacked) for (const x of plotted) { if (x.def.stacked === false) continue; const g = str(x.def.stack_group) ?? ""; (groups.get(g) ?? groups.set(g, []).get(g)!).push(x.idx); }
    const base = (x: Series) => {
      const p = pts[x.idx]!, step = Math.max(1, Math.ceil(p.length / perCap));
      return p.filter((_, k) => k % step === 0 || k === p.length - 1);
    };
    const times = (x: Series) => base(x).map((q) => q.t);
    const chartSeries = (stacked ? [...plotted].reverse() : plotted).map((x) => {
      const bp = base(x);
      let ys = bp.map((q) => q.v);
      const grp = [...groups.values()].find((g) => g.includes(x.idx));
      if (grp) { const below = grp.filter((j) => j < x.idx).map((j) => pts[j]!); ys = bp.map((q) => { if (q.v === null) return null; let t = q.v; for (const o of below) { const m = [...o].reverse().find((z) => z.t <= q.t && z.v !== null); t += m?.v ?? 0; } return t; }); }
      cum.set(x.idx, ys);
      const th = thresholdsOf(x.def.color_thresholds);
      const lastV = [...ys].reverse().find((v) => v !== null) ?? 0;
      let color = x.color;
      if (th.enabled && (str(x.def.color) === "threshold" || !x.def.color)) color = stopColor(th, lastV) ?? color;
      const rf = isObj(x.def.rise_fall_colors) && x.def.rise_fall_colors.enabled !== false ? x.def.rise_fall_colors : undefined;
      if (rf) { const vals = ys.filter((v): v is number => v !== null); const d = vals.length > 1 ? vals[vals.length - 1]! - vals[0]! : 0; color = (d > 0 ? colourOf(rf.increase) ?? "#2ecc71" : d < 0 ? colourOf(rf.decrease) ?? "#e74c3c" : colourOf(rf.stable) ?? "#95a5a6"); }
      const fill = x.def.show_fill !== false && x.def.show_line !== false;
      const kind = x.graphType === "bar" ? "bar" : x.graphType === "step" ? "step" : fill ? "area" : "line";
      void KIND;
      const first = ys.findIndex((v) => v !== null);
      return { name: x.name, color, kind: kind as "area", x: bp.map((q) => q.t), y: x.def.y_axis === "independent" ? normalise(ys) : ys.map((v) => (v === null ? null : round2(v))), _first: first };
    }).filter((c) => c.y.some((v) => v !== null));
    for (const c of chartSeries) delete (c as Partial<{ _first: number }>)._first;
    const all = chartSeries.flatMap((c) => c.y.filter((v): v is number => v !== null));
    const lowB = boundOf(cfg.lower_bound, byId), upB = boundOf(cfg.upper_bound, byId);
    const yMin = applyBound(lowB, all.length ? Math.min(...all) : undefined, "min"), yMax = applyBound(upB, all.length ? Math.max(...all) : undefined, "max");
    const thresholds: { value: number; color?: string; label?: string }[] = [];
    for (const a of objs(cfg.annotations)) {
      const t = str(a.type), val = boundOf(a.value, byId)?.value, c = colourOf(a.color) ?? "warning";
      if (t === "threshold" && val !== undefined) thresholds.push({ value: val, color: c, ...(str(a.label) ? { label: str(a.label)!.slice(0, 40) } : {}) });
      if (t === "band" && val !== undefined) { thresholds.push({ value: val, color: c }); const e = boundOf(a.value_end, byId)?.value; if (e !== undefined) thresholds.push({ value: e, color: c, ...(str(a.label) ? { label: str(a.label)!.slice(0, 40) } : {}) }); }
    }
    for (const x of plotted) if (x.def.show_average === true) { const m = statOf(x.idx, "avg"); if (m !== undefined) thresholds.push({ value: round2(m), color: x.color }); }
    const axes = (cfg.show_x_axis === false ? "" : "x") + (cfg.show_y_axis === false ? "" : "y");
    const chartAxes = sparkline ? "none" : axes === "xy" ? "both" : axes === "x" ? "x" : axes === "y" ? "y" : "none";
    const smooth = plotted.some((x) => x.def.smooth !== false);
    const lw = numOf(plotted[0]?.def.line_width) ?? 2.5;
    const drawn = stacked ? [...plotted].reverse() : plotted;
    const onSelect = ({ series: si, index }: { series: number; index: number }) => { const t = times(drawn[si]!)[index]; setSel(t ?? null); };
    const tooltipRows = (t: number) => {
      const rows = plotted.map((x) => { const ys = cum.get(x.idx) ?? [], ts = times(x); let bi = 0, bd = Infinity; ts.forEach((tt, k) => { if (Math.abs(tt - t) < bd) { bd = Math.abs(tt - t); bi = k; } }); const own = pts[x.idx]![0] ? base(x)[bi]?.v : null; void ys; return { x, v: own ?? null }; }).filter((r) => r.v !== null);
      const order = str(cfg.tooltip_order) ?? "default";
      const ordered = order === "reverse" ? [...rows].reverse() : order === "value_desc" ? [...rows].sort((a, b) => b.v! - a.v!) : order === "value_asc" ? [...rows].sort((a, b) => a.v! - b.v!) : rows;
      return <VStack spacing={2} align="leading" background="secondary" backgroundOpacity={0.1} cornerRadius={8} padding={6}>
        <Text style="caption" color="secondary">{dateText(t)}</Text>
        {ordered.filter((r) => r.x.def.hide_on_tooltip !== true).map((r) => <HStack key={r.x.idx} spacing={4}><Text style="caption" color={r.x.color} lineLimit={1}>{str(r.x.def.tooltip_name) ?? r.x.name}</Text><Spacer /><Text style="caption" monospacedDigit>{withUnit(r.x, fmtV(r.x.idx, r.v!))}</Text></HStack>)}
        {cfg.show_tooltip_total !== false && rows.length > 1 ? <HStack spacing={4}><Text style="caption" weight="semibold">{s.total}</Text><Spacer /><Text style="caption" weight="semibold" monospacedDigit>{fmtV(0, rows.reduce((a, r) => a + r.v!, 0))}</Text></HStack> : null}
      </VStack>;
    };
    const tip = sel !== null && cfg.show_tooltip !== false ? tooltipRows(sel) : null;
    const empty = !chartSeries.length && !candles.length;
    return <VStack spacing={6} align="leading">
      {empty ? <Text color="secondary" style="caption">{loading ? s.loading : s.noData}</Text> : chartSeries.length ? (
        <Chart series={chartSeries} xKind="time" kind="line" axes={chartAxes} smooth={smooth} lineWidth={clamp(lw, 0.5, 8)} height={sparkline ? clamp(numOf(cfg.height) ?? 40, 20, 200) : height} fillWidth
          {...(yMin !== undefined ? { yMin } : {})} {...(yMax !== undefined ? { yMax } : {})} {...(thresholds.length ? { thresholds: thresholds.slice(0, 8) } : {})} onSelect={sparkline ? undefined : onSelect} accessibilityLabel={str(cfg.card_header)} />
      ) : null}
      {candles.length ? candlesticks(candles, W, height) : null}
      {tip}
      {strips.length ? modes.stateRows(P, strips.map((x) => ({ s: x, i: P.series.indexOf(x) })).filter((r) => r.i >= 0), false) : null}
    </VStack>;
  };
  const normalise = (ys: (number | null)[]) => { const v = ys.filter((x): x is number => x !== null), lo = Math.min(...v), hi = Math.max(...v); return ys.map((x) => (x === null ? null : round2(((x - lo) / (hi - lo || 1)) * 100))); };
  const candlesticks = (list: Series[], w: number, h: number): ReactNode => {
    const x0 = list[0]!, bucketMs = Math.max(H / 2, (win.end - win.start) / 40), n = Math.max(1, Math.ceil((win.end - win.start) / bucketMs));
    const sm = samples[x0.idx]!;
    const cs: { o: number; h: number; l: number; c: number }[] = [];
    for (let b = 0; b < n; b++) { const t0 = win.start + b * bucketMs, v = sm.filter((q) => q.t >= t0 && q.t < t0 + bucketMs).map((q) => q.v); const prev = [...sm].reverse().find((q) => q.t < t0); if (!v.length && !prev) continue; const all = [...(prev ? [prev.v] : []), ...v]; cs.push({ o: all[0]!, h: Math.max(...all), l: Math.min(...all), c: all[all.length - 1]! }); }
    if (!cs.length) return null;
    const lo = Math.min(...cs.map((c) => c.l)), hi = Math.max(...cs.map((c) => c.h)), slot = (w - 4) / n, bw = Math.max(2, slot - 2), f = (v: number) => round2(h - 4 - ((v - lo) / (hi - lo || 1)) * (h - 8));
    const rf = isObj(x0.def.rise_fall_colors) ? x0.def.rise_fall_colors : {};
    const up = colourOf(rf.increase) ?? "#2ecc71", dn = colourOf(rf.decrease) ?? "#e74c3c";
    const ups = cs.map((c, k) => ({ c, k })).filter((x) => x.c.c >= x.c.o), dns = cs.map((c, k) => ({ c, k })).filter((x) => x.c.c < x.c.o);
    const d = (arr: typeof ups) => arr.map(({ c, k }) => { const x = 2 + k * slot + 1, cx = x + bw / 2; return `M${round2(cx)} ${f(c.h)}V${f(c.l)}M${round2(x)} ${f(Math.max(c.o, c.c))}h${round2(bw)}v${round2(Math.max(1, Math.abs(f(c.o) - f(c.c))))}h${round2(-bw)}Z`; }).join("");
    return <ZStack width={w} height={h}><Path d={d(ups)} stroke={up} fill={up} strokeWidth={1} viewBox={`0 0 ${w} ${h}`} width={w} height={h} /><Path d={d(dns)} stroke={dn} fill={dn} strokeWidth={1} viewBox={`0 0 ${w} ${h}`} width={w} height={h} /></ZStack>;
  };
  const scatter = (): ReactNode => {
    if (series.length < 2) return <Text color="error">{s.noEntities}</Text>;
    const a = pts[0]!.filter((p) => p.v !== null), b = pts[1]!.filter((p) => p.v !== null);
    const xs: number[] = [], ys: number[] = [];
    for (const p of a) { const q = b.reduce<Pt | undefined>((best, c) => (Math.abs(c.t - p.t) <= 300_000 && (!best || Math.abs(c.t - p.t) < Math.abs(best.t - p.t)) ? c : best), undefined); if (q) { xs.push(round2(p.v!)); ys.push(round2(q.v!)); } }
    const step = Math.max(1, Math.ceil(xs.length / 1000));
    return xs.length ? <Chart series={[{ name: series[1]!.name, color: series[1]!.color, kind: "scatter", x: xs.filter((_, k) => k % step === 0), y: ys.filter((_, k) => k % step === 0) }]} xKind="index" height={height} fillWidth axes={cfg.show_y_axis === false && cfg.show_x_axis === false ? "none" : "both"} /> : <Text color="secondary" style="caption">{s.noData}</Text>;
  };

  // ---- body ----
  let body: ReactNode;
  if (mode === "timeline") body = timeline();
  else if (mode === "scatter") body = scatter();
  else if (mode === "state_timeline") body = modes.stateRows(P, P.series.map((x, i) => ({ s: x, i })));
  else body = MODE_FNS[mode]!(P);

  // ---- header, state rows, legend, pickers ----
  const th0 = thresholdsOf(series[0]!.def.color_thresholds);
  const iconColor = cfg.card_icon_color === "threshold" && liveOf(series[0]!) !== undefined ? stopColor(th0, liveOf(series[0]!)!) : colourOf(cfg.card_icon_color);
  const battery = str(cfg.battery_entity) ? byId[str(cfg.battery_entity)!] : undefined;
  const battLevel = battery ? numOf(battery.state) : undefined;
  const lowThr = boundOf(cfg.battery_low_threshold, byId)?.value ?? 20;
  const headerText = str(cfg.card_header);
  const alignH = str(cfg.align_header) ?? "left";
  const iconNode = str(cfg.card_icon_image)?.startsWith("/local/") ? <Image key="ii" path={str(cfg.card_icon_image)!} width={24} height={24} /> : str(cfg.card_icon) ? <Icon key="ic" name={str(cfg.card_icon)!} size={clamp(parseFloat(String(cfg.card_icon_size ?? "22")) || 22, 8, 64)} color={iconColor ?? "accent"} /> : null;
  const headerFont = parseFloat(String(cfg.card_header_size ?? "")) || undefined;
  const title = headerText ? <Text key="t" style="headline" size={headerFont ? clamp(headerFont, 8, 96) : undefined} color={colourOf(cfg.card_header_color)} weight={Number(cfg.card_header_weight) >= 600 || cfg.card_header_weight === "bold" ? "bold" : undefined} lineLimit={2}>{headerText}</Text> : null;
  const battNode = battLevel !== undefined ? <HStack key="b" spacing={2} align="center"><Icon name={battLevel < lowThr ? "mdi:battery-alert" : "mdi:battery"} size={16} color={battLevel < lowThr ? "error" : "success"} /><Text style="caption" color={battLevel < lowThr ? "error" : "success"}>{`${Math.round(battLevel)}%`}</Text></HStack> : null;
  const right = cfg.card_icon_position === "right";
  const header = headerText || iconNode || battNode ? (
    <HStack spacing={8} align="center">
      {alignH === "right" || alignH === "center" ? <Spacer /> : null}{right ? title : iconNode}{right ? iconNode : title}{alignH === "left" || alignH === "center" ? <Spacer /> : null}{battNode}
    </HStack>
  ) : null;

  const stateRow = (x: Series): ReactNode => {
    if (x.def.show_state === false) return null;
    const d = x.def, as = str(d.primary_state_as) ?? (d.show_state_last === true ? "last" : undefined);
    const live = liveOf(x);
    let v = as && ["min", "max", "first", "last", "avg", "sum"].includes(as) ? statOf(x.idx, as) : live;
    const ent = byId[x.entity];
    if (v === undefined && live === undefined && ent && !numOf(ent.state)) v = undefined;
    const th = thresholdsOf(d.color_thresholds);
    const vcol = d.state_color === "threshold" && v !== undefined ? stopColor(th, v) : colourOf(d.state_color) ?? (d.state_adaptive_color === true ? x.color : undefined);
    const text = v !== undefined ? withUnit(x, fmtV(x.idx, v)) : ent && ent.state !== "unavailable" && ent.state !== "unknown" && !x.attribute ? `${ent.state}${x.unit ? ` ${x.unit}` : ""}` : ent?.state === undefined ? "" : ent.state;
    const second = str(d.show_second_state_as), sv = second ? statOf(x.idx, second) : undefined;
    const hrs = numOf(d.trend_period_hours) ?? 1;
    const series2 = pts[x.idx]!.filter((p) => p.v !== null), lastP = series2[series2.length - 1];
    let trend: "up" | "down" | "stable" | undefined;
    if (d.show_trend_icon !== false && lastP && series2.length > 1) {
      const ref = hrs === 0 ? series2[0]! : [...series2].reverse().find((p) => p.t <= lastP.t - hrs * H) ?? series2[0]!;
      trend = lastP.v! > ref.v! + 1e-9 ? "up" : lastP.v! < ref.v! - 1e-9 ? "down" : "stable";
    }
    const tc = trend === "up" ? colourOf(d.trend_up_color) ?? "success" : trend === "down" ? colourOf(d.trend_down_color) ?? "error" : colourOf(d.trend_stable_color) ?? "secondary";
    const iconName = str(d.icon) ?? undefined;
    const sizeOf = (v: unknown) => { const n = parseFloat(String(v ?? "")); return Number.isFinite(n) ? clamp(n, 8, 96) : undefined; };
    const nameNode = d.hide_name === true ? null : <Text key="n" style="subheadline" size={sizeOf(d.name_size)} color="secondary" lineLimit={1}>{x.name}</Text>;
    const valueNode = <HStack key="v" spacing={4} align="center">
      <Text style="subheadline" weight="semibold" size={sizeOf(d.state_size)} color={vcol} monospacedDigit lineLimit={1}>{text}</Text>
      {sv !== undefined ? <Text style="caption" color="secondary">{withUnit(x, fmtV(x.idx, sv))}</Text> : null}
      {d.show_range_values === true ? <Text style="caption" color="secondary">{`(${fmtV(x.idx, statOf(x.idx, "min") ?? 0)} → ${fmtV(x.idx, statOf(x.idx, "max") ?? 0)})`}</Text> : null}
      {trend ? <Text style="caption" size={sizeOf(d.trend_icon_size)} color={tc}>{trend === "up" ? "▲" : trend === "down" ? "▼" : "━"}</Text> : null}
    </HStack>;
    const dotNode = d.show_color_dot === false ? null : dot2(x.color);
    const icon = iconName ? <Icon key="i" name={iconName} size={sizeOf(d.icon_size) ?? 18} color={colourOf(d.icon_color) ?? (d.state_adaptive_color === true ? x.color : "secondary")} /> : null;
    const stacked = str(d.name_position) === "above" || str(d.name_position) === "below";
    const row = stacked ? <VStack spacing={0} align="leading">{str(d.name_position) === "below" ? valueNode : nameNode}{str(d.name_position) === "below" ? nameNode : valueNode}</VStack> : <HStack spacing={6} align="center">{nameNode}<Spacer />{valueNode}</HStack>;
    return <Pressable key={x.idx} onPress={() => tapEntity(x.idx)}><HStack spacing={6} align="center">{dotNode}{icon}{row}</HStack></Pressable>;
  };
  const dot2 = (c: string) => <Path key="dot" d="M4 0A4 4 0 1 1 4 8A4 4 0 1 1 4 0Z" fill={c} viewBox="0 0 8 8" width={8} height={8} />;
  const rowsByAlign = (bottom: boolean) => series.filter((x) => (str(x.def.align_state) ?? "left").startsWith("bottom") === bottom);
  const stateBlock = (bottom: boolean): ReactNode => {
    const list = rowsByAlign(bottom).map(stateRow).filter(Boolean);
    if (!list.length || sparkline || ["pie", "ranking", "gauge"].includes(mode) && false) return null;
    if (cfg.state_layout === "horizontal") return <ScrollView axis="horizontal" spacing={14}>{list}</ScrollView>;
    return <VStack spacing={4} align="leading" fillWidth>{list}</VStack>;
  };

  const toggleLegend = (i: number) => {
    if ((numOf(cfg.legend_click_mode) ?? 1) === 2) setOnly((o) => (o === i ? null : i));
    else setHidden((h) => (h.includes(i) ? h.filter((x) => x !== i) : [...h, i]));
  };
  const autoHidden = boolOf(cfg.auto_hide_entities, false);
  void autoHidden;
  const legend = cfg.show_legend === true && !sparkline ? (
    <ScrollView axis="horizontal" spacing={10}>{series.filter((x) => x.def.show_in_compact_legend !== false).map((x) => (
      <Pressable key={x.idx} onPress={() => toggleLegend(x.idx)}><HStack spacing={4} align="center" opacity={visible.includes(x) ? 1 : 0.4}>{dot2(x.color)}<Text style="caption" lineLimit={1}>{x.name}</Text></HStack></Pressable>
    ))}</ScrollView>
  ) : null;
  const legendStats = series.filter((x) => x.def.show_in_legend === true).map((x) => {
    const stats = Array.isArray(x.def.legend_stats) ? x.def.legend_stats.map(String) : ["min", "avg", "max"];
    return <HStack key={x.idx} spacing={8} align="center">{dot2(x.color)}<Text style="caption" lineLimit={1}>{x.name}</Text><Spacer />
      {stats.map((k) => { const v = k === "live" ? liveOf(x) : statOf(x.idx, k); return <Text key={k} style="caption" color="secondary" monospacedDigit>{`${s[k as "min"] ?? k} ${v === undefined ? "–" : fmtV(x.idx, v)}`}</Text>; })}</HStack>;
  });

  const chip = (label: string, active: boolean, onPress: () => void, key: string) => <Pressable key={key} onPress={onPress} padding={6} cornerRadius={8} background={active ? "accent" : "secondary"} backgroundOpacity={active ? 0.3 : 0.1}><Text style="caption" lineLimit={1} weight={active ? "semibold" : "regular"}>{label}</Text></Pressable>;
  const pos = (p: unknown, node: ReactNode) => { const m = str(p) ?? "left"; return <HStack spacing={0}>{m !== "left" ? <Spacer /> : null}{node}{m !== "right" ? <Spacer /> : null}</HStack>; };
  const intervals = (Array.isArray(cfg.interval_options) && cfg.interval_options.length ? cfg.interval_options.map(String) : DEFAULT_INTERVALS).filter((k) => rollingMs(k));
  const intervalPicker = cfg.show_interval_picker === true && !sparkline ? pos(cfg.interval_picker_position, <ScrollView axis="horizontal" spacing={6}>{intervals.map((k) => chip(k.toUpperCase(), (pick.interval ?? "").toLowerCase() === k.toLowerCase(), () => setPick({ offset: 0, interval: k }), k))}</ScrollView>) : null;
  const dpModes = (Array.isArray(cfg.date_picker_modes) && cfg.date_picker_modes.length ? cfg.date_picker_modes.map(String) : ["day", "week", "month", "year"]);
  const modeLabel = (m: string) => (["day", "week", "month", "year"].includes(m) ? s[m as "day"][0]!.toUpperCase() : m.replace("last_", "").toUpperCase());
  const rangeText = (): string => { try { const f = (t: number) => new Date(t).toLocaleDateString(language, { month: "short", day: "numeric", ...(pick.mode === "year" || pick.mode === "month" ? { year: "numeric" } : {}) }); return pick.mode === "day" ? new Date(win.from).toLocaleDateString(language, { weekday: "short", month: "short", day: "numeric" }) : `${f(win.from)} – ${f(win.to - 1)}`; } catch { return ""; } };
  const calendarMode = !!pick.mode && ["day", "week", "month", "year"].includes(pick.mode);
  const datePicker = cfg.show_date_picker === true && !sparkline ? (
    <VStack spacing={4} align="leading">
      <HStack spacing={6} align="center">
        {calendarMode ? <><Pressable key="p" onPress={() => setPick((p) => ({ ...p, offset: p.offset - 1 }))} accessibilityLabel="previous"><Icon name="mdi:chevron-left" size={20} color="accent" /></Pressable><Text style="subheadline" lineLimit={1}>{rangeText()}</Text><Pressable key="n" onPress={() => setPick((p) => ({ ...p, offset: Math.min(0, p.offset + 1) }))} accessibilityLabel="next"><Icon name="mdi:chevron-right" size={20} color={pick.offset >= 0 ? "secondary" : "accent"} /></Pressable></> : <Text style="subheadline">{s.rolling(win.label)}</Text>}
        <Spacer />
        {dpModes.map((m) => chip(modeLabel(m), pick.mode === m, () => setPick({ mode: m, offset: 0 }), m))}
        {cfg.date_picker_reset === true ? <Pressable key="r" onPress={() => setPick({ mode: str(cfg.date_picker_default_mode) ?? dpModes[0], offset: 0 })} accessibilityLabel="reset"><Icon name="mdi:restore" size={18} color="accent" /></Pressable> : null}
      </HStack>
    </VStack>
  ) : null;
  const dateTop = (str(cfg.date_picker_position) ?? "top") === "top";

  const content = [
    header, dateTop ? datePicker : null, intervalPicker, stateBlock(false),
    unknownMode ? <Text key="um" style="caption" color="warning">{s.unsupportedMode(String(cfg.chart_mode))}</Text> : null,
    <VStack key="body" spacing={6} align="leading" fillWidth>{body}</VStack>,
    stateBlock(true), legend, legendStats.length ? <VStack key="ls" spacing={3} align="leading">{legendStats}</VStack> : null, dateTop ? null : datePicker,
    denied ? <Text key="d" style="caption" color="warning">{s.denied}</Text> : null,
    win.capped ? <Text key="c" style="caption" color="secondary">{s.capped}</Text> : null,
    tooMany ? <Text key="tm" style="caption" color="secondary">{s.tooManyEntities}</Text> : null,
    failed ? <Text key="f" style="caption" color="error">{failed}</Text> : null,
  ].filter(Boolean);
  const bg = colourOf(cfg.card_background_color);
  void DAY; void fmtDuration; void fmtExpression;
  return <VStack spacing={8} align="leading" fillWidth {...(bg ? { background: bg, backgroundOpacity: 1 } : {})} {...(numOf(cfg.card_padding) !== undefined ? { padding: clamp(numOf(cfg.card_padding)!, 0, 32) } : {})} {...(numOf(cfg.card_border_radius) !== undefined ? { cornerRadius: clamp(numOf(cfg.card_border_radius)!, 0, 24) } : {})}>{content}</VStack>;
}
