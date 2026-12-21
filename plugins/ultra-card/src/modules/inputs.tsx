/** @jsxRuntime classic */
/** @jsx H */
/** @jsxFrag F */
import { H, F } from "../ui.ts";
// Helper inputs: boolean, button, counter, number, select, slider, text, date/time and colour inputs.
import { useState } from "react";
import { DatePicker, HStack, Picker, Pressable, Slider, Spacer, TextField, Toggle, VStack, useEntity } from "../ui.ts";
import { type HassEntity } from "@homatic/sdk";
import { contrastOn, entityColor, fg, rgbOf } from "../color.ts";
import { useEnv } from "../env.ts";
import { clamp, fmtNumber, list, nameOf, num, str, unitOf, type Obj } from "../model.ts";
import { Ic, T, fmtState, type ModuleProps } from "./common.tsx";
import { IconButton } from "./controls.tsx";

const domainOf = (id: string | undefined) => id?.split(".")[0] ?? "";

/** The label above an input (`label`, else the entity name; `show_label: false` hides it). */
function Label({ m, e, id }: { m: Obj; e: HassEntity; id?: string }) {
  if (m.show_label === false) return null;
  const text = str(m.label) ?? (id ? nameOf(e, id) : undefined);
  return text ? <T size={num(m.font_size) ?? 14} color={fg(m.text_color) ?? "secondary"} lines={1}>{text}</T> : null;
}

function useInput(m: Obj) {
  const env = useEnv();
  const id = str(m.entity);
  const e = useEntity(id);
  const down = !id || e.state === "unavailable" || env.inert;
  return { env, id, e, down };
}

export function BooleanInputModule({ m, run }: ModuleProps) {
  const { env, id, e, down } = useInput(m);
  if (!id) return <T style="caption" color="secondary">{env.s.noEntity}</T>;
  const on = e.state === "on";
  const name = m.show_entity_name !== false ? str(m.label) ?? nameOf(e, id) : str(m.label);
  const stateText = m.show_state_text === true ? (on ? str(m.on_text) ?? env.s.on : str(m.off_text) ?? env.s.off) : undefined;
  return (
    <HStack spacing={8} fillWidth={env.fill}>
      {m.content_alignment === "center" || m.content_alignment === "right" ? <Spacer minLength={0} /> : null}
      <VStack spacing={0} align="leading">
        {name && m.show_label !== false ? <T size={num(m.font_size) ?? 15} color={fg(m.text_color)} lines={1}>{name}</T> : null}
        {stateText ? <T style="caption" color={on ? fg(m.on_color) ?? "on" : fg(m.off_color) ?? "secondary"}>{stateText}</T> : null}
      </VStack>
      {m.content_alignment === "center" || m.content_alignment === "left" ? null : <Spacer minLength={4} />}
      <Toggle value={on} onChange={() => run.go({ action: "toggle", entity: id })()} disabled={down} accessibilityLabel={name ?? id} />
      {m.content_alignment === "center" ? <Spacer minLength={0} /> : null}
    </HStack>
  );
}

export function ButtonInputModule({ m, run }: ModuleProps) {
  const { env, id, e, down } = useInput(m);
  if (!id) return <T style="caption" color="secondary">{env.s.noEntity}</T>;
  const back = fg(m.button_color) ?? "accent";
  const label = str(m.button_label) ?? nameOf(e, id);
  return (
    <Pressable onPress={run.go({ action: "perform-action", perform_action: `${domainOf(id) === "button" ? "button" : "input_button"}.press`, target: { entity_id: id } })} accessibilityLabel={label}
      padding={12} cornerRadius={10} background={back} backgroundOpacity={1} disabled={down} fillWidth={env.fill}>
      <HStack spacing={8} fillWidth={env.fill}><Spacer minLength={0} />{str(m.button_icon) ? <IconGlyph name={str(m.button_icon)!} color={fg(m.text_color) ?? contrastOn(back) ?? "#ffffff"} /> : null}<T size={num(m.font_size) ?? 15} weight="medium" color={fg(m.text_color) ?? contrastOn(back) ?? "#ffffff"} lines={1}>{label}</T><Spacer minLength={0} /></HStack>
    </Pressable>
  );
}
const IconGlyph = ({ name, color }: { name: string; color: ReturnType<typeof fg> }) => <Ic name={name} size={18} color={color} />;

