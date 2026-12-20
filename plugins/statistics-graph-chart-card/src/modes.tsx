import type { ReactNode } from "react";
import { HStack, Icon, Path, Pressable, Spacer, Text, VStack, ZStack, arcPath, ringSegments } from "@homatic/sdk";
import type { HistoryPoint } from "@homatic/sdk";
import { H, boundOf, fmtNumber, stopColor, thresholdsOf, type Pt, type Sample, type Series, type Win } from "./model.ts";
import type { Strings } from "./strings.ts";
import { clamp, colourOf, isObj, mix, numOf, round2, str, type Obj } from "./util.ts";

export interface P {
  W: number; height: number; series: Series[]; pts: Pt[][]; samples: Sample[][]; hist: HistoryPoint[][];
  cfg: Obj; lang: string; s: Strings; ents: Record<string, never>; win: Win; now: number;
  fmt(i: number, v: number): string;
  tap(i: number): void;
  pick: number | null; setPick(n: number | null): void;
}
const nums = (pts: Pt[]) => pts.map((p) => p.v).filter((v): v is number => v !== null);
/** One value per entity for the whole window (pie, ranking, radial bar, ...). */
export function windowValue(pts: Pt[], func: string): number | undefined {
  const v = nums(pts);
  if (!v.length) return undefined;
  switch (func) {
    case "sum": case "change": case "delta": case "diff": return v.reduce((a, b) => a + b, 0);
    case "min": return Math.min(...v);
    case "max": return Math.max(...v);
    case "first": return v[0];
    case "last": return v[v.length - 1];
    default: return v.reduce((a, b) => a + b, 0) / v.length;
  }
}
const shown = (P: P) => P.series.map((s, i) => ({ s, i, v: windowValue(P.pts[i]!, s.func) })).filter((x) => x.s.def.show_graph !== false);
const dot = (c: string) => <Path d="M5 0A5 5 0 1 1 5 10A5 5 0 1 1 5 0Z" fill={c} viewBox="0 0 10 10" width={10} height={10} />;
const legendRow = (P: P, i: number, text: string) => (
  <Pressable key={`row${i}`} onPress={() => P.tap(i)}>
    <HStack spacing={6} align="center">{dot(P.series[i]!.color)}<Text style="caption" lineLimit={1}>{P.series[i]!.name}</Text><Spacer /><Text style="caption" monospacedDigit>{text}</Text></HStack>
  </Pressable>
);
const empty = (P: P) => <Text color="secondary" style="caption">{P.s.noData}</Text>;
const sizeBox = (W: number, h: number) => ({ viewBox: `0 0 ${W} ${h}`, width: W, height: h });

// ---- pie, ranking, radial bar, polar area, radar ----------------------------------------------------------------

