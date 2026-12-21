/** @jsxRuntime classic */
/** @jsx H */
/** @jsxFrag F */
import { H, F } from "../ui.ts";
// spinbox: − value + steppers for an input_number / number entity, or a local value.
import { useState } from "react";
import { HStack, Pressable, Spacer, VStack, useEntity, useService } from "../ui.ts";
import { contrastOn, fg } from "../color.ts";
import { useEnv } from "../env.ts";
import { clamp, fmtNumber, num, str, unitOf } from "../model.ts";
import { Ic, T, type ModuleProps } from "./common.tsx";

export function SpinboxModule({ m, tpl, run }: ModuleProps) {
  const env = useEnv();
  const id = str(m.entity);
  const e = useEntity(id);
  const call = useService();
  const [local, setLocal] = useState<number | null>(null);
  const min = num(m.min_value) ?? num(e.attributes.min) ?? 0;
  const max = num(m.max_value) ?? num(e.attributes.max) ?? 100;
  const step = num(m.step) ?? num(e.attributes.step) ?? 1;
  const value = local ?? (id ? num(e.state) : num(m.value)) ?? min;
  const set = (v: number) => {
    const next = clamp(Math.round(v / step) * step, min, max);
    setLocal(next);
    if (!id) return;
    const domain = id.split(".")[0]!;
    run.setFailed(null);
    call(domain === "number" ? "number" : "input_number", "set_value", { value: next }, { entity_id: id }).then(() => setLocal(null), (err: { code?: string }) => { setLocal(null); run.setFailed(err.code ?? "EFAILED"); });
  };
  const size = clamp(num(m.button_size) ?? 40, 40, 80);
  const btnBg = fg(tpl?.button_background_color) ?? fg(m.button_background_color) ?? "accent";
  const btnFg = fg(tpl?.button_text_color) ?? fg(m.button_text_color) ?? contrastOn(btnBg) ?? "#ffffff";
  const shape = str(m.button_shape) ?? "rounded";
  const radius = shape === "circle" ? clamp(size / 2, 0, 24) : shape === "square" ? 0 : 8;
  const unit = m.show_unit === false ? "" : str(m.unit) ?? unitOf(e);
  const disabled = (!!id && e.state === "unavailable") || env.inert;
  const btn = (icon: string, label: string, delta: number) => (
    <Pressable onPress={() => set(value + delta)} accessibilityLabel={label} width={size} height={size} cornerRadius={radius} background={btnBg} backgroundOpacity={1} disabled={disabled || (delta < 0 ? value <= min : value >= max)}>
      <VStack width={size} height={size} align="center"><Spacer minLength={0} /><Ic name={icon} size={size * 0.5} color={btnFg} /><Spacer minLength={0} /></VStack>
    </Pressable>
  );
  const valueNode = m.show_value === false ? null : <T size={num(m.value_font_size) ?? 22} weight="semibold" color={fg(tpl?.value_color) ?? fg(m.value_color)} mono lines={1}>{`${fmtNumber(value)}${unit ? ` ${unit}` : ""}`}</T>;
  const gap = clamp(num(m.button_gap) ?? num(m.button_spacing) ?? 12, 0, 64);
  const dec = btn(str(m.decrement_icon) ?? "mdi:minus", env.s.decrease, -step);
  const inc = btn(str(m.increment_icon) ?? "mdi:plus", env.s.increase, step);
  if (m.layout === "vertical") return <VStack spacing={gap} align="center" fillWidth={env.fill}>{inc}{valueNode}{dec}</VStack>;
  const pos = str(m.value_position) ?? "center";
  return (
    <HStack spacing={gap} fillWidth={env.fill}>
      <Spacer minLength={0} />
      {pos === "left" ? valueNode : null}
      {dec}
      {pos === "center" ? valueNode : null}
      {inc}
      {pos === "right" ? valueNode : null}
      <Spacer minLength={0} />
    </HStack>
  );
}