export function CounterInputModule({ m, run }: ModuleProps) {
  const { env, id, e, down } = useInput(m);
  if (!id) return <T style="caption" color="secondary">{env.s.noEntity}</T>;
  const svc = (s: string) => run.go({ action: "perform-action", perform_action: `counter.${s}`, target: { entity_id: id } })();
  const value = <T size={m.counter_style === "compact" ? 18 : 28} weight="semibold" mono color={fg(m.text_color)}>{e.state === "unavailable" ? "–" : e.state}</T>;
  const color = fg(m.button_color);
  const controls = (
    <HStack spacing={10}>
      <IconButton icon="mdi:minus" label={env.s.decrease} onPress={() => svc("decrement")} disabled={down} color={color} />
      {m.counter_style !== "stacked" ? value : null}
      <IconButton icon="mdi:plus" label={env.s.increase} onPress={() => svc("increment")} disabled={down} color={color} />
      {m.show_reset !== false ? <IconButton icon="mdi:restore" label={env.s.reset} onPress={() => svc("reset")} disabled={down} /> : null}
    </HStack>
  );
  return (
    <VStack spacing={6} align={m.counter_style === "stacked" ? "center" : "leading"} fillWidth={env.fill}>
      <Label m={m} e={e} id={id} />
      {m.counter_style === "stacked" ? value : null}
      {controls}
    </VStack>
  );
}

function setValue(id: string, v: number) {
  return { action: "perform-action", perform_action: `${domainOf(id) === "number" ? "number" : "input_number"}.set_value`, data: { value: v }, target: { entity_id: id } };
}

export function NumberInputModule({ m, run }: ModuleProps) {
  const { env, id, e, down } = useInput(m);
  const [text, setText] = useState<string | null>(null);
  if (!id) return <T style="caption" color="secondary">{env.s.noEntity}</T>;
  const a = e.attributes;
  const min = num(a.min) ?? 0, max = num(a.max) ?? 100, step = num(a.step) ?? 1;
  const v = num(e.state);
  const submit = (s: string) => { const n = num(s.replace(",", ".")); setText(null); if (n !== undefined) run.go(setValue(id, clamp(n, min, max)))(); };
  return (
    <VStack spacing={6} fillWidth={env.fill}>
      <Label m={m} e={e} id={id} />
      <HStack spacing={8} fillWidth>
        {m.show_stepper !== false ? <IconButton icon="mdi:minus" label={env.s.decrease} onPress={() => v !== undefined && run.go(setValue(id, clamp(v - step, min, max)))()} disabled={down} /> : null}
        <TextField keyboard="number" value={text ?? (v === undefined ? "" : fmtNumber(v))} onChange={({ value }) => setText(value)} onSubmit={({ value }) => submit(value)} disabled={down} accessibilityLabel={nameOf(e, id)} fillWidth />
        {m.show_unit !== false && unitOf(e) ? <T color="secondary">{unitOf(e)}</T> : null}
        {m.show_stepper !== false ? <IconButton icon="mdi:plus" label={env.s.increase} onPress={() => v !== undefined && run.go(setValue(id, clamp(v + step, min, max)))()} disabled={down} /> : null}
      </HStack>
    </VStack>
  );
}

