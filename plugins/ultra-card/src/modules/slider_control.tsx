/** @jsxRuntime classic */
/** @jsx H */
/** @jsxFrag F */
import { H, F } from "../ui.ts";
// slider_control: one or more sliders (numeric, brightness, colour temperature, hue, RGB channels) for entities.
import { useState } from "react";
import { HStack, Pressable, Slider, Spacer, Toggle, VStack, entityIcon, useEntity } from "../ui.ts";
import { type HassEntity, type JSONValue } from "@homatic/sdk";
import { entityColor, fg, type Color } from "../color.ts";
import { useEnv } from "../env.ts";
import { useRun } from "../actions.tsx";
import { clamp, fmtNumber, nameOf, num, objs, str, unitOf, type Obj } from "../model.ts";
import { Ic, T, type ModuleProps } from "./common.tsx";

interface Range { min: number; max: number; step: number; value: number | undefined; suffix: string; track?: "brightness" | "colorTemperature" | "hue" }

/** Range and current value of a bar for its entity. */
export function barRange(b: Obj, e: HassEntity): Range {
  const type = str(b.type) ?? "numeric";
  const domain = e.entity_id?.split(".")[0] ?? "";
  const a = e.attributes;
  const def = (min: number, max: number, step: number, value: number | undefined, suffix: string, track?: Range["track"]): Range => ({
    min: num(b.min_value) ?? min, max: num(b.max_value) ?? max, step: num(b.step) ?? step, value, suffix: str(b.value_suffix) ?? suffix, ...(track ? { track } : {}),
  });
  const rgb = Array.isArray(a.rgb_color) ? a.rgb_color.map(Number) : undefined;
  switch (type) {
    case "brightness": return def(0, 100, 1, e.state === "off" ? 0 : num(a.brightness) !== undefined ? Math.round((num(a.brightness)! / 255) * 100) : undefined, "%", "brightness");
    case "color_temp": return def(num(a.min_color_temp_kelvin) ?? 2000, num(a.max_color_temp_kelvin) ?? 6500, 50, num(a.color_temp_kelvin), "K", "colorTemperature");
    case "rgb": return def(0, 360, 1, Array.isArray(a.hs_color) ? num(a.hs_color[0]) : undefined, "°", "hue");
    case "red": return def(0, 255, 1, rgb?.[0], "");
    case "green": return def(0, 255, 1, rgb?.[1], "");
    case "blue": return def(0, 255, 1, rgb?.[2], "");
    case "attribute": return def(num(a.min) ?? 0, num(a.max) ?? 100, 1, num(a[str(b.attribute) ?? ""]), "");
  }
  switch (domain) {
    case "light": return def(0, 100, 1, e.state === "off" ? 0 : num(a.brightness) !== undefined ? Math.round((num(a.brightness)! / 255) * 100) : undefined, "%", "brightness");
    case "cover": return def(0, 100, 1, num(a.current_position), "%");
    case "fan": return def(0, 100, num(a.percentage_step) ?? 1, num(a.percentage), "%");
    case "media_player": return def(0, 100, 1, num(a.volume_level) !== undefined ? Math.round(num(a.volume_level)! * 100) : undefined, "%");
    case "climate": return def(num(a.min_temp) ?? 7, num(a.max_temp) ?? 35, num(a.target_temp_step) ?? 0.5, num(a.temperature), String(a.unit_of_measurement ?? "°"));
    default: return def(num(a.min) ?? 0, num(a.max) ?? 100, num(a.step) ?? 1, num(e.state), unitOf(e));
  }
}

/** The service call that sets a bar's value. */
export function setCall(b: Obj, e: HassEntity, v: number): { domain: string; service: string; data: Record<string, JSONValue> } | undefined {
  const type = str(b.type) ?? "numeric";
  const domain = e.entity_id.split(".")[0]!;
  const rgb = Array.isArray(e.attributes.rgb_color) ? e.attributes.rgb_color.map(Number) : [255, 255, 255];
  switch (type) {
    case "brightness": return { domain: "light", service: "turn_on", data: { brightness_pct: Math.round(v) } };
    case "color_temp": return { domain: "light", service: "turn_on", data: { color_temp_kelvin: Math.round(v) } };
    case "rgb": return { domain: "light", service: "turn_on", data: { hs_color: [Math.round(v), 100] } };
    case "red": case "green": case "blue": {
      const c = [...rgb]; c[type === "red" ? 0 : type === "green" ? 1 : 2] = Math.round(v);
      return { domain: "light", service: "turn_on", data: { rgb_color: c } };
    }
    case "attribute": return undefined;
  }
  switch (domain) {
    case "light": return { domain: "light", service: "turn_on", data: { brightness_pct: Math.round(v) } };
    case "cover": return { domain: "cover", service: "set_cover_position", data: { position: Math.round(v) } };
    case "fan": return { domain: "fan", service: "set_percentage", data: { percentage: Math.round(v) } };
    case "media_player": return { domain: "media_player", service: "volume_set", data: { volume_level: Math.round(v) / 100 } };
    case "climate": return { domain: "climate", service: "set_temperature", data: { temperature: v } };
    case "input_number": case "number": return { domain, service: "set_value", data: { value: v } };
    default: return undefined;
  }
}

