// The history (sparklines) and input (controls) tools of the card.
import { useState, type ReactNode } from "react";
import { Chart, HStack, Icon, Path, Picker, Pressable, Slider, Spacer, Text, Toggle, VStack, ZStack, useHistory, useNow, useService, type HassEntity, type HistoryPoint, type JSONValue } from "@homatic/sdk";
import { arcD, at, clamp, colourOf, isObj, numOf, round2, str, stopColor, stopsOf, type Obj, type Stop } from "./model.ts";

export interface Ent { def: Obj; e: HassEntity | undefined; value: number | undefined; state: string; unit: string; name: string; local: boolean; id: string }
export interface Ctx {
  S: number; H: number; u: number; ar: number;
  placed(x: number, y: number): { offsetX: number; offsetY: number };
  entOf(ref: unknown): Ent | undefined;
  setLocal(id: string, v: string): void;
  fail(code: string): void;
  run(action: unknown, entity: string | undefined): void;
  size(v: unknown, def: number): number;
}
const PALETTE = ["accent", "warning", "success", "error", "#ab47bc", "#26c6da"];
const DAY = 86_400_000;

type Agg = "avg" | "median" | "max" | "min" | "first" | "last" | "sum" | "delta" | "diff";
export function aggregate(vals: number[], f: Agg): number {
  if (f === "min") return Math.min(...vals);
  if (f === "max") return Math.max(...vals);
  if (f === "first") return vals[0]!;
  if (f === "last") return vals[vals.length - 1]!;
  if (f === "sum") return vals.reduce((a, b) => a + b, 0);
  if (f === "delta") return Math.max(...vals) - Math.min(...vals);
  if (f === "diff") return vals[vals.length - 1]! - vals[0]!;
  if (f === "median") { const s = [...vals].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2; }
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}
/** Points into `bins` equal intervals of [start, end]; a bin without points is null. */
export function binned(points: HistoryPoint[], start: number, end: number, bins: number, f: Agg): (number | null)[] {
  const out: number[][] = Array.from({ length: bins }, () => []);
  for (const p of points) {
    const v = p.v;
    if (typeof v !== "number" || p.t < start || p.t > end) continue;
    out[Math.min(bins - 1, Math.floor(((p.t - start) / (end - start)) * bins))]!.push(v);
  }
  return out.map((b) => (b.length ? aggregate(b, f) : null));
}

