/** @jsxRuntime classic */
/** @jsx H */
/** @jsxFrag F */
import { H, F } from "../ui.ts";
// gauge: an arc gauge (basic, modern, speedometer, arc, radial, lines, block, minimal, digital…) with pointer.
import { Path, VStack, ZStack, arcPath, useEntity } from "../ui.ts";
import { fg, stopColor, type Color } from "../color.ts";
import { useEnv } from "../env.ts";
import { applyFormat, clamp, fmtNumber, nameOf, num, objs, str, unitOf, valueOf } from "../model.ts";
import { T, type ModuleProps } from "./common.tsx";

/** Start and end angle (0° = 12 o'clock, clockwise) of each style. */
export function arcOf(style: string): [number, number] {
  switch (style) {
    case "speedometer": return [-135, 135];
    case "arc": case "digital": return [-90, 90];
    case "radial": case "minimal": return [0, 360];
    default: return [-120, 120];
  }
}

export function GaugeModule({ m, tpl }: ModuleProps) {
  const env = useEnv();
  const id = str(m.entity);
  const e = useEntity(id);
  const ve = useEntity(m.value_type === "attribute" ? str(m.value_attribute_entity) ?? id : str(m.value_entity));
  const min = num(tpl?.value_min) ?? num(m.min_value) ?? 0;
  const max = num(tpl?.value_max) ?? num(m.max_value) ?? 100;
  const value = m.value_type === "template" ? num(tpl?.value) ?? (tpl?._string ? num(tpl.content) : undefined)
    : m.value_type === "attribute" ? num(ve.attributes[str(m.value_attribute_name) ?? ""])
    : valueOf(str(m.value_entity) ? ve : e);
  const pct = value === undefined ? 0 : clamp(((value - min) / (max - min || 1)) * 100, 0, 100);
  const style = str(m.gauge_style) ?? "modern";
  const flip = m.flip_horizontal === true && (style === "arc" || style === "speedometer");
  const [a0, a1] = arcOf(style);
  const sweep = a1 - a0;
  const at = (p: number) => (flip ? a1 - (sweep * p) / 100 : a0 + (sweep * p) / 100);
  const size = clamp(Math.min(env.width, num(m.gauge_size) ?? 200), 80, 1000);
  const thick = clamp(num(m.gauge_thickness) ?? 15, 1, 50);
  const r = 50 - thick / 2 - 2;
  const half = sweep <= 180;
  const vbH = half ? 50 + thick / 2 + 4 : 100;
  const height = Math.round((size * vbH) / 100);

  const stops = objs(m.gradient_stops).map((s) => ({ position: num(s.position) ?? 0, color: fg(s.color) })).filter((s): s is { position: number; color: Color } => !!s.color);
  const segments = objs(m.segments).map((s) => ({ from: num(s.from) ?? min, to: num(s.to) ?? max, color: fg(s.color) })).filter((s): s is { from: number; to: number; color: Color } => !!s.color);
  const mode = str(m.gauge_color_mode) ?? (m.use_segments === true ? "segments" : m.use_gradient === true ? "gradient" : "solid");
  const segColor = segments.find((s) => value !== undefined && value >= s.from && value <= s.to)?.color;
  const color: Color = fg(tpl?.gauge_color) ?? (mode === "gradient" && stops.length ? stopColor(stops, pct) : mode === "segments" ? segColor : undefined) ?? fg(m.gauge_color) ?? "accent";
  const track = fg(m.gauge_background_color) ?? "secondary";
  const pctOf = (v: number) => clamp(((v - min) / (max - min || 1)) * 100, 0, 100);

  const paths: { d: string; stroke: Color; width: number; opacity?: number; cap?: "round" | "butt" }[] = [];
  const arc = (p0: number, p1: number) => (flip ? arcPath(50, 50, r, at(p1), at(p0)) : arcPath(50, 50, r, at(p0), at(p1)));
  if (style === "lines" || style === "block") {
    const n = style === "lines" ? 30 : 12;
    for (let i = 0; i < n; i++) {
      const p0 = (i / n) * 100, p1 = ((i + (style === "lines" ? 0.35 : 0.8)) / n) * 100;
      paths.push({ d: arc(p0, p1), stroke: p0 < pct ? (mode === "gradient" && stops.length ? stopColor(stops, p0) ?? color : color) : track, width: thick, opacity: p0 < pct ? 1 : 0.3, cap: "butt" });
    }
  } else {
    paths.push({ d: arc(0, 100), stroke: track, width: thick, opacity: fg(m.gauge_background_color) ? 1 : 0.25, cap: style === "basic" ? "butt" : "round" });
    if (mode === "segments" && segments.length) for (const s of segments) paths.push({ d: arc(pctOf(s.from), pctOf(s.to)), stroke: s.color, width: thick, opacity: 0.35, cap: "butt" });
    for (const z of objs(m.zones)) { const c = fg(z.color); if (c) paths.push({ d: arc(pctOf(num(z.from) ?? min), pctOf(num(z.to) ?? max)), stroke: c, width: thick, opacity: num(z.opacity) ?? 0.35, cap: "butt" }); }
    if (pct > 0.5) paths.push({ d: arc(0, pct), stroke: color, width: thick, cap: style === "basic" ? "butt" : "round" });
  }
  // Ticks
  const ticks: string[] = [];
  if (m.show_ticks === true) {
    const n = clamp(num(m.tick_count) ?? 10, 2, 40);
    for (let i = 0; i <= n; i++) {
      const ang = ((at((i / n) * 100) - 90) * Math.PI) / 180;
      const r0 = r - thick / 2 - 1, r1 = r0 - 4;
      ticks.push(`M ${(50 + r0 * Math.cos(ang)).toFixed(2)} ${(50 + r0 * Math.sin(ang)).toFixed(2)} L ${(50 + r1 * Math.cos(ang)).toFixed(2)} ${(50 + r1 * Math.sin(ang)).toFixed(2)}`);
    }
  }
  // Pointer
  let pointer: string | undefined;
  const pStyle = str(m.pointer_style) ?? "needle";
  if (m.pointer_enabled === true && value !== undefined) {
    const ang = ((at(pct) - 90) * Math.PI) / 180;
    const len = (r * clamp(num(m.pointer_length) ?? 80, 1, 100)) / 100;
    const tip = [50 + len * Math.cos(ang), 50 + len * Math.sin(ang)];
    if (pStyle === "circle" || pStyle === "highlight" || pStyle === "cap") {
      const pr = thick / 2 + 1;
      const c = [50 + r * Math.cos(ang), 50 + r * Math.sin(ang)];
      pointer = `M ${(c[0]! - pr).toFixed(2)} ${c[1]!.toFixed(2)} A ${pr} ${pr} 0 1 0 ${(c[0]! + pr).toFixed(2)} ${c[1]!.toFixed(2)} A ${pr} ${pr} 0 1 0 ${(c[0]! - pr).toFixed(2)} ${c[1]!.toFixed(2)} Z`;
    } else if (pStyle === "line") {
      pointer = `M 50 50 L ${tip[0]!.toFixed(2)} ${tip[1]!.toFixed(2)}`;
    } else {
      const w = clamp(num(m.pointer_width) ?? 6, 1, 20) / 4;
      const px1 = [50 + w * Math.cos(ang + Math.PI / 2), 50 + w * Math.sin(ang + Math.PI / 2)];
      const px2 = [50 + w * Math.cos(ang - Math.PI / 2), 50 + w * Math.sin(ang - Math.PI / 2)];
      pointer = `M ${px1[0]!.toFixed(2)} ${px1[1]!.toFixed(2)} L ${tip[0]!.toFixed(2)} ${tip[1]!.toFixed(2)} L ${px2[0]!.toFixed(2)} ${px2[1]!.toFixed(2)} Z M 47 50 A 3 3 0 1 0 53 50 A 3 3 0 1 0 47 50 Z`;
    }
  }
  const pColor = fg(m.pointer_color) ?? "primary";
  const unit = unitOf(str(m.value_entity) ? ve : e);
  const valueText = value === undefined ? (id ? e.state === "unavailable" ? env.s.state.unavailable! : "–" : "–")
    : applyFormat(str(m.value_format), value) ?? `${fmtNumber(value, num(e.attributes.display_precision))}${unit ? ` ${unit}` : ""}`;
  const name = str(m.name) ?? (id ? nameOf(e, id) : "");
  const vPos = m.show_value === false ? "none" : str(m.value_position) ?? "center";
  const nPos = m.show_name === false ? "none" : str(m.name_position) ?? "top";
  const scale = size / 100;
  const inner = 2 * (r - thick / 2) * scale * 0.85;
  const vSize = clamp(Math.min((num(m.value_font_size) ?? 24) * Math.min(1, scale * 0.6 + 0.2), inner / (0.62 * Math.max(3, valueText.length))), 10, 96);
  const off = (x: unknown, y: unknown) => ({ ...(num(x) ? { offsetX: clamp(num(x)!, -500, 500) } : {}), ...(num(y) ? { offsetY: clamp(num(y)!, -500, 500) } : {}) });
  const valueNode = <VStack {...off(m.value_x_offset, m.value_y_offset)}><T size={vSize} weight={m.value_bold === true ? "bold" : "semibold"} color={fg(m.value_color)} mono transform={m.value_uppercase === true ? "uppercase" : undefined} lines={1}>{valueText}</T></VStack>;
  const nameNode = name ? <VStack {...off(m.name_x_offset, m.name_y_offset)}><T size={num(m.name_font_size) ?? 16} weight={m.name_bold === true ? "bold" : undefined} color={fg(m.name_color) ?? "secondary"} transform={m.name_uppercase === true ? "uppercase" : undefined} lines={1} align="center">{name}</T></VStack> : null;
  const centerOffset = half ? Math.round(height * 0.25) : pointer && pStyle !== "circle" && pStyle !== "highlight" && pStyle !== "cap" ? Math.round(height * 0.3) : 0;
  return (
    <VStack spacing={4} align="center" fillWidth={env.fill}>
      {nPos === "top" ? nameNode : null}
      {vPos === "top" ? valueNode : null}
      <ZStack width={size} height={height} align="center">
        {paths.map((p, i) => <Path key={i} d={p.d} viewBox={`0 0 100 ${vbH.toFixed(1)}`} stroke={p.stroke} strokeWidth={p.width} lineCap={p.cap ?? "round"} {...(p.opacity !== undefined ? { opacity: p.opacity } : {})} width={size} height={height} />)}
        {ticks.length ? <Path d={ticks.join(" ")} viewBox={`0 0 100 ${vbH.toFixed(1)}`} stroke={fg(m.tick_color) ?? "secondary"} strokeWidth={0.8} width={size} height={height} /> : null}
        {pointer ? <Path d={pointer} viewBox={`0 0 100 ${vbH.toFixed(1)}`} {...(pStyle === "line" ? { stroke: pColor, strokeWidth: clamp(num(m.pointer_width) ?? 6, 1, 20) / 3, lineCap: "round" as const } : { fill: pColor })} width={size} height={height} /> : null}
        {vPos === "center" || nPos === "center" ? (
          <VStack spacing={0} align="center" offsetY={centerOffset}>
            {nPos === "center" ? nameNode : null}
            {vPos === "center" ? valueNode : null}
          </VStack>
        ) : null}
      </ZStack>
      {m.show_min_max === true ? (
        <ZStack width={size} height={16} align="center">
          <VStack width={size} align="leading" padding={0}><T size={num(m.min_max_font_size) ?? 12} color={fg(m.min_max_color) ?? "secondary"} lines={1}>{fmtNumber(flip ? max : min)}</T></VStack>
          <VStack width={size} align="trailing" padding={0}><T size={num(m.min_max_font_size) ?? 12} color={fg(m.min_max_color) ?? "secondary"} lines={1}>{fmtNumber(flip ? min : max)}</T></VStack>
        </ZStack>
      ) : null}
      {vPos === "bottom" ? valueNode : null}
      {nPos === "bottom" ? nameNode : null}
    </VStack>
  );
}