export function SliderInputModule({ m, run }: ModuleProps) {
  const { env, id, e, down } = useInput(m);
  const [drag, setDrag] = useState<number | null>(null);
  if (!id) return <T style="caption" color="secondary">{env.s.noEntity}</T>;
  const a = e.attributes;
  const min = num(a.min) ?? 0, max = num(a.max) ?? 100, step = num(a.step) ?? 1;
  const v = drag ?? num(e.state) ?? min;
  const unit = m.show_unit !== false ? unitOf(e) : "";
  return (
    <VStack spacing={4} fillWidth={env.fill}>
      <HStack fillWidth><Label m={m} e={e} id={id} /><Spacer minLength={4} />{m.show_value !== false ? <T mono color={fg(m.text_color)}>{`${fmtNumber(v)}${unit ? ` ${unit}` : ""}`}</T> : null}</HStack>
      <Slider value={clamp(v, min, max)} min={min} max={max} step={step} color={fg(m.slider_color) ?? "accent"} thickness={clamp(num(m.slider_height) ?? 6, 2, 480)}
        onChange={({ value }) => setDrag(value)} onEnd={({ value }) => { setDrag(null); run.go(setValue(id, value))(); }} disabled={down} accessibilityLabel={nameOf(e, id)} fillWidth />
      {m.show_min_max === true ? <HStack fillWidth><T style="caption" color="secondary">{fmtNumber(min)}</T><Spacer minLength={0} /><T style="caption" color="secondary">{fmtNumber(max)}</T></HStack> : null}
    </VStack>
  );
}

export function SelectInputModule({ m, run }: ModuleProps) {
  const { env, id, e, down } = useInput(m);
  if (!id) return <T style="caption" color="secondary">{env.s.noEntity}</T>;
  const opts = list(e.attributes.options).map(String).slice(0, 50);
  const pick = (v: string) => run.go({ action: "perform-action", perform_action: `${domainOf(id) === "select" ? "select" : "input_select"}.select_option`, data: { option: v }, target: { entity_id: id } })();
  const style = m.select_style === "segmented" && opts.length <= 5 ? "segmented" : "menu";
  if (m.select_style === "chips") {
    return (
      <VStack spacing={6} fillWidth={env.fill}>
        <Label m={m} e={e} id={id} />
        <HStack spacing={6}>
          {opts.slice(0, 6).map((o) => (
            <Pressable key={o} onPress={() => pick(o)} accessibilityLabel={o} height={40} padding={10} cornerRadius={20} background={o === e.state ? fg(m.active_color) ?? "accent" : "secondary"} backgroundOpacity={o === e.state ? 1 : 0.15} disabled={down}>
              <T size={13} color={o === e.state ? "#ffffff" : undefined} lines={1}>{o}</T>
            </Pressable>
          ))}
        </HStack>
      </VStack>
    );
  }
  return (
    <VStack spacing={6} fillWidth={env.fill}>
      <Label m={m} e={e} id={id} />
      <Picker style={style} value={e.state.slice(0, 64)} options={opts.map((o) => ({ value: o.slice(0, 64), label: o.slice(0, 64) }))} onChange={({ value }) => pick(value)} disabled={down} accessibilityLabel={nameOf(e, id)} fillWidth={style === "segmented"} />
    </VStack>
  );
}

export function TextInputModule({ m, run }: ModuleProps) {
  const { env, id, e, down } = useInput(m);
  const [text, setText] = useState<string | null>(null);
  if (!id) return <T style="caption" color="secondary">{env.s.noEntity}</T>;
  const value = text ?? (e.state === "unknown" || e.state === "unavailable" ? "" : e.state);
  const max = clamp(num(e.attributes.max) ?? 255, 1, 1000);
  return (
    <VStack spacing={6} fillWidth={env.fill}>
      <Label m={m} e={e} id={id} />
      <TextField value={value.slice(0, 1000)} placeholder={str(m.placeholder)?.slice(0, 200) ?? ""} maxLength={max} onChange={({ value: v }) => setText(v)}
        onSubmit={({ value: v }) => { setText(null); run.go({ action: "perform-action", perform_action: `${domainOf(id) === "text" ? "text" : "input_text"}.set_value`, data: { value: v }, target: { entity_id: id } })(); }}
        disabled={down} accessibilityLabel={nameOf(e, id)} fillWidth />
      {m.show_character_count === true ? <T style="caption" color="secondary">{`${value.length}/${max}`}</T> : null}
    </VStack>
  );
}