export function pie(P: P): ReactNode {
  const rows = shown(P).filter((x) => x.v !== undefined && x.v > 0);
  if (!rows.length) return empty(P);
  const style = str(P.cfg.pie_style) ?? "donut";
  const total = rows.reduce((a, x) => a + x.v!, 0);
  const format = str(P.cfg.pie_label_format) ?? "value";
  const label = (x: { s: Series; i: number; v?: number }) => {
    const val = `${P.fmt(x.i, x.v!)}${x.s.unit ? ` ${x.s.unit}` : ""}`, pct = `${Math.round((x.v! / total) * 100)}%`;
    return format === "percentage" ? pct : format === "both" ? `${val} (${pct})` : val;
  };
  const size = clamp(Math.round(P.W * 0.62), 120, 240), r = size / 2 - 2;
  const gapDeg = clamp(numOf(P.cfg.pie_spacing) ?? 0, 0, 15);
  const list = rows.map((x) => legendRow(P, x.i, label(x)));
  if (style === "bar") {
    const gap = clamp(numOf(P.cfg.pie_spacing) ?? 0, 0, 15), bw = Math.round(P.W - 8), bh = 22;
    let x0 = 0;
    const usable = bw - gap * (rows.length - 1);
    const d = rows.map((x) => { const w = (x.v! / total) * usable, d0 = `M${round2(x0)} 0H${round2(x0 + w)}V${bh}H${round2(x0)}Z`; x0 += w + gap; return { c: x.s.color, d: d0 }; });
    return <VStack spacing={8} align="leading">
      <ZStack width={bw} height={bh}>{d.map((p, i) => <Path key={i} d={p.d} fill={p.c} {...sizeBox(bw, bh)} />)}</ZStack>
      {list}
    </VStack>;
  }
  const inner = style === "classic" ? undefined : r * (style === "thick" ? 0.4 : style === "thin" ? 0.82 : 0.62);
  const segs = ringSegments(rows.map((x) => x.v!), { cx: size / 2, cy: size / 2, r, inner, gap: rows.length > 1 ? gapDeg : 0 });
  const centre = P.cfg.show_tooltip_total !== false && inner !== undefined;
  return <VStack spacing={8} align="center">
    <ZStack width={size} height={size}>
      {segs.map((sg) => <Path key={sg.index} d={sg.d} fill={rows[segs.indexOf(sg)]!.s.color} {...sizeBox(size, size)} />)}
      {centre ? <VStack spacing={0} align="center"><Text style="headline" color={colourOf(P.cfg.pie_center_color) ?? "primary"} monospacedDigit>{P.fmt(0, total)}</Text><Text style="caption" color="secondary">{P.s.total}</Text></VStack> : null}
    </ZStack>
    <VStack spacing={4} align="leading" fillWidth>{list}</VStack>
  </VStack>;
}

export function ranking(P: P): ReactNode {
  const min = numOf(P.cfg.ranking_min_value), max = numOf(P.cfg.ranking_max_value);
  let rows = shown(P).filter((x) => x.v !== undefined && (min === undefined || Math.abs(x.v) >= min) && (max === undefined || Math.abs(x.v) <= max));
  if ((str(P.cfg.ranking_order) ?? "value") === "value") rows = [...rows].sort((a, b) => Math.abs(b.v!) - Math.abs(a.v!));
  if (!rows.length) return empty(P);
  const top = Math.max(...rows.map((x) => Math.abs(x.v!))) || 1;
  const align = str(P.cfg.chart_align) ?? "center";
  const bw = Math.round(align === "center" ? P.W - 8 : Math.max(P.W * 0.65, 160));
  return <VStack spacing={8} align={align === "right" ? "trailing" : "leading"} fillWidth>{rows.map((x) => (
    <Pressable key={x.i} onPress={() => P.tap(x.i)}>
      <VStack spacing={2} align="leading">
        <HStack spacing={6} align="center" width={bw}><Text style="caption" lineLimit={1}>{x.s.name}</Text><Spacer /><Text style="caption" monospacedDigit>{`${P.fmt(x.i, x.v!)}${x.s.unit ? ` ${x.s.unit}` : ""}`}</Text></HStack>
        <Path d={`M0 0H${round2((Math.abs(x.v!) / top) * bw)}V8H0Z`} fill={x.s.color} viewBox={`0 0 ${bw} 8`} width={bw} height={8} />
      </VStack>
    </Pressable>
  ))}</VStack>;
}

export function radialbar(P: P): ReactNode {
  const rows = shown(P).filter((x) => x.v !== undefined);
  if (!rows.length) return empty(P);
  const size = clamp(Math.round(P.W * 0.7), 140, 260), c = size / 2, sw = Math.min(14, c / (rows.length + 1.5));
  const hi = rows.map((x) => boundOf(x.s.def.upper_bound, {} as never)?.value ?? 100);
  return <VStack spacing={8} align="center">
    <ZStack width={size} height={size}>{rows.flatMap((x, k) => {
      const r = c - 4 - k * (sw + 3), max = hi[k]! || 100, frac = clamp(x.v! / max, 0, 1);
      return [<Path key={`t${k}`} d={arcPath(c, c, r, 0, 270)} stroke={x.s.color} strokeWidth={sw} opacity={0.18} lineCap="round" {...sizeBox(size, size)} />, frac > 0 ? <Path key={`v${k}`} d={arcPath(c, c, r, 0, Math.max(2, 270 * frac))} stroke={x.s.color} strokeWidth={sw} lineCap="round" {...sizeBox(size, size)} /> : null];
    })}</ZStack>
    <VStack spacing={4} align="leading" fillWidth>{rows.map((x) => legendRow(P, x.i, `${P.fmt(x.i, x.v!)}${x.s.unit ? ` ${x.s.unit}` : ""}`))}</VStack>
  </VStack>;
}