export function Sparkline({ tool, ctx }: { tool: Obj; ctx: Ctx }) {
  const sp = isObj(tool.sparkline) ? tool.sparkline : {};
  const show = isObj(sp.show) ? sp.show : {};
  const series = (Array.isArray(tool.series) ? tool.series.filter(isObj) : [{ entity_index: tool.entity_index }]).slice(0, 6);
  const ents = series.map((x) => ctx.entOf(x.entity_index));
  const ids = [...new Set(ents.map((x) => x?.id).filter((x): x is string => !!x && !ents.find((q) => q?.id === x)?.local))];
  const period = isObj(tool.period) ? tool.period : {};
  const type = str(period.type) ?? "calendar";
  const cal = isObj(period.calendar) ? period.calendar : {};
  const roll = isObj(period.rolling_window) ? period.rolling_window : {};
  const now = useNow(60_000);
  const dur = (isObj(type === "calendar" ? cal.duration : roll.duration) ? ((type === "calendar" ? cal.duration : roll.duration) as Obj) : {});
  const hours = clamp(numOf(dur.hour) ?? 24, 1, 24 * 31);
  const midnight = new Date(now); midnight.setHours(0, 0, 0, 0);
  let start: number, end: number;
  if (type === "rolling_window") { const off = (numOf(roll.offset) ?? 0) * DAY; end = now + off; start = end - hours * 3_600_000; }
  else { start = midnight.getTime() + (numOf(cal.offset) ?? 0) * DAY; end = start + Math.max(24, hours) * 3_600_000; }
  const bins0 = isObj(type === "calendar" ? cal.bins : roll.bins) ? ((type === "calendar" ? cal.bins : roll.bins) as Obj) : {};
  const dens = { low: 1, medium: 2, high: 4 }[str(bins0.density) as "low"] ?? 2;
  const perHour = numOf(bins0.per_hour) ?? dens;
  const nBins = clamp(Math.round((end - start) / 3_600_000 * perHour), 4, 240);
  const agg = (str(sp.aggregate_func) ?? str(period.aggregate_func) ?? "avg") as Agg;
  const live = end > now;
  const query = type === "real_time" ? null : ids.length ? ids : null;
  const hist = useHistory(query, live ? { start, maxPoints: Math.min(1000, nBins * 3) } : { start, end, maxPoints: Math.min(1000, nBins * 3) });

  const w = Math.round(clamp(ctx.size(tool.width, 60) , 10, ctx.S));
  const h = Math.round(clamp(ctx.size(tool.height, 30), 8, ctx.H));
  const chartType = str(show.chart_type) ?? "line";
  const stops = stopsOf(tool.color_stops);
  const itemStyle = str(show.item_style) ?? "auto";
  const lineW = numOf(isObj(sp.line) ? sp.line.line_width : undefined) ?? 1;
  const smooth = !(isObj(sp.state_values) && sp.state_values.smoothing === false);
  const legend = show.legend === true;
  const showAx = isObj(show.axis) ? show.axis : {}, showGrid = isObj(show.grid) ? show.grid : {};
  const axes = (showAx.x === true || showGrid.x === true) && (showAx.y === true || showGrid.y === true) ? "both" : showAx.x === true || showGrid.x === true ? "x" : showAx.y === true || showGrid.y === true ? "y" : "none";

  const data = series.map((sr, i) => {
    const ent = ents[i];
    if (!ent) return undefined;
    let ys: (number | null)[] = [];
    if (type === "real_time") ys = ent.value === undefined ? [] : [ent.value, ent.value];
    else if (ent.local) ys = ent.value === undefined ? [] : [ent.value, ent.value];
    else ys = binned(hist.data?.[ent.id] ?? [], start, end, nBins, agg);
    const last = [...ys].reverse().find((v): v is number => v !== null) ?? ent.value;
    const fixed = colourOf(sr.color);
    const color = fixed ?? (itemStyle.startsWith("colorstop") && stops.length ? stopColor(stops, last, ent.state, itemStyle === "colorstopinterpolated") : undefined) ?? PALETTE[i % PALETTE.length]!;
    return { ys, color, name: str(sr.name) ?? ent.name };
  }).filter((x): x is { ys: (number | null)[]; color: string; name: string } => !!x && x.ys.some((v) => v !== null));

  const kind = ({ line: "line", area: "area", bar: "bar", dots: "scatter", barcode: "heatStrip", graded: "bar", equalizer: "bar", state_bands: "heatStrip" } as Record<string, string>)[chartType] ?? "line";
  const thresholds = (kind === "heatStrip" ? stops.filter((x) => x.value !== undefined).slice(0, 8).map((x) => ({ value: x.value!, color: x.color })) : undefined);
  const x = numOf(tool.xpos) ?? 50, y = numOf(tool.ypos) ?? 50;
  return (
    <VStack spacing={2} align="center" {...ctx.placed(x, y)}>
      {legend && str(isObj(sp.legend) ? sp.legend.position : "top") !== "bottom" ? <Legend data={data} /> : null}
      {data.length ? <Chart kind={kind as "line"} axes={axes} smooth={smooth} lineWidth={clamp(lineW, 0.5, 8)} width={w} height={h} series={data.map((d) => ({ name: d.name, color: d.color, y: d.ys }))} {...(thresholds?.length ? { thresholds } : {})} /> : <Text size={10} color="secondary" width={w} alignment="center">{hist.loading ? "…" : "–"}</Text>}
      {legend && str(isObj(sp.legend) ? sp.legend.position : "top") === "bottom" ? <Legend data={data} /> : null}
    </VStack>
  );
}
function Legend({ data }: { data: { color: string; name: string }[] }) {
  return <HStack spacing={6}>{data.map((d, i) => <HStack key={i} spacing={2}><Text size={10} color={d.color}>●</Text><Text size={10} color="secondary" lineLimit={1}>{d.name}</Text></HStack>)}</HStack>;
}

// ---- controls ---------------------------------------------------------------------------------------------

const SET_SERVICE: Record<string, [string, string, string]> = { input_number: ["input_number", "set_value", "value"], number: ["number", "set_value", "value"], input_select: ["input_select", "select_option", "option"], select: ["select", "select_option", "option"] };

