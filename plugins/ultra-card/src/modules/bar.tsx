/** @jsxRuntime classic */
/** @jsx H */
/** @jsxFrag F */
import { H, F } from "../ui.ts";
// bar: a progress bar of an entity (state, attribute, difference, time progress, range, template).
import { HStack, Spacer, VStack, ZStack, useEntity, useNow } from "../ui.ts";
import { type HassEntity } from "@homatic/sdk";
import { contrastOn, fg, stopColor, type Color } from "../color.ts";
import { useEnv } from "../env.ts";
import { Gesture, gesturesOf, useRun } from "../actions.tsx";
import { clamp, fmtNumber, num, objs, str, unitOf, valueOf, type Obj } from "../model.ts";
import { T, fmtState, type ModuleProps } from "./common.tsx";

const SIZES: Record<string, number> = { thin: 8, medium: 16, thick: 24, "extra-thick": 36 };

const time = (e: HassEntity) => { const t = Date.parse(e.state); return Number.isNaN(t) ? undefined : t; };

/** The bar's fill (0–100) and the value shown, from the configured `percentage_type`. */
export function barValue(m: Obj, ents: Record<string, HassEntity>, tpl: Obj | undefined, now: number): { pct: number | undefined; value?: number; from?: number; marker?: number } {
  const type = str(m.percentage_type) ?? "entity";
  const minV = num(tpl?.value_min) ?? num(m.percentage_min);
  const maxV = num(tpl?.value_max) ?? num(m.percentage_max);
  const scale = (v: number | undefined, e?: HassEntity) => {
    if (v === undefined) return undefined;
    const lo = minV ?? num(e?.attributes.min) ?? 0;
    const hi = maxV ?? num(e?.attributes.max) ?? 100;
    return hi === lo ? 0 : ((v - lo) / (hi - lo)) * 100;
  };
  switch (type) {
    case "attribute": {
      const e = ents.attr!;
      const v = num(e.attributes[str(m.percentage_attribute_name) ?? ""]);
      return { pct: scale(v), value: v };
    }
    case "difference": {
      const cur = valueOf(ents.cur!), tot = valueOf(ents.tot!);
      return { pct: cur !== undefined && tot ? (cur / tot) * 100 : undefined, value: cur };
    }
    case "time_progress": {
      const a = time(ents.start!), b = time(ents.end!);
      if (a === undefined || b === undefined || b <= a) return { pct: undefined };
      const p = ((now - a) / (b - a)) * 100;
      return { pct: m.time_progress_direction === "backward" ? 100 - p : p };
    }
    case "range": {
      const rv = (e: HassEntity, attr: unknown) => num(str(attr) ? e.attributes[str(attr)!] : e.state) ?? time(e);
      // A span from start to end on the min–max scale, with an optional current-value marker.
      const a = scale(rv(ents.rs!, m.range_start_attribute)), b = scale(rv(ents.re!, m.range_end_attribute));
      const c = str(m.range_current_entity) ? scale(rv(ents.rc!, m.range_current_attribute)) : undefined;
      if (a === undefined || b === undefined) return { pct: undefined };
      return { pct: Math.max(a, b), from: Math.min(a, b), ...(c !== undefined ? { marker: c } : {}) };
    }
    case "template": {
      const v = num(tpl?.value) ?? (tpl?._string ? num(tpl.content) : undefined);
      return { pct: scale(v), value: v };
    }
    default: {
      const e = str(m.percentage_entity) ? ents.pe! : ents.main!;
      const v = valueOf(e);
      return { pct: scale(v, e), value: v };
    }
  }
}

function Side({ m, side, run }: { m: Obj; side: "left" | "right"; run: ReturnType<typeof useRun> }) {
  const env = useEnv();
  const id = str(m[`${side}_entity`]);
  const e = useEntity(id);
  const cond = str(m[`${side}_condition_type`]);
  const condE = useEntity(cond === "entity" ? str(m[`${side}_condition_entity`]) : undefined);
  if (m[`${side}_enabled`] !== true) return null;
  if (cond === "entity" && condE.state !== str(m[`${side}_condition_state`])) return null;
  const al = side === "left" ? "leading" : "trailing";
  const g = gesturesOf(m, id, { prefix: `${side}_` });
  return (
    <Gesture g={g} go={run.go} disabled={env.inert}>
      <VStack spacing={0} align={al}>
        {str(m[`${side}_title`]) ? <T size={num(m[`${side}_title_size`]) ?? 14} color={fg(m[`${side}_title_color`]) ?? "secondary"} lines={1}>{str(m[`${side}_title`])!}</T> : null}
        {id ? <T size={num(m[`${side}_value_size`]) ?? 14} color={fg(m[`${side}_value_color`])} weight="medium" lines={1}>{fmtState(e, env.s)}</T> : null}
      </VStack>
    </Gesture>
  );
}