export function polararea(P: P): ReactNode {
  const rows = shown(P).filter((x) => x.v !== undefined && x.v > 0);
  if (!rows.length) return empty(P);
  const size = clamp(Math.round(P.W * 0.7), 140, 260), c = size / 2, top = Math.max(...rows.map((x) => x.v!));
  const step = 360 / rows.length;
  return <VStack spacing={8} align="center">
    <ZStack width={size} height={size}>
      <Path d={arcPath(c, c, c - 2, 0, 360)} stroke="secondary" strokeWidth={1} opacity={0.3} {...sizeBox(size, size)} />
      {rows.map((x, k) => <Path key={x.i} d={arcPath(c, c, Math.max(4, ((c - 2) * x.v!) / top), k * step, (k + 1) * step, { inner: 0 })} fill={x.s.color} opacity={0.8} {...sizeBox(size, size)} />)}
    </ZStack>
    <VStack spacing={4} align="leading" fillWidth>{rows.map((x) => legendRow(P, x.i, `${P.fmt(x.i, x.v!)}${x.s.unit ? ` ${x.s.unit}` : ""}`))}</VStack>
  </VStack>;
}

export function radar(P: P): ReactNode {
  const rows = shown(P).filter((x) => x.v !== undefined);
  if (rows.length < 3) return <Text color="secondary" style="caption">{P.s.noData}</Text>;
  const size = clamp(Math.round(P.W * 0.72), 150, 280), c = size / 2, R = c - 22, n = rows.length;
  const top = Math.max(...rows.map((x) => Math.abs(x.v!))) || 1;
  const pt = (k: number, f: number): [number, number] => { const a = (k / n) * 2 * Math.PI - Math.PI / 2; return [c + R * f * Math.cos(a), c + R * f * Math.sin(a)]; };
  const ring = (f: number) => rows.map((_, k) => pt(k, f)).map(([x, y], k) => `${k ? "L" : "M"}${round2(x)} ${round2(y)}`).join("") + "Z";
  const poly = rows.map((x, k) => pt(k, Math.abs(x.v!) / top)).map(([x, y], k) => `${k ? "L" : "M"}${round2(x)} ${round2(y)}`).join("") + "Z";
  const spokes = rows.map((_, k) => { const [x, y] = pt(k, 1); return `M${c} ${c}L${round2(x)} ${round2(y)}`; }).join("");
  const color = rows[0]!.s.color;
  return <VStack spacing={8} align="center">
    <ZStack width={size} height={size}>
      {[0.25, 0.5, 0.75, 1].map((f) => <Path key={f} d={ring(f)} stroke="secondary" strokeWidth={1} opacity={0.25} {...sizeBox(size, size)} />)}
      <Path d={spokes} stroke="secondary" strokeWidth={1} opacity={0.25} {...sizeBox(size, size)} />
      <Path d={poly} fill={color} stroke={color} strokeWidth={2} backgroundOpacity={0} opacity={0.55} {...sizeBox(size, size)} />
    </ZStack>
    <VStack spacing={4} align="leading" fillWidth>{rows.map((x) => legendRow(P, x.i, `${P.fmt(x.i, x.v!)}${x.s.unit ? ` ${x.s.unit}` : ""}`))}</VStack>
  </VStack>;
}

// ---- gauge ---------------------------------------------------------------------------------------------------

