/** @jsxRuntime classic */
/** @jsx H */
/** @jsxFrag F */
import { H, F } from "../ui.ts";
// fan: power, speed (percentage), presets, oscillation and direction.
import { HStack, Picker, Toggle, VStack, entityIcon, useEntity } from "../ui.ts";
import { useEnv } from "../env.ts";
import { clamp, list, nameOf, num, str } from "../model.ts";
import { T, fmtState, type ModuleProps } from "./common.tsx";
import { Header, IconButton, LabeledRow, LiveSlider } from "./controls.tsx";

export function FanModule({ m, run }: ModuleProps) {
  const env = useEnv();
  const id = str(m.entity);
  const e = useEntity(id);
  if (!id) return <T style="caption" color="secondary">{env.s.noEntity}</T>;
  const a = e.attributes;
  const down = e.state === "unavailable" || env.inert;
  const on = e.state === "on";
  const svc = (service: string, data: Record<string, string | number | boolean> = {}) => run.go({ action: "perform-action", perform_action: `fan.${service}`, ...(Object.keys(data).length ? { data } : {}), target: { entity_id: id } })();
  const pct = num(a.percentage);
  const step = num(a.percentage_step) ?? 1;
  const presets = list(a.preset_modes).map(String).slice(0, 50);
  const w = clamp(env.width - 110, 80, 1000);
  return (
    <VStack spacing={10} fillWidth={env.fill} opacity={e.state === "unavailable" ? 0.6 : 1}>
      <Header icon={m.show_icon !== false ? str(m.icon) ?? entityIcon(e) : undefined} color={on ? "on" : "secondary"} title={m.show_title !== false ? str(m.name) ?? nameOf(e, id) : undefined}
        state={m.show_state !== false ? fmtState(e, env.s) + (m.show_percentage !== false && on && pct !== undefined ? ` · ${pct} %` : "") : undefined}>
        <Toggle value={on} onChange={() => run.go({ action: "toggle", entity: id })()} disabled={down} accessibilityLabel={env.s.power} />
      </Header>
      {m.show_percentage_control !== false && pct !== undefined ? (
        <HStack spacing={8} fillWidth>
          {m.show_speed_steppers === true ? <IconButton icon="mdi:minus" label={env.s.decrease} onPress={() => svc("set_percentage", { percentage: clamp(pct - step, 0, 100) })} disabled={down} /> : null}
          <LiveSlider value={pct} min={0} max={100} step={step} onEnd={(value) => svc("set_percentage", { percentage: Math.round(value) })} disabled={down} accessibilityLabel={env.s.fan} fillWidth thickness={24} thumb={false} color="on" />
          {m.show_speed_steppers === true ? <IconButton icon="mdi:plus" label={env.s.increase} onPress={() => svc("set_percentage", { percentage: clamp(pct + step, 0, 100) })} disabled={down} /> : null}
        </HStack>
      ) : null}
      {m.show_preset_modes !== false && presets.length ? <LabeledRow label={env.s.preset}><Picker value={String(a.preset_mode ?? presets[0]).slice(0, 64)} options={presets.map((p) => ({ value: p.slice(0, 64), label: p.slice(0, 64) }))} onChange={({ value }) => svc("set_preset_mode", { preset_mode: value })} disabled={down} accessibilityLabel={env.s.preset} /></LabeledRow> : null}
      {m.show_oscillate !== false && a.oscillating !== undefined ? <LabeledRow label={env.s.oscillate}><Toggle value={a.oscillating === true} onChange={({ value }) => svc("oscillate", { oscillating: value })} disabled={down} accessibilityLabel={env.s.oscillate} /></LabeledRow> : null}
      {m.show_direction === true && a.direction !== undefined ? <LabeledRow label={env.s.direction}><Picker style="segmented" value={String(a.direction)} options={[{ value: "forward", label: "↻" }, { value: "reverse", label: "↺" }]} onChange={({ value }) => svc("set_direction", { direction: value })} disabled={down} accessibilityLabel={env.s.direction} width={w > 160 ? 120 : 100} /></LabeledRow> : null}
    </VStack>
  );
}