export function BarModule({ m, tpl }: ModuleProps) {
  const env = useEnv();
  const main = useEntity(str(m.entity));
  const ents = {
    main, pe: useEntity(str(m.percentage_entity)), attr: useEntity(str(m.percentage_attribute_entity)),
    cur: useEntity(str(m.percentage_current_entity)), tot: useEntity(str(m.percentage_total_entity)),
    start: useEntity(str(m.time_progress_start_entity)), end: useEntity(str(m.time_progress_end_entity)),
    rs: useEntity(str(m.range_start_entity)), re: useEntity(str(m.range_end_entity)), rc: useEntity(str(m.range_current_entity)),
  };
  const limitE = useEntity(str(m.limit_entity));
  const timed = m.percentage_type === "time_progress";
  const now = useNow(timed ? clamp((num(m.time_progress_update_interval) ?? 60) * 1000, 1000, 3_600_000) : 3_600_000);
  const { pct, value, from, marker } = barValue(m, ents, tpl, now);
  const fill = pct === undefined ? 0 : clamp(pct, 0, 100);
  const height = clamp(num(m.height) ?? SIZES[str(m.bar_size) ?? "medium"] ?? 16, 2, 200);
  const radius = m.bar_radius === "square" ? 0 : m.bar_radius === "pill" ? clamp(height / 2, 0, 24) : clamp(num(m.border_radius) ?? 10, 0, Math.min(24, height / 2));
  const width = Math.max(10, Math.round((env.width * clamp(num(m.bar_width) ?? 100, 10, 100)) / 100));
  const stops = objs(m.gradient_stops).map((s) => ({ position: num(s.position) ?? 0, color: fg(s.color) })).filter((s): s is { position: number; color: Color } => !!s.color);
  const gradient = m.use_gradient === true && stops.length > 0;
  const color: Color = fg(tpl?.color) ?? (gradient ? stopColor(stops, m.gradient_display_mode === "full" ? 100 : fill) : undefined) ?? fg(m.bar_color) ?? "accent";
  const track = fg(m.bar_background_color) ?? "secondary";
  const start = from === undefined ? 0 : Math.round((width * clamp(from, 0, 100)) / 100);
  const fillW = Math.max(0, Math.round((width * fill) / 100) - start);
  const rtl = m.bar_direction === "right-to-left";
  const minimal = m.bar_style === "minimal";
  const outline = m.bar_style === "outline";
  const unit = unitOf(str(m.percentage_entity) ? ents.pe : main);
  const label = str(tpl?.label) ?? (from !== undefined ? `${Math.round(from)}–${Math.round(fill)}%` : m.show_value === true && value !== undefined ? `${fmtNumber(value, num(main.attributes.display_precision))}${unit ? ` ${unit}` : ""}` : `${Math.round(fill)}%`);
  const showLabel = m.show_percentage !== false && m.value_position !== "none" && pct !== undefined;
  // A range marker would sit on the label: the label goes below the bar then.
  const inside = showLabel && (m.value_position ?? "inside") === "inside" && height >= 14 && !minimal && marker === undefined;
  const textColor = fg(m.percentage_text_color) ?? contrastOn(color) ?? "primary";
  const limit = num(limitE.state);
  const lo = num(m.percentage_min) ?? 0, hi = num(m.percentage_max) ?? 100;
  const limitX = limit !== undefined && str(m.limit_entity) ? Math.round((width * clamp(((limit - lo) / (hi - lo || 1)) * 100, 0, 100)) / 100) : undefined;
  const labelAlign = str(m.percentage_text_alignment) ?? "center";
  const bar = (
    <ZStack align={rtl ? "trailing" : "leading"} width={width} height={minimal ? Math.max(height, 12) : height}>
      <VStack width={width} height={minimal ? 3 : height} cornerRadius={radius} background={minimal ? "secondary" : track} backgroundOpacity={minimal ? 0.4 : outline ? 0 : 0.25}
        {...(fg(m.bar_border_color) || outline ? { borderColor: fg(m.bar_border_color) ?? color, borderWidth: 1 } : {})} />
      {fillW > 0 ? <VStack width={fillW} height={minimal ? 3 : height} cornerRadius={radius} background={color} backgroundOpacity={1} {...(start ? { offsetX: rtl ? -start : start } : {})} /> : null}
      {marker !== undefined ? <VStack width={3} height={height} background={fg(m.range_current_color) ?? "primary"} backgroundOpacity={1} offsetX={clamp(Math.round((width * clamp(marker, 0, 100)) / 100) - 1, 0, width - 3) * (rtl ? -1 : 1)} /> : null}
      {minimal ? <VStack width={12} height={12} cornerRadius={6} background={fg(m.dot_color) ?? color} backgroundOpacity={1} offsetX={rtl ? -Math.max(0, fillW - 12) : Math.max(0, fillW - 12)} /> : null}
      {limitX !== undefined ? <VStack width={2} height={height} background={fg(m.limit_color) ?? "error"} backgroundOpacity={1} offsetX={rtl ? -limitX : clamp(limitX - 1, 0, width - 2)} /> : null}
      {inside ? (
        <HStack width={width} padding={0}>
          {labelAlign !== "left" ? <Spacer minLength={0} /> : <VStack width={8} />}
          <T size={clamp(num(m.percentage_text_size) ?? 14, 8, Math.max(8, height - 2))} weight={m.percentage_text_bold === true ? "bold" : "medium"} color={textColor} lines={1}>{label}</T>
          {labelAlign !== "right" ? <Spacer minLength={0} /> : <VStack width={8} />}
        </HStack>
      ) : null}
    </ZStack>
  );
  const scale = m.show_scale === true ? <Scale m={m} width={width} lo={lo} hi={hi} /> : null;
  const name = str(m.name);
  const sideRun = useRun();
  const hasSides = m.left_enabled === true || m.right_enabled === true;
  const balign = str(m.bar_alignment) ?? "center";
  return (
    <VStack spacing={4} fillWidth={env.fill} align={balign === "left" ? "leading" : balign === "right" ? "trailing" : "center"}>
      {hasSides ? <HStack fillWidth><Side m={m} side="left" run={sideRun} /><Spacer minLength={8} /><Side m={m} side="right" run={sideRun} /></HStack> : null}
      {name && !hasSides ? <T size={14} color="secondary" lines={1}>{name}</T> : null}
      {m.scale_position === "above" ? scale : null}
      {bar}
      {m.scale_position !== "above" ? scale : null}
      {showLabel && !inside ? <T size={num(m.percentage_text_size) ?? 14} color={fg(m.percentage_text_color)} lines={1}>{label}</T> : null}
      {pct === undefined && str(m.entity) && main.state === "unavailable" ? <T style="caption" color="secondary">{env.s.state.unavailable!}</T> : null}
      {sideRun.failed ? <T style="caption" color="error">{env.s.failed(sideRun.failed)}</T> : null}
    </VStack>
  );
}