/** input_datetime state → DatePicker value and mode. */
export function datetimeOf(e: HassEntity, wanted: string | undefined): { mode: "date" | "time" | "datetime"; value: string } {
  const hasDate = e.attributes.has_date !== false, hasTime = e.attributes.has_time !== false;
  const mode = wanted === "date" || wanted === "time" || wanted === "datetime" ? wanted : hasDate && hasTime ? "datetime" : hasDate ? "date" : "time";
  const s = e.state;
  const date = /^\d{4}-\d{2}-\d{2}/.exec(s)?.[0] ?? "";
  const time = /(\d{2}:\d{2})(:\d{2})?$/.exec(s)?.[1] ?? "";
  return { mode, value: mode === "date" ? date : mode === "time" ? time : date && time ? `${date}T${time}` : "" };
}

export function DatetimeInputModule({ m, run }: ModuleProps) {
  const { env, id, e, down } = useInput(m);
  if (!id) return <T style="caption" color="secondary">{env.s.noEntity}</T>;
  const d = datetimeOf(e, str(m.display_mode_datetime));
  const set = (v: string) => {
    const data: Record<string, string> = d.mode === "date" ? { date: v } : d.mode === "time" ? { time: v } : { datetime: v.replace("T", " ") };
    run.go({ action: "perform-action", perform_action: "input_datetime.set_datetime", data, target: { entity_id: id } })();
  };
  return (
    <HStack spacing={8} fillWidth={env.fill}>
      <Label m={m} e={e} id={id} />
      <Spacer minLength={4} />
      {d.value ? <DatePicker mode={d.mode} value={d.value} onChange={({ value }) => set(value)} disabled={down} accessibilityLabel={nameOf(e, id)} /> : <T color="secondary">{fmtState(e, env.s)}</T>}
    </HStack>
  );
}

const SWATCHES = ["#ffffff", "#ff3b30", "#ff9500", "#ffcc00", "#34c759", "#007aff", "#af52de"];

export function ColorInputModule({ m, run }: ModuleProps) {
  const { env, id, e, down } = useInput(m);
  if (!id) return <T style="caption" color="secondary">{env.s.noEntity}</T>;
  const light = domainOf(id) === "light";
  const current = light ? entityColor(e) : fg(e.state);
  const set = (hex: string) => {
    const rgb = rgbOf(hex)!;
    run.go(light
      ? { action: "perform-action", perform_action: "light.turn_on", data: { rgb_color: rgb }, target: { entity_id: id } }
      : { action: "perform-action", perform_action: `${domainOf(id) === "text" ? "text" : "input_text"}.set_value`, data: { value: hex }, target: { entity_id: id } })();
  };
  return (
    <VStack spacing={6} fillWidth={env.fill}>
      <HStack spacing={8} fillWidth>
        <Label m={m} e={e} id={id} />
        <Spacer minLength={4} />
        {m.show_preview !== false && current ? <VStack width={24} height={24} cornerRadius={12} background={current} backgroundOpacity={1} borderColor="secondary" borderWidth={1} /> : null}
        {m.show_hex_input !== false && current?.startsWith("#") ? <T mono color="secondary">{current}</T> : null}
      </HStack>
      <HStack spacing={6}>
        {SWATCHES.map((c) => (
          <Pressable key={c} onPress={() => set(c)} accessibilityLabel={c} width={40} height={40} cornerRadius={20} background={c as `#${string}`} backgroundOpacity={1} borderColor="secondary" borderWidth={current === c ? 3 : 1} disabled={down}>
            <VStack width={40} height={40} />
          </Pressable>
        ))}
      </HStack>
    </VStack>
  );
}
