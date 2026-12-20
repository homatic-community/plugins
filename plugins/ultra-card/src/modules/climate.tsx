/** @jsxRuntime classic */
/** @jsx H */
/** @jsxFrag F */
import { H, F } from "../ui.ts";
// climate: thermostat with a dial, current and target temperature, ± steppers, modes, fan and presets.
import { HStack, Path, Picker, Pressable, Spacer, VStack, ZStack, arcPath, useEntity } from "../ui.ts";
import { fg, type Color } from "../color.ts";
import { useEnv } from "../env.ts";
import { clamp, fmtNumber, list, nameOf, num, str } from "../model.ts";
import { Ic, T, type ModuleProps } from "./common.tsx";

const MODE_ICON: Record<string, string> = { off: "mdi:power", heat: "mdi:fire", cool: "mdi:snowflake", heat_cool: "mdi:sun-snowflake-variant", auto: "mdi:thermostat-auto", dry: "mdi:water-percent", fan_only: "mdi:fan" };

export function ClimateModule({ m, run }: ModuleProps) {
  const env = useEnv();
  const id = str(m.entity);
  const e = useEntity(id);
  if (!id) return <T style="caption" color="secondary">{env.s.noEntity}</T>;
  const a = e.attributes;
  const down = e.state === "unavailable";
  const min = num(a.min_temp) ?? 7, max = num(a.max_temp) ?? 35;
  const step = num(m.temp_step_override) ?? num(a.target_temp_step) ?? 0.5;
  const target = num(a.temperature);
  const current = num(a.current_temperature);
  const unit = String(a.temperature_unit ?? (m.temperature_unit === "fahrenheit" ? "°F" : "°C"));
  const action = str(a.hvac_action) ?? e.state;
  const color: Color = (action === "heating" || e.state === "heat" ? fg(m.dial_color_heating) ?? "#ff7043"
    : action === "cooling" || e.state === "cool" ? fg(m.dial_color_cooling) ?? "#42a5f5"
    : e.state === "off" ? fg(m.dial_color_off) ?? "secondary" : fg(m.dial_color_idle) ?? "accent") as Color;
  const svc = (service: string, data: Record<string, string | number>) => run.go({ action: "perform-action", perform_action: `climate.${service}`, data, target: { entity_id: id } })();
  const setT = (d: number) => target !== undefined && svc("set_temperature", { temperature: clamp(Math.round((target + d) / step) * step, min, max) });
  const size = clamp(num(m.dial_size) ?? 200, 120, Math.min(env.width, 300));
  const frac = target === undefined ? 0 : clamp((target - min) / (max - min || 1), 0, 1);
  const showDial = m.show_dial !== false;
  const stepBtn = (icon: string, label: string, d: number) => (
    <Pressable onPress={() => setT(d)} accessibilityLabel={label} width={44} height={44} cornerRadius={22} background="secondary" disabled={down || env.inert || target === undefined}>
      <VStack width={44} height={44} align="center"><Spacer minLength={0} /><Ic name={icon} size={22} /><Spacer minLength={0} /></VStack>
    </Pressable>
  );
  const temps = (
    <VStack spacing={0} align="center">
      {m.show_target_temp !== false ? <T size={clamp(size / 5, 20, 48)} weight="semibold" mono color={fg(m.target_temp_color)}>{target === undefined ? "–" : `${fmtNumber(target)}${unit}`}</T> : null}
      {m.show_current_temp !== false && current !== undefined ? <T style="caption" color={fg(m.current_temp_color) ?? "secondary"}>{`${env.s.current} ${fmtNumber(current)}${unit}`}</T> : null}
      {m.show_equipment_status !== false ? <T style="caption" color={fg(m.mode_text_color) ?? color} lines={1}>{env.s.state[action] ?? action}</T> : null}
    </VStack>
  );
  const modes = list(a.hvac_modes).map(String).slice(0, 8);
  const fans = list(a.fan_modes).map(String).slice(0, 50);
  const presets = list(a.preset_modes).map(String).slice(0, 50);
  const humidity = num(a.current_humidity);
  return (
    <VStack spacing={10} align="center" fillWidth={env.fill} opacity={down ? 0.6 : 1}>
      {str(m.name) || id ? <T weight="semibold" lines={1}>{str(m.name) ?? nameOf(e, id)}</T> : null}
      {showDial ? (
        <ZStack width={size} height={Math.round(size * 0.85)}>
          <Path d={arcPath(50, 50, 44, -135, 135)} viewBox="0 0 100 85" stroke="secondary" strokeWidth={6} lineCap="round" opacity={0.3} width={size} height={Math.round(size * 0.85)} />
          {frac > 0 ? <Path d={arcPath(50, 50, 44, -135, -135 + 270 * frac)} viewBox="0 0 100 85" stroke={color} strokeWidth={6} lineCap="round" width={size} height={Math.round(size * 0.85)} /> : null}
          {temps}
        </ZStack>
      ) : temps}
      {m.show_temp_controls !== false ? <HStack spacing={24}>{stepBtn("mdi:minus", env.s.decrease, -step)}{m.show_power_button !== false && modes.includes("off") ? (
        <Pressable onPress={() => svc("set_hvac_mode", { hvac_mode: e.state === "off" ? modes.find((x) => x !== "off") ?? "heat" : "off" })} accessibilityLabel={env.s.power} width={44} height={44} cornerRadius={22} background={e.state === "off" ? "secondary" : color} backgroundOpacity={e.state === "off" ? 0.15 : 1} disabled={down || env.inert}>
          <VStack width={44} height={44} align="center"><Spacer minLength={0} /><Ic name="mdi:power" size={22} color={e.state === "off" ? "secondary" : "#ffffff"} /><Spacer minLength={0} /></VStack>
        </Pressable>) : null}{stepBtn("mdi:plus", env.s.increase, step)}</HStack> : null}
      {m.show_humidity !== false && humidity !== undefined ? <HStack spacing={4}><Ic name={str(m.humidity_icon) ?? "mdi:water-percent"} size={16} color={fg(m.humidity_color) ?? "secondary"} /><T style="caption" color={fg(m.humidity_color) ?? "secondary"}>{`${fmtNumber(humidity)} %`}</T></HStack> : null}
      {m.show_mode_switcher !== false && modes.length > 1 ? (
        <HStack spacing={6}>
          {modes.map((md) => (
            <Pressable key={md} onPress={() => svc("set_hvac_mode", { hvac_mode: md })} accessibilityLabel={env.s.state[md] ?? md} width={44} height={44} cornerRadius={12}
              background={md === e.state ? color : "secondary"} backgroundOpacity={md === e.state ? 1 : 0.15} disabled={down || env.inert}>
              <VStack width={44} height={44} align="center"><Spacer minLength={0} /><Ic name={MODE_ICON[md] ?? "mdi:thermostat"} size={20} color={md === e.state ? "#ffffff" : "secondary"} /><Spacer minLength={0} /></VStack>
            </Pressable>
          ))}
        </HStack>
      ) : null}
      {m.show_fan_controls !== false && fans.length ? <HStack spacing={8} fillWidth><T style="caption" color="secondary">{env.s.fan}</T><Spacer minLength={4} /><Picker value={String(a.fan_mode ?? fans[0]).slice(0, 64)} options={fans.map((f) => ({ value: f.slice(0, 64), label: f.slice(0, 64) }))} onChange={({ value }) => svc("set_fan_mode", { fan_mode: value })} disabled={down || env.inert} accessibilityLabel={env.s.fan} /></HStack> : null}
      {m.show_preset_modes !== false && presets.length ? <HStack spacing={8} fillWidth><T style="caption" color="secondary">{env.s.preset}</T><Spacer minLength={4} /><Picker value={String(a.preset_mode ?? "none").slice(0, 64)} options={(presets.includes(String(a.preset_mode ?? "none")) ? presets : ["none", ...presets]).map((f) => ({ value: f.slice(0, 64), label: f.slice(0, 64) }))} onChange={({ value }) => svc("set_preset_mode", { preset_mode: value })} disabled={down || env.inert} accessibilityLabel={env.s.preset} /></HStack> : null}
    </VStack>
  );
}