export function gauge(P: P): ReactNode {
  const rows = shown(P);
  if (!rows.length) return empty(P);
  const span = clamp(numOf(P.cfg.gauge_span) ?? 270, 90, 360), start = -span / 2;
  const cols = Math.max(1, Math.min(rows.length, Math.round(numOf(P.cfg.gauge_columns) || Math.floor(P.W / 150) || 1)));
  const cell = Math.floor((P.W - 8) / cols) - 6, size = Math.min(cell, 180), c = size / 2, sw = Math.max(6, size / 12), r = c - sw;
  const above = P.cfg.gauge_value_position === "above";
  const grid: ReactNode[][] = [];
  rows.forEach((x, k) => {
    const lo = boundOf(x.s.def.lower_bound, {} as never)?.value ?? 0, hi = boundOf(x.s.def.upper_bound, {} as never)?.value ?? 100;
    const vals = nums(P.pts[x.i]!), live = P.samples[x.i]!.length ? P.samples[x.i]![P.samples[x.i]!.length - 1]!.v : undefined;
    const cur = live ?? x.v, pmin = vals.length ? Math.min(...vals) : lo, pmax = vals.length ? Math.max(...vals) : hi;
    const f = (v: number) => clamp((v - lo) / (hi - lo || 1), 0, 1);
    const th = thresholdsOf(x.s.def.color_thresholds);
    const color = (str(x.s.def.color) === "threshold" || th.enabled) && cur !== undefined ? stopColor(th, cur, lo, hi) ?? x.s.color : x.s.color;
    const needle = str(x.s.def.needle_color) === "threshold" ? color : colourOf(x.s.def.needle_color) ?? "primary";
    const na = start + f(cur ?? lo) * span, rad = (na * Math.PI) / 180, nl = r - 2;
    const nx = c + nl * Math.sin(rad), ny = c - nl * Math.cos(rad);
    const arc0 = start + f(pmin) * span, arc1 = Math.max(arc0 + 1, start + f(pmax) * span);
    const value = <Text key="v" style="subheadline" weight="semibold" monospacedDigit size={numOf(P.cfg.gauge_value_size) ?? undefined}>{cur === undefined ? "–" : `${P.fmt(x.i, cur)}${x.s.unit ? ` ${x.s.unit}` : ""}`}</Text>;
    const cellNode = <Pressable key={x.i} onPress={() => P.tap(x.i)}>
      <VStack spacing={2} align="center" width={cell}>
        {above ? value : null}
        <ZStack width={size} height={size}>
          <Path d={arcPath(c, c, r, start + 360, start + 360 + span)} stroke="secondary" strokeWidth={sw} opacity={0.2} lineCap="round" {...sizeBox(size, size)} />
          <Path d={arcPath(c, c, r, arc0 + 360, arc1 + 360)} stroke={color} strokeWidth={sw} lineCap="round" {...sizeBox(size, size)} />
          <Path d={`M${c} ${c}L${round2(nx)} ${round2(ny)}`} stroke={needle} strokeWidth={2.5} lineCap="round" {...sizeBox(size, size)} />
          <Path d={arcPath(c, c, 4, 0, 360)} fill={needle} {...sizeBox(size, size)} />
        </ZStack>
        {above ? null : value}
        {P.cfg.gauge_show_minmax === true ? <HStack spacing={4} width={size}><Text style="caption" color="secondary">{P.fmt(x.i, lo)}</Text><Spacer /><Text style="caption" color="secondary">{P.fmt(x.i, hi)}</Text></HStack> : null}
        <Text style="caption" color="secondary" lineLimit={1}>{x.s.name}</Text>
      </VStack>
    </Pressable>;
    (grid[Math.floor(k / cols)] ??= []).push(cellNode);
  });
  return <VStack spacing={10} align="center" fillWidth>{grid.map((row, k) => <HStack key={k} spacing={6} align="top">{row}</HStack>)}</VStack>;
}

// ---- heatmap, calendar ---------------------------------------------------------------------------------------