/** Tick marks with labels (`scale_divisions`, or custom ticks and labels in entity units). */
function Scale({ m, width, lo, hi }: { m: Obj; width: number; lo: number; hi: number }) {
  const custom = str(m.scale_custom_ticks)?.split(",").map((x) => num(x)).filter((x): x is number => x !== undefined);
  const labels = str(m.scale_custom_labels)?.split(",").map((x) => x.trim());
  const n = clamp(num(m.scale_divisions) ?? 5, 2, 11);
  const ticks = custom?.length ? custom.map((v, i) => ({ f: (v - lo) / (hi - lo || 1), label: labels?.[i] ?? fmtNumber(v) }))
    : Array.from({ length: n }, (_, i) => ({ f: i / (n - 1), label: fmtNumber(lo + ((hi - lo) * i) / (n - 1)) }));
  const color = fg(m.scale_tick_color) ?? "secondary";
  const show = m.scale_show_labels !== false;
  return (
    <ZStack align="topLeading" width={width} height={show ? 22 : 6}>
      {ticks.map((t, i) => (
        <VStack key={i} spacing={1} align={i === 0 ? "leading" : i === ticks.length - 1 ? "trailing" : "center"} width={40} offsetX={clamp(Math.round(t.f * width) - (i === 0 ? 0 : i === ticks.length - 1 ? 40 : 20), -10, width)}>
          <VStack width={1} height={5} background={color} backgroundOpacity={1} />
          {show && !["-", "_", "none", "{none}", "hide"].includes(t.label) ? <T size={num(m.scale_label_size) ?? 10} color={fg(m.scale_label_color) ?? "secondary"} lines={1}>{t.label}</T> : null}
        </VStack>
      ))}
    </ZStack>
  );
}