export function Control({ tool, ctx }: { tool: Obj; ctx: Ctx }) {
  const call = useService();
  const [draft, setDraft] = useState<number | null>(null);
  const type = str(tool.type) ?? "button";
  const ent = ctx.entOf(tool.entity_index);
  const x = numOf(tool.xpos) ?? 50, y = numOf(tool.ypos) ?? 50;
  const w = Math.round(ctx.size(tool.width, type === "slider" ? 40 : type === "select" ? 34 : type === "number" ? 30 : 20));
  const h = Math.round(ctx.size(tool.height, type === "slider" ? 10 : type === "select" ? 11 : 10));
  const show = isObj(tool.show) ? tool.show : {};
  const styleName = str(show.item_style) ?? "filled_square";
  const outlined = styleName.startsWith("outlined");
  const radius = styleName.endsWith("round") ? 12 : 4;
  const vis = str(tool.visibility);
  if (vis === "hidden") return null;
  const disabled = vis === "unavailable" || !ent || ent.e?.state === "unavailable";

  const write = (value: JSONValue) => {
    if (!ent) return;
    if (ent.local) { ctx.setLocal(ent.id, String(value)); return; }
    const sv = SET_SERVICE[ent.id.split(".")[0]!];
    if (!sv) return;
    call(sv[0], sv[1], { [sv[2]]: value }, { entity_id: ent.id }).catch((e: { code?: string }) => ctx.fail(e.code ?? "EFAILED"));
  };
  const toggle = () => { if (!ent) return; if (ent.local) ctx.setLocal(ent.id, ent.state === "on" ? "off" : "on"); else ctx.run({ action: "toggle" }, ent.id); };
  const attrNum = (k: string) => numOf(ent?.e?.attributes[k]);
  const scale = isObj(tool.scale) ? tool.scale : {};
  const pick = (v: unknown, attr: string, def: number) => (isObj(v) && typeof v.attribute === "string" ? attrNum(v.attribute) : numOf(v)) ?? attrNum(attr) ?? def;
  const min = pick(scale.min, "min", 0), max = pick(scale.max, "max", 100), step = pick(scale.step, "step", 1);
  const label = (text: string) => <Text size={Math.round(ctx.S * 0.035)} color="secondary" lineLimit={1}>{text}</Text>;
  const placed = ctx.placed(x, y);
  const surface = { background: outlined ? "none" : "accent", backgroundOpacity: 0.22, borderColor: outlined ? "accent" : undefined, borderWidth: outlined ? 1 : undefined, cornerRadius: radius } as const;

  if (type === "toggle") {
    return <Toggle value={ent?.state === "on"} disabled={disabled} accessibilityLabel={ent?.name} onChange={() => toggle()} {...placed} />;
  }
  if (type === "button") {
    const c = isObj(tool.content) ? tool.content : {};
    const mode = str(c.mode) ?? "content_horizontal";
    const hz = isObj(c.content_horizontal) ? c.content_horizontal : isObj(c.content_vertical) ? c.content_vertical : {};
    const icon = isObj(hz.icon) ? str(hz.icon.icon) : undefined, text = isObj(hz.text) ? str(hz.text.text) : isObj(c.content_text) ? str(c.content_text.text) : undefined;
    const iconOnly = mode === "content_icon" ? str(isObj(c.content_icon) ? c.content_icon.icon : undefined) ?? icon : undefined;
    const size = Math.round(ctx.S * 0.05);
    const inner = mode === "content_vertical"
      ? <VStack spacing={2} align="center">{icon ? <Icon name={icon} size={size + 4} /> : null}{text ? <Text size={size} lineLimit={1}>{text}</Text> : null}</VStack>
      : <HStack spacing={4} align="center">{(iconOnly ?? icon) ? <Icon name={(iconOnly ?? icon)!} size={size + 4} /> : null}{mode === "content_icon" ? null : text ? <Text size={size} lineLimit={1}>{text}</Text> : null}</HStack>;
    const tap = tool.tap_action;
    return (
      <Pressable accessibilityLabel={text ?? icon ?? ent?.name} disabled={disabled && !tap} width={w} height={h} {...surface}
        onPress={() => { if (isObj(tap)) { if (tap.action !== "none") ctx.run(tap, ent?.id); } else toggle(); }}
        onLongPress={isObj(tool.hold_action) ? () => ctx.run(tool.hold_action, ent?.id) : undefined} onDoubleTap={isObj(tool.double_tap_action) ? () => ctx.run(tool.double_tap_action, ent?.id) : undefined} {...placed}>
        <VStack align="center" width={w} height={h}><Spacer />{inner}<Spacer /></VStack>
      </Pressable>
    );
  }
  if (type === "number") {
    const v = ent?.value;
    const set = (n: number) => write(round2(clamp(n, min, max)));
    const size = Math.round(ctx.S * 0.05);
    const unit = ent?.unit ? ` ${ent.unit}` : "";
    return (
      <HStack spacing={4} align="center" width={w} height={h} {...surface} {...placed}>
        <Pressable accessibilityLabel="−" disabled={disabled || v === undefined} padding={4} onPress={() => set((v ?? 0) - step)}><Icon name="mdi:minus" size={size + 4} /></Pressable>
        <Text size={size + 2} weight="semibold" monospacedDigit lineLimit={1} width={Math.max(20, w - 3 * size - 24)} alignment="center">{v === undefined ? (ent?.state ?? "") : `${v}${unit}`}</Text>
        <Pressable accessibilityLabel="+" disabled={disabled || v === undefined} padding={4} onPress={() => set((v ?? 0) + step)}><Icon name="mdi:plus" size={size + 4} /></Pressable>
      </HStack>
    );
  }
  if (type === "select") {
    const options = (Array.isArray(ent?.e?.attributes.options) ? (ent!.e!.attributes.options as JSONValue[]) : []).map(String);
    const map = Array.isArray(tool.option_map) ? tool.option_map.filter(isObj) : [];
    const opts = options.map((o) => ({ value: o, label: str(map.find((m) => m.value === o || m.option === o)?.label) ?? o }));
    if (!opts.length) return null;
    return <Picker value={ent?.state ?? ""} options={opts} style={opts.length <= 4 ? "segmented" : "menu"} disabled={disabled} accessibilityLabel={ent?.name} width={w} onChange={({ value }: { value: string }) => write(value)} {...placed} />;
  }
  if (type === "slider") {
    const variant = str(show.item_variant) ?? "single";
    const viz = str(show.item_viz) ?? "linear";
    const valCfg = isObj(tool.value) ? tool.value : {};
    const showVal = valCfg.show !== false;
    const unit = ent?.unit ? ` ${ent.unit}` : "";
    const thumb = !(isObj(tool.linear) && isObj(tool.linear.thumb) && tool.linear.thumb.show === false);
    if (viz === "circular") {
      const cfg = isObj(tool.circular) ? tool.circular : {};
      const start = numOf(cfg.start_angle) ?? -135, sweep = numOf(cfg.angle) ?? 270;
      const size = Math.round(clamp(ctx.size(tool.width, 30), 30, ctx.S));
      const v = draft ?? ent?.value ?? min;
      const f = clamp((v - min) / (max - min || 1), 0, 1);
      const d = arcD(50, 50, 40, start, sweep);
      const c = { viewBox: "0 0 100 100", width: size, height: size } as const;
      const drag = ({ x: px, y: py, phase }: { x: number; y: number; phase: "changed" | "ended" }) => {
        const deg = (Math.atan2(px - 0.5, -(py - 0.5)) * 180) / Math.PI;
        let rel = (((deg - start) % 360) + 360) % 360;
        if (rel > sweep) rel = rel - sweep < (360 - sweep) / 2 ? sweep : 0;
        const val = clamp(Math.round((min + (rel / sweep) * (max - min)) / (step || 1)) * (step || 1), min, max);
        setDraft(val);
        if (phase === "ended") { write(val); setDraft(null); }
      };
      return (
        <Pressable accessibilityLabel={ent?.name} disabled={disabled} width={size} height={size} onDragLocation={drag} {...placed}>
          <ZStack width={size} height={size}>
            <Path d={d} stroke="secondary" strokeWidth={8} opacity={0.25} lineCap="round" {...c} />
            {f > 0 ? <Path d={d} stroke="accent" strokeWidth={8} trimStart={0} trimEnd={round2(f)} lineCap="round" {...c} /> : null}
            {showVal ? <Text size={Math.round(size * 0.2)} weight="semibold" monospacedDigit>{`${round2(v)}${unit}`}</Text> : null}
          </ZStack>
        </Pressable>
      );
    }
    const vertical = tool.orientation === "vertical";
    const one = (entRef: unknown, key: string): ReactNode => {
      const en = ctx.entOf(entRef) ?? ent;
      const val = (key === "a" ? draft : null) ?? en?.value ?? min;
      return (
        <Slider key={key} value={val} min={min} max={max} step={step} orientation={vertical ? "vertical" : "horizontal"} thumb={thumb} disabled={disabled} accessibilityLabel={en?.name}
          width={w} height={h} onChange={({ value }: { value: number }) => setDraft(value)}
          onEnd={({ value }: { value: number }) => { setDraft(null); if (en) { if (en.local) ctx.setLocal(en.id, String(value)); else { const sv = SET_SERVICE[en.id.split(".")[0]!]; if (sv) call(sv[0], sv[1], { [sv[2]]: value }, { entity_id: en.id }).catch((e: { code?: string }) => ctx.fail(e.code ?? "EFAILED")); } } }} />
      );
    };
    const vals = variant === "range" && Array.isArray(tool.values) ? tool.values.filter(isObj) : [];
    const valueText = showVal ? label(variant === "range" ? vals.map((q) => ctx.entOf(q.entity_index)?.state ?? "").join(" – ") : `${round2(draft ?? ent?.value ?? min)}${unit}`) : null;
    return (
      <VStack spacing={2} align="center" {...placed}>
        {valueText && valCfg.position !== "bottom" ? valueText : null}
        {variant === "range" ? vals.map((q, i) => one(q.entity_index, String(i))) : one(tool.entity_index, "a")}
        {valueText && valCfg.position === "bottom" ? valueText : null}
      </VStack>
    );
  }
  return null;
}