function Bar({ b, m, vertical }: { b: Obj; m: Obj; vertical: boolean }) {
  const env = useEnv();
  const id = str(b.entity);
  const e = useEntity(id);
  const run = useRun();
  const [drag, setDrag] = useState<number | null>(null);
  const r = barRange(b, e);
  const value = drag ?? r.value ?? r.min;
  const pick = (k: string, d: unknown) => (b[k] !== undefined ? b[k] : m[k] !== undefined ? m[k] : d);
  const fillColor: Color = (pick("dynamic_fill_color", false) === true ? entityColor(e) : undefined) ?? fg(pick("slider_fill_color", undefined)) ?? "accent";
  const height = clamp(num(pick("slider_height", 40)) ?? 40, 8, 480);
  const name = str(b.name) ?? (id ? nameOf(e, id) : "");
  const show = (k: string) => pick(k, true) !== false;
  const unavailable = !id || e.state === "unavailable";
  const set = (v: number, end: boolean) => {
    setDrag(v);
    if (!end || !id) return;
    const c = setCall(b, e, v);
    if (!c) { setDrag(null); return; }
    run.go({ action: "perform-action", perform_action: `${c.domain}.${c.service}`, data: c.data, target: { entity_id: id } })();
    setTimeout(() => setDrag(null), 1500);
  };
  const toggle = () => run.go({ action: "toggle", entity: id! })();
  const iconName = str(pick("icon", undefined)) ?? (id ? entityIcon(e) : "mdi:tune");
  const icon = show("show_icon") ? (
    pick("icon_as_toggle", false) === true && id
      ? <Pressable onPress={toggle} accessibilityLabel={env.s.power} width={40} height={40} cornerRadius={20} disabled={env.inert}><VStack width={40} height={40} align="center"><Spacer minLength={0} /><Ic name={iconName} size={num(pick("icon_size", 22)) ?? 22} color={fg(pick("icon_color", undefined)) ?? (e.state === "on" ? fillColor : "secondary")} /><Spacer minLength={0} /></VStack></Pressable>
      : <Ic name={iconName} size={num(pick("icon_size", 22)) ?? 22} color={fg(pick("icon_color", undefined)) ?? "secondary"} />
  ) : null;
  const label = show("show_name") && name ? <T size={num(pick("name_size", 14)) ?? 14} color={fg(pick("name_color", undefined))} weight={pick("name_bold", false) === true ? "bold" : "medium"} lines={1}>{name}</T> : null;
  const valueText = show("show_value") ? <T size={num(pick("value_size", 14)) ?? 14} color={fg(pick("value_color", undefined)) ?? "secondary"} mono lines={1}>{r.value === undefined && drag === null ? "–" : `${fmtNumber(value)}${r.suffix}`}</T> : null;
  const slider = (
    <Slider value={clamp(value, r.min, r.max)} min={r.min} max={r.max} step={r.step} thumb={height < 20 || r.track === "colorTemperature" || r.track === "hue"}
      thickness={height} color={fillColor} trackStyle={r.track && m.use_gradient !== true ? r.track === "brightness" ? "plain" : r.track : "plain"}
      orientation={vertical ? "vertical" : "horizontal"} disabled={unavailable || env.inert || str(b.type) === "attribute"} accessibilityLabel={name || "slider"}
      onChange={({ value: v }) => set(v, false)} onEnd={({ value: v }) => set(v, true)}
      cornerRadius={m.slider_radius === "square" ? 0 : clamp(num(pick("border_radius", 10)) ?? 10, 0, 24)}
      {...(vertical ? { height: 200 } : { fillWidth: true })} />
  );
  const toggleNode = m.show_toggle === true && id ? <Toggle value={e.state === "on"} onChange={toggle} disabled={unavailable || env.inert} accessibilityLabel={env.s.power} /> : null;
  if (vertical) return <VStack spacing={6} align="center">{valueText}{slider}{icon}{label}{toggleNode}</VStack>;
  return (
    <VStack spacing={4} fillWidth>
      {label || valueText || icon || toggleNode ? (
        <HStack spacing={8} fillWidth>{icon}{label}<Spacer minLength={4} />{valueText}{toggleNode}</HStack>
      ) : null}
      {slider}
      {run.failed ? <T style="caption" color="error">{env.s.failed(run.failed)}</T> : null}
    </VStack>
  );
}

export function SliderControlModule({ m }: ModuleProps) {
  const env = useEnv();
  let bars = objs(m.bars).filter((b) => str(b.entity));
  if (!bars.length && str(m.entity)) bars = [{ id: "legacy", type: "numeric", entity: m.entity!, ...(m.name !== undefined ? { name: m.name } : {}), ...(m.min_value !== undefined ? { min_value: m.min_value } : {}), ...(m.max_value !== undefined ? { max_value: m.max_value } : {}), ...(m.step !== undefined ? { step: m.step } : {}) }];
  if (!bars.length) return <T style="caption" color="secondary">{env.s.noEntity}</T>;
  const vertical = m.orientation === "vertical";
  const gap = clamp(num(m.bar_spacing) ?? 12, 0, 64);
  const list = bars.slice(0, 8).map((b, i) => <Bar key={str(b.id) ?? i} b={b} m={m} vertical={vertical} />);
  return vertical ? <HStack spacing={gap} fillWidth={env.fill}><Spacer minLength={0} />{list}<Spacer minLength={0} /></HStack> : <VStack spacing={gap} fillWidth={env.fill}>{list}</VStack>;
}
