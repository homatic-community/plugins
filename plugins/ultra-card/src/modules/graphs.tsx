/** @jsxRuntime classic */
/** @jsx H */
/** @jsxFrag F */
import { H, F } from "../ui.ts";
// graphs: history (or weather forecast) charts: line, area, bar, scatter, pie/donut of current values.
import { Chart, HStack, Path, Spacer, VStack, ZStack, ringSegments, useEntities, useEntity, useForecast, useHistory } from "../ui.ts";
import { type ChartSeries, type ColorValue } from "@homatic/sdk";
import { fg, type Color } from "../color.ts";
import { useEnv } from "../env.ts";
import { clamp, fmtNumber, nameOf, num, objs, str, unitOf, valueOf, type Obj } from "../model.ts";
import { T, type ModuleProps } from "./common.tsx";

const PALETTE: Color[] = ["#4285f4", "#ea4335", "#fbbc04", "#34a853", "#ab47bc", "#00acc1", "#ff7043", "#9e9d24"];

/** `time_period` → hours (`today` counts from midnight). */
export function periodHours(p: string | undefined, now: number): number {
  switch (p) {
    case "1h": return 1; case "3h": return 3; case "6h": return 6; case "12h": return 12; case "2d": return 48;
    case "7d": return 168; case "30d": return 720; case "90d": case "365d": return 744; // the app allows 31 days
    case "today": { const d = new Date(now); d.setHours(0, 0, 0, 0); return Math.max(0.25, (now - d.getTime()) / 3_600_000); }
    default: return 24;
  }
}

const KIND: Record<string, "line" | "area" | "bar" | "scatter" | "step"> = { line: "line", area: "area", bar: "bar", scatter: "scatter", bubble: "scatter", histogram: "bar", waterfall: "bar", combo: "line", heatmap: "line", radar: "line" };

function Legend({ items }: { items: { name: string; color: Color; value?: string }[] }) {
  return (
    <HStack spacing={12}>
      {items.slice(0, 6).map((it, i) => (
        <HStack key={i} spacing={4}>
          <VStack width={8} height={8} cornerRadius={4} background={it.color} backgroundOpacity={1} />
          <T style="caption" color="secondary" lines={1}>{it.value ? `${it.name} ${it.value}` : it.name}</T>
        </HStack>
      ))}
      <Spacer minLength={0} />
    </HStack>
  );
}

