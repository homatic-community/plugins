/** @jsxRuntime classic */
/** @jsx H */
/** @jsxFrag F */
import { H, F } from "../ui.ts";
// light: preset buttons that set lights (brightness, colour, temperature, effect) or turn them off / toggle.
import { HStack, Pressable, Spacer, VStack, useEntity } from "../ui.ts";
import { contrastOn, entityColor, fg, rgbHex, type Color } from "../color.ts";
import { useEnv } from "../env.ts";
import { useRun } from "../actions.tsx";
import { chunk, clamp, list, num, objs, str, type Obj } from "../model.ts";
import { Ic, T, type ModuleProps } from "./common.tsx";
import type { JSONValue } from "@homatic/sdk";

/** Service and data of a preset (`light.turn_on` with its attributes, `turn_off`, or `toggle`). */
export function presetCall(p: Obj, transition?: number): { service: string; data: Record<string, JSONValue> } {
  const action = str(p.action) ?? "turn_on";
  if (action === "turn_off") return { service: "turn_off", data: transition !== undefined ? { transition } : {} };
  if (action === "toggle") return { service: "toggle", data: {} };
  const data: Record<string, JSONValue> = {};
  const b = num(p.brightness);
  if (b !== undefined) data.brightness = clamp(Math.round(b), 0, 255);
  if (num(p.color_temp) !== undefined) data.color_temp_kelvin = Math.round(1_000_000 / num(p.color_temp)!);
  for (const k of ["rgb_color", "hs_color", "xy_color", "rgbw_color", "rgbww_color"]) if (Array.isArray(p[k]) && list(p[k]).length) { data[k] = list(p[k]).map(Number); break; }
  if (num(p.white) !== undefined) data.white = num(p.white)!;
  if (str(p.effect)) data.effect = str(p.effect)!;
  const t = num(p.transition_time) ?? transition;
  if (t !== undefined) data.transition = t;
  return { service: "turn_on", data };
}

function Preset({ p, m, width }: { p: Obj; m: Obj; width?: number }) {
  const env = useEnv();
  const first = useEntity(str(list(p.entities)[0]));
  const ents = list(p.entities).map(String).filter((x) => x.includes("."));
  const rgb = Array.isArray(p.rgb_color) ? p.rgb_color.map(Number) : undefined;
  const presetColor = rgb && rgb.length >= 3 ? rgbHex(rgb[0]!, rgb[1]!, rgb[2]!) : undefined;
  const back: Color = (p.use_light_color_for_button === true ? entityColor(first) : undefined) ?? fg(p.button_color) ?? presetColor ?? "accent";
  const iconColor = (p.use_light_color_for_icon === true ? entityColor(first) : undefined) ?? fg(p.icon_color) ?? contrastOn(back) ?? "#ffffff";
  const text = (p.use_icon_color_for_text === true ? iconColor : undefined) ?? fg(p.text_color) ?? contrastOn(back) ?? "#ffffff";
  const showLabel = p.show_label !== undefined ? p.show_label !== false : m.show_labels !== false;
  const name = str(p.name) ?? "";
  const c = presetCall(p, num(m.default_transition_time));
  const run = useRun();
  return (
    <Pressable onPress={run.go(ents.length ? { action: "perform-action", perform_action: `light.${c.service}`, ...(Object.keys(c.data).length ? { data: c.data } : {}), target: { entity_id: ents }, ...(m.confirm_actions === true ? { confirmation: true } : {}) } : null)}
      accessibilityLabel={name || "preset"} padding={10} cornerRadius={clamp(num(p.border_radius) ?? 10, 0, 24)} background={back} backgroundOpacity={1} disabled={env.inert || !ents.length}
      {...(width ? { width } : {})}>
      <VStack spacing={4} align="center" {...(width ? { fillWidth: true } : {})}>
        {str(p.icon) ? <Ic name={str(p.icon)} size={22} color={iconColor} /> : null}
        {showLabel && name ? <T size={13} weight="medium" color={text} lines={1}>{name}</T> : null}
        {run.failed ? <T style="caption" color="error">{env.s.failed(run.failed)}</T> : null}
      </VStack>
    </Pressable>
  );
}

export function LightModule({ m }: ModuleProps) {
  const env = useEnv();
  const presets = objs(m.presets);
  if (!presets.length) return <T style="caption" color="secondary">{env.s.noEntity}</T>;
  const gap = clamp((num(m.button_gap) ?? 0.5) * 16, 0, 64);
  if (m.layout === "grid") {
    const cols = clamp(num(m.columns) ?? 3, 1, 8);
    const w = Math.max(40, Math.floor((env.width - gap * (cols - 1)) / cols));
    return <VStack spacing={gap} fillWidth={env.fill}>{chunk(presets, cols).map((row, i) => <HStack key={i} spacing={gap}>{row.map((p, j) => <Preset key={str(p.id) ?? j} p={p} m={m} width={w} />)}</HStack>)}</VStack>;
  }
  const a = str(m.button_alignment) ?? "center";
  const items = presets.map((p, j) => <Preset key={str(p.id) ?? j} p={p} m={m} />);
  const wrap = m.allow_wrapping !== false;
  const perRow = wrap ? Math.max(1, Math.floor(env.width / 96)) : presets.length;
  return (
    <VStack spacing={gap} fillWidth={env.fill}>
      {chunk(items, perRow).map((row, i) => (
        <HStack key={i} spacing={gap} fillWidth={env.fill}>
          {a !== "left" ? <Spacer minLength={0} /> : null}{row}{a !== "right" ? <Spacer minLength={0} /> : null}
        </HStack>
      ))}
    </VStack>
  );
}
