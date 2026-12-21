/** @jsxRuntime classic */
/** @jsx H */
/** @jsxFrag F */
import { H, F } from "../ui.ts";
// humidifier: power, target humidity, modes and current humidity.
import { HStack, Picker, Toggle, VStack, entityIcon, useEntity } from "../ui.ts";
import { fg } from "../color.ts";
import { useEnv } from "../env.ts";
import { fmtNumber, list, nameOf, num, str } from "../model.ts";
import { T, fmtState, type ModuleProps } from "./common.tsx";
import { Header, LabeledRow, LiveSlider } from "./controls.tsx";

export function HumidifierModule({ m, run }: ModuleProps) {
  const env = useEnv();
  const id = str(m.entity);
  const e = useEntity(id);
  if (!id) return <T style="caption" color="secondary">{env.s.noEntity}</T>;
  const a = e.attributes;
  const down = e.state === "unavailable" || env.inert;
  const svc = (service: string, data: Record<string, string | number>) => run.go({ action: "perform-action", perform_action: `humidifier.${service}`, data, target: { entity_id: id } })();
  const target = num(a.humidity);
  const current = num(a.current_humidity);
  const modes = list(a.available_modes).map(String).slice(0, 50);
  const color = fg(m.active_color) ?? "on";
  return (
    <VStack spacing={10} fillWidth={env.fill} opacity={e.state === "unavailable" ? 0.6 : 1}>
      <Header icon={str(m.icon) ?? entityIcon(e)} color={e.state === "on" ? color : "secondary"} title={m.show_name !== false ? str(m.name) ?? nameOf(e, id) : undefined}
        state={`${fmtState(e, env.s)}${m.show_current_humidity !== false && current !== undefined ? ` · ${fmtNumber(current)} %` : ""}`}>
        {m.show_power_button !== false ? <Toggle value={e.state === "on"} onChange={() => run.go({ action: "toggle", entity: id })()} disabled={down} accessibilityLabel={env.s.power} /> : null}
      </Header>
      {m.show_target_slider !== false && target !== undefined ? (
        <HStack spacing={8} fillWidth>
          <LiveSlider value={target} min={num(a.min_humidity) ?? 0} max={num(a.max_humidity) ?? 100} step={1} onEnd={(value) => svc("set_humidity", { humidity: Math.round(value) })} disabled={down} accessibilityLabel={env.s.target} fillWidth color={color} />
          <T mono color={fg(m.text_color)}>{`${fmtNumber(target)} %`}</T>
        </HStack>
      ) : null}
      {m.show_modes !== false && modes.length ? <LabeledRow label={env.s.mode}><Picker value={String(a.mode ?? modes[0]).slice(0, 64)} options={modes.map((x) => ({ value: x.slice(0, 64), label: x.slice(0, 64) }))} onChange={({ value }) => svc("set_mode", { mode: value })} disabled={down} accessibilityLabel={env.s.mode} /></LabeledRow> : null}
    </VStack>
  );
}