export function GraphsModule({ m, tpl }: ModuleProps) {
  const env = useEnv();
  const ents = objs(m.entities).filter((x) => str(x.entity)).slice(0, 8);
  const forecast = m.data_source === "forecast";
  const fid = forecast ? str(m.forecast_entity) ?? str(ents[0]?.entity) : undefined;
  const f = useForecast(fid, m.forecast_type === "hourly" ? "hourly" : "daily");
  const chartType = str(m.chart_type) ?? "line";
  const pie = chartType === "pie" || chartType === "donut";
  const ids = forecast || pie ? [] : ents.map((x) => str(x.entity)!);
  const now = Date.now();
  const hours = periodHours(str(m.time_period), now);
  const h = useHistory(ids.length ? ids : null, { hours, maxPoints: clamp(num(m.data_points_limit) ?? 150, 20, 500) });
  const states = useEntities({ domain: ents.map((x) => str(x.entity)!.split(".")[0]!) });
  const first = useEntity(str(ents[0]?.entity));
  const colors = (i: number): Color => fg(tpl && Array.isArray(tpl.colors) ? tpl.colors[i] : undefined) ?? fg(tpl?.global_color) ?? fg(ents[i]?.color) ?? PALETTE[i % PALETTE.length]!;
  const height = clamp(num(m.chart_height) ?? 200, 60, 1000);
  const title = m.show_title !== false ? str(m.title) : undefined;
  const legend = m.show_legend !== false;
  const kind = KIND[chartType] ?? "line";

  let body;
  let legendItems: { name: string; color: Color; value?: string }[] = [];
  if (pie) {
    const vals = ents.map((x, i) => {
      const e = states.find((s) => s.entity_id === x.entity);
      return { name: str(x.name) ?? (e ? nameOf(e, str(x.entity)) : str(x.entity)!), v: e ? Math.max(0, (str(x.attribute) ? num(e.attributes[str(x.attribute)!]) : valueOf(e)) ?? 0) : 0, color: colors(i), unit: e ? unitOf(e) : "" };
    });
    const total = vals.reduce((a, x) => a + x.v, 0);
    const inner = chartType === "donut" ? clamp(num(m.inner_radius) ?? 50, 10, 90) / 100 * 45 : 0;
    const segs = total > 0 ? ringSegments(vals.map((x) => x.v), { cx: 50, cy: 50, r: 45, inner, start: num(m.start_angle) ?? 0, gap: num(m.slice_gap) ?? 1 }) : [];
    const size = Math.min(height, env.width);
    body = total > 0 ? (
      <HStack fillWidth><Spacer minLength={0} />
        <ZStack width={size} height={size}>
          {segs.map((sg) => <Path key={sg.index} d={sg.d} fill={vals[sg.index]!.color} width={size} height={size} />)}
        </ZStack>
        <Spacer minLength={0} /></HStack>
    ) : <T style="caption" color="secondary">{env.s.noData}</T>;
    legendItems = vals.map((x) => ({ name: x.name, color: x.color, ...(m.show_percentages === true && total ? { value: `${Math.round((x.v / total) * 100)}%` } : { value: `${fmtNumber(x.v)}${x.unit ? ` ${x.unit}` : ""}` }) }));
  } else if (forecast) {
    const items = (f.forecast ?? []).slice(0, m.forecast_type === "hourly" ? clamp(num(m.forecast_display_hours) || 24, 1, 168) : clamp(num(m.forecast_display_days) || 7, 1, 14));
    const series: ChartSeries[] = (ents.length ? ents : [{ forecast_attribute: "temperature" }]).slice(0, 4).map((x, i) => {
      const key = str(x.forecast_attribute) ?? "temperature";
      return { name: str(x.name) ?? key, color: colors(i) as ColorValue, kind: (KIND[str(x.chart_type_override) ?? ""] ?? kind), x: items.map((it) => Date.parse(it.datetime)), y: items.map((it) => num((it as unknown as Obj)[key]) ?? null) };
    });
    body = items.length ? <Chart series={series} xKind="time" kind={kind} height={height} fillWidth smooth={m.smooth_curves !== false} axes={axes(m)} /> : <T style="caption" color="secondary">{f.loading ? env.s.loading : env.s.noData}</T>;
    legendItems = series.map((s, i) => ({ name: s.name ?? "", color: colors(i) }));
  } else {
    const series: ChartSeries[] = ents.map((x, i) => {
      const pts = h.data?.[str(x.entity)!] ?? [];
      const attr = str(x.attribute);
      return {
        name: str(x.name) ?? str(x.entity)!, color: colors(i) as ColorValue, kind: KIND[str(x.chart_type_override) ?? ""] ?? (x.fill_area === true && kind === "line" ? "area" : kind),
        x: pts.map((p) => p.t), y: pts.map((p) => (attr ? num(p.a) ?? null : p.v ?? null)),
      };
    });
    const total = series.reduce((a, s) => a + s.y.length, 0);
    body = total ? (
      <Chart series={series} xKind="time" kind={kind} height={height} fillWidth smooth={m.smooth_curves !== false} axes={axes(m)}
        {...(m.use_fixed_y_axis === true || num(m.y_axis_min) !== undefined ? { yMin: num(m.y_axis_min) ?? 0 } : {})}
        {...(num(m.y_axis_max) !== undefined ? { yMax: num(m.y_axis_max)! } : {})}
        {...(num(m.line_tension) !== undefined || m.show_points !== undefined ? {} : {})} />
    ) : <VStack height={height} align="center" fillWidth><Spacer minLength={0} /><T style="caption" color={h.error ? "error" : "secondary"}>{h.loading ? env.s.loading : h.error ? env.s.failed(h.error.code) : env.s.noData}</T><Spacer minLength={0} /></VStack>;
    legendItems = ents.map((x, i) => {
      const e = states.find((s) => s.entity_id === x.entity);
      return { name: str(x.name) ?? (e ? nameOf(e, str(x.entity)) : str(x.entity)!), color: colors(i), ...(m.show_entity_value !== false && e ? { value: `${fmtNumber(valueOf(e) ?? 0)}${unitOf(e) ? ` ${unitOf(e)}` : ""}` } : {}) };
    });
  }
  const info = m.show_info_overlay === true && first.state !== "unavailable" ? (
    <VStack spacing={0}>
      {m.show_display_name !== false ? <T style="caption" color="secondary" lines={1}>{nameOf(first, str(ents[0]?.entity))}</T> : null}
      {m.show_entity_value !== false ? <T size={22} weight="semibold" lines={1}>{`${fmtNumber(valueOf(first) ?? 0)} ${unitOf(first)}`.trim()}</T> : null}
    </VStack>
  ) : null;
  const legendTop = (str(m.legend_position) ?? "bottom_left").startsWith("top");
  return (
    <VStack spacing={6} fillWidth={env.fill}>
      {title ? <T size={num(m.title_size) ?? 16} weight="semibold" color={fg(m.title_color)} lines={1}>{title}</T> : null}
      {info}
      {legend && legendTop ? <Legend items={legendItems} /> : null}
      {body}
      {legend && !legendTop ? <Legend items={legendItems} /> : null}
    </VStack>
  );
}

function axes(m: Obj): "none" | "x" | "y" | "both" {
  const x = m.show_x_axis !== false, y = m.show_y_axis !== false;
  if (m.chart_layout === "full") return "none";
  return x && y ? "both" : x ? "x" : y ? "y" : "none";
}