const scale = (P: P, s: Series, v: number, lo: number, hi: number): string => {
  const th = thresholdsOf(s.def.color_thresholds);
  if (th.enabled) return stopColor(th, v, lo, hi) ?? s.color;
  return mix("#ffffff", s.color, 0.12 + 0.88 * clamp((v - lo) / (hi - lo || 1), 0, 1));
};
export function heatmap(P: P): ReactNode {
  const s = P.series[0]!, pts = P.pts[0]!.filter((p) => p.v !== null);
  if (!pts.length) return empty(P);
  const vals = pts.map((p) => p.v!), lo = boundOf(s.def.lower_bound, {} as never)?.value ?? Math.min(...vals), hi = boundOf(s.def.upper_bound, {} as never)?.value ?? Math.max(...vals);
  const cells = new Map<string, number[]>();
  for (const p of pts) { const d = new Date(p.t); const k = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}|${d.getHours()}`; (cells.get(k) ?? cells.set(k, []).get(k)!).push(p.v!); }
  const days: { key: string; label: string }[] = [];
  for (let t = new Date(P.win.start).setHours(0, 0, 0, 0); t <= P.win.end; t += 24 * H) { const d = new Date(t); days.push({ key: `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`, label: d.toLocaleDateString(P.lang, { weekday: "short", day: "numeric" }) }); }
  const shownDays = days.slice(-31), left = 44, cw = Math.floor((P.W - 8 - left) / 24), ch = Math.min(18, Math.max(8, Math.floor(P.height / shownDays.length))), W = left + cw * 24, Hh = ch * shownDays.length;
  const groups = new Map<string, string>();
  shownDays.forEach((d, r) => { for (let h = 0; h < 24; h++) { const g = cells.get(`${d.key}|${h}`); if (!g) continue; const col = scale(P, s, g.reduce((a, b) => a + b, 0) / g.length, lo, hi); groups.set(col, (groups.get(col) ?? "") + `M${h * cw} ${r * ch}h${cw - 1}v${ch - 1}h${-(cw - 1)}Z`); } });
  const labelEvery = Math.ceil(shownDays.length / 8);
  return <VStack spacing={4} align="leading">
    <HStack spacing={0} align="top">
      <VStack spacing={0} align="leading" width={left}>{shownDays.map((d, r) => <Text key={r} style="caption" size={Math.min(10, ch - 1)} color="secondary" height={ch} lineLimit={1}>{r % labelEvery === 0 ? d.label : ""}</Text>)}</VStack>
      <ZStack width={cw * 24} height={Hh}>{[...groups].map(([c, d]) => <Path key={c} d={d} fill={c} viewBox={`0 0 ${cw * 24} ${Hh}`} width={cw * 24} height={Hh} />)}</ZStack>
    </HStack>
    <HStack spacing={0}><Text style="caption" color="secondary" size={10}>0:00</Text><Spacer /><Text style="caption" color="secondary" size={10}>12:00</Text><Spacer /><Text style="caption" color="secondary" size={10}>24:00</Text></HStack>
  </VStack>;
}

export function calendar(P: P): ReactNode {
  const s = P.series[0]!, pts = P.pts[0]!.filter((p) => p.v !== null);
  if (!pts.length) return empty(P);
  const byDay = new Map<number, number[]>();
  for (const p of pts) { const k = new Date(p.t).setHours(0, 0, 0, 0); (byDay.get(k) ?? byDay.set(k, []).get(k)!).push(p.v!); }
  const vals = [...byDay.values()].map((g) => (s.func === "sum" || s.func === "change" ? g.reduce((a, b) => a + b, 0) : g.reduce((a, b) => a + b, 0) / g.length));
  const lo = boundOf(s.def.lower_bound, {} as never)?.value ?? Math.min(...vals), hi = boundOf(s.def.upper_bound, {} as never)?.value ?? Math.max(...vals);
  const first = new Date(P.win.start); first.setHours(0, 0, 0, 0); first.setDate(first.getDate() - ((first.getDay() + 6) % 7));
  const weeks = Math.max(1, Math.ceil((P.win.end - first.getTime()) / (7 * 24 * H)));
  const left = 22, cw = Math.max(6, Math.min(26, Math.floor((P.W - 8 - left) / weeks))), ch = Math.min(cw, 22), W = left + cw * weeks, Hh = ch * 7;
  const groups = new Map<string, string>();
  [...byDay.entries()].forEach(([k, g], n) => {
    const col = scale(P, s, vals[n]!, lo, hi), w = Math.floor((k - first.getTime() + 3 * H) / (7 * 24 * H)), dow = (new Date(k).getDay() + 6) % 7;
    if (w < 0 || w >= weeks) return;
    groups.set(col, (groups.get(col) ?? "") + `M${w * cw} ${dow * ch}h${cw - 1.5}v${ch - 1.5}h${-(cw - 1.5)}Z`);
    void g;
  });
  const days = ["M", "T", "W", "T", "F", "S", "S"];
  return <HStack spacing={0} align="top">
    <VStack spacing={0} align="leading" width={left}>{days.map((d, k) => <Text key={k} style="caption" size={9} color="secondary" height={ch}>{k % 2 === 0 ? d : ""}</Text>)}</VStack>
    <ZStack width={cw * weeks} height={Hh}>{[...groups].map(([c, d]) => <Path key={c} d={d} fill={c} viewBox={`0 0 ${cw * weeks} ${Hh}`} width={cw * weeks} height={Hh} />)}</ZStack>
  </HStack>;
}

// ---- state timeline --------------------------------------------------------------------------------------------

const STATE_COLORS = ["#5dade2", "#e74c3c", "#2ecc71", "#f39c12", "#9b59b6", "#1abc9c", "#e67e22", "#95a5a6"];
export function stateRows(P: P, rows: { s: Series; i: number }[], showNames = true): ReactNode {
  const w = Math.round(P.W - 8), bh = clamp(numOf(P.cfg.state_strip_height) ?? numOf(P.cfg.state_timeline_row_height) ?? 22, 6, 60);
  const span = P.win.end - P.win.start || 1;
  const legend = new Map<string, string>();
  const nodes = rows.map(({ s, i }) => {
    const map = new Map<string, { label: string; color?: string }>();
    (Array.isArray(s.def.state_map) ? s.def.state_map : []).forEach((e) => { if (isObj(e) && e.value !== undefined) map.set(String(e.value), { label: str(e.label) ?? String(e.value), color: colourOf(e.color) }); });
    const pts = (P.hist[i] ?? []).filter((p) => p.t <= P.win.end);
    const colors = new Map<string, string>();
    const colorOf = (st: string) => { const m = map.get(st)?.color; if (m) return m; if (!colors.has(st)) colors.set(st, STATE_COLORS[(legend.size + colors.size) % STATE_COLORS.length]!); return colors.get(st)!; };
    const byColor = new Map<string, string>();
    const labels: { x: number; w: number; t: string }[] = [];
    pts.forEach((p, k) => {
      const x0 = clamp(((Math.max(p.t, P.win.start) - P.win.start) / span) * w, 0, w), x1 = clamp((((pts[k + 1]?.t ?? P.win.end) - P.win.start) / span) * w, 0, w);
      if (x1 - x0 < 0.5) return;
      const state = str(s.attribute ? String(p.a) : p.s) ?? p.s, col = colorOf(state);
      legend.set(map.get(state)?.label ?? state, col);
      byColor.set(col, (byColor.get(col) ?? "") + `M${round2(x0)} 0H${round2(x1 - 1)}V${bh}H${round2(x0)}Z`);
      if (x1 - x0 > 46) labels.push({ x: x0, w: x1 - x0, t: map.get(state)?.label ?? state });
    });
    return <VStack key={i} spacing={2} align="leading">
      {showNames ? <Text style="caption" color="secondary" lineLimit={1}>{s.name}</Text> : null}
      <ZStack width={w} height={bh} align="topLeading" cornerRadius={clamp(numOf(P.cfg.state_timeline_corner_radius) ?? 3, 0, 20)}>
        {[...byColor].map(([c, d]) => <Path key={c} d={d} fill={c} viewBox={`0 0 ${w} ${bh}`} width={w} height={bh} />)}
        {P.cfg.state_timeline_show_labels === false || P.cfg.state_strip_labels === false ? null : labels.map((l, k) => <Text key={k} style="caption" size={Math.min(10, bh - 6)} color="#ffffff" lineLimit={1} width={l.w - 6} offsetX={l.x + 3} offsetY={0}>{l.t}</Text>)}
      </ZStack>
    </VStack>;
  });
  return <VStack spacing={6} align="leading">{nodes}
    {legend.size ? <HStack spacing={8}>{[...legend].slice(0, 5).map(([l, c]) => <HStack key={l} spacing={4} align="center">{dot(c)}<Text style="caption" color="secondary">{l}</Text></HStack>)}</HStack> : null}
  </VStack>;
}

// ---- waterfall, histogram, box, scatter ---------------------------------------------------------------------------

function bars(P: P, items: { x: number; w: number; y0: number; y1: number; c: string }[], lo: number, hi: number, h: number, W: number): ReactNode {
  const f = (v: number) => round2(h - ((v - lo) / (hi - lo || 1)) * h);
  const by = new Map<string, string>();
  for (const b of items) by.set(b.c, (by.get(b.c) ?? "") + `M${round2(b.x)} ${f(Math.max(b.y0, b.y1))}h${round2(b.w)}v${round2(Math.max(1, Math.abs(f(b.y0) - f(b.y1))))}h${round2(-b.w)}Z`);
  return <ZStack width={W} height={h}>
    <Path d={`M0 ${f(0 < lo ? lo : 0)}H${W}`} stroke="secondary" strokeWidth={1} opacity={0.3} {...sizeBox(W, h)} />
    {[...by].map(([c, d]) => <Path key={c} d={d} fill={c} {...sizeBox(W, h)} />)}
  </ZStack>;
}

export function waterfall(P: P): ReactNode {
  const rows = shown(P).filter((x) => x.v !== undefined);
  if (!rows.length) return empty(P);
  const W = Math.round(P.W - 8), h = P.height, n = rows.length + (P.cfg.waterfall_total === false ? 0 : 1), slot = W / n;
  let run = 0;
  const items = rows.map((x, k) => { const y0 = run; run += x.v!; return { x: k * slot + 2, w: slot - 4, y0, y1: run, c: x.v! >= 0 ? "#2ecc71" : "#e74c3c" }; });
  if (P.cfg.waterfall_total !== false) items.push({ x: rows.length * slot + 2, w: slot - 4, y0: 0, y1: run, c: "#3498db" });
  const lo = Math.min(0, ...items.flatMap((b) => [b.y0, b.y1])), hi = Math.max(0, ...items.flatMap((b) => [b.y0, b.y1]));
  return <VStack spacing={6} align="leading">{bars(P, items, lo, hi, h, W)}
    {rows.map((x) => legendRow(P, x.i, `${x.v! > 0 ? "+" : ""}${P.fmt(x.i, x.v!)}${x.s.unit ? ` ${x.s.unit}` : ""}`))}
    {P.cfg.waterfall_total === false ? null : <HStack spacing={6}><Text style="caption" weight="semibold">{P.s.total}</Text><Spacer /><Text style="caption" weight="semibold" monospacedDigit>{P.fmt(0, run)}</Text></HStack>}
  </VStack>;
}

export function histogram(P: P): ReactNode {
  const all = P.series.map((s, i) => ({ s, i, v: nums(P.pts[i]!) })).filter((x) => x.v.length);
  if (!all.length) return empty(P);
  const flat = all.flatMap((x) => x.v).sort((a, b) => a - b), lo = flat[0]!, hi = flat[flat.length - 1]!;
  const q = (p: number) => flat[Math.min(flat.length - 1, Math.floor(p * flat.length))]!;
  const iqr = q(0.75) - q(0.25), fd = iqr > 0 ? Math.ceil((hi - lo) / (2 * iqr * Math.pow(flat.length, -1 / 3))) : 10;
  const bins = Math.round(clamp(numOf(P.cfg.histogram_bins) ?? clamp(fd, 5, 40), 2, 80)), width = (hi - lo || 1) / bins;
  const W = Math.round(P.W - 8), h = P.height, slot = W / bins, bw = Math.max(1, (slot - 2) / all.length);
  const counts = all.map((x) => { const c = new Array<number>(bins).fill(0); for (const v of x.v) c[Math.min(bins - 1, Math.floor((v - lo) / width))]!++; return c; });
  const top = Math.max(1, ...counts.flat());
  const items = all.flatMap((x, a) => counts[a]!.map((n, b) => ({ x: b * slot + 1 + a * bw, w: bw, y0: 0, y1: n, c: x.s.color })));
  return <VStack spacing={4} align="leading">{bars(P, items, 0, top, h, W)}
    <HStack><Text style="caption" color="secondary">{P.fmt(all[0]!.i, lo)}</Text><Spacer /><Text style="caption" color="secondary">{P.fmt(all[0]!.i, hi)}</Text></HStack></VStack>;
}

export function box(P: P): ReactNode {
  const rows = shown(P).filter((x) => P.samples[x.i]!.length);
  if (!rows.length) return empty(P);
  const W = Math.round(P.W - 8), h = P.height, span = P.win.end - P.win.start, hoursSpan = span / H;
  const bucket = (str(P.cfg.group_by) === "date" || hoursSpan > 72 ? 24 : hoursSpan > 24 ? 6 : 1) * H, n = Math.max(1, Math.ceil(span / bucket));
  const slot = W / n, qv = (a: number[], p: number) => a[Math.min(a.length - 1, Math.floor(p * (a.length - 1) + 0.5))]!;
  const lanes = rows.length, bw = Math.max(2, Math.min(24, slot / lanes - 3));
  let lo = Infinity, hi = -Infinity;
  const boxes: { x: number; s: Series; q: number[] }[] = [];
  rows.forEach((r, lane) => {
    for (let b = 0; b < n; b++) {
      const t0 = P.win.start + b * bucket, vals = P.samples[r.i]!.filter((s) => s.t >= t0 && s.t < t0 + bucket).map((s) => s.v).sort((a, c) => a - c);
      if (vals.length < 2) continue;
      const q = [vals[0]!, qv(vals, 0.25), qv(vals, 0.5), qv(vals, 0.75), vals[vals.length - 1]!];
      lo = Math.min(lo, q[0]!); hi = Math.max(hi, q[4]!);
      boxes.push({ x: b * slot + (slot - bw * lanes) / 2 + lane * bw, s: r.s, q });
    }
  });
  if (!boxes.length) return empty(P);
  const f = (v: number) => round2(h - 4 - ((v - lo) / (hi - lo || 1)) * (h - 8));
  const by = new Map<string, string>(), lines = new Map<string, string>();
  for (const b of boxes) {
    const c = b.s.color, cx = b.x + bw / 2;
    by.set(c, (by.get(c) ?? "") + `M${round2(b.x)} ${f(b.q[3]!)}h${round2(bw)}V${f(b.q[1]!)}h${round2(-bw)}Z`);
    lines.set(c, (lines.get(c) ?? "") + `M${round2(cx)} ${f(b.q[0]!)}V${f(b.q[1]!)}M${round2(cx)} ${f(b.q[3]!)}V${f(b.q[4]!)}M${round2(b.x)} ${f(b.q[2]!)}h${round2(bw)}`);
  }
  return <ZStack width={W} height={h}>{[...by].map(([c, d]) => <Path key={`b${c}`} d={d} fill={c} opacity={0.35} {...sizeBox(W, h)} />)}{[...lines].map(([c, d]) => <Path key={`l${c}`} d={d} stroke={c} strokeWidth={1.5} {...sizeBox(W, h)} />)}</ZStack>;
}
