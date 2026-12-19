// Storybook scenarios (`npm run storybook`): one per documented option group and error state.
import { defineStories } from "@homatic/testing";
import { NOW, areas, base, co2, door, entities, forecast, smoke } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
type R = { press: (n: unknown) => Promise<void>; find: (t: string, p: (n: { props: Record<string, unknown> }) => boolean) => unknown };
const s = (name: string, config: Record<string, unknown>, extra: Record<string, unknown> = {}) =>
  ({ name, config: { ...base, ...config }, entities: entities() as never, areas: areas as never, forecasts: { "weather.home": { daily: forecast } } as never, now: NOW, locale: en, ...extra });
const tap = (label: string) => async (r: R) => { await r.press(r.find("Pressable", (p) => p.props.accessibilityLabel === label)); };
const clearCfg = { alerts: [{ ...door, entity: "binary_sensor.back_door" }], show_when_clear: true };

export default defineStories([
  s("One alert", { alerts: [door] }),
  s("Hungarian", { alerts: [smoke] }, { locale: { language: "hu", uses24h: true } }),
  s("Cycling alerts with counter", { alerts: [smoke, door, co2], cycle_interval: 5 }),
  s("Themes and levels", { alerts: [{ ...smoke, theme: "fire" }] }),
  s("Battery filter with placeholders", { alerts: [{ entity_filter: "battery", attribute: "battery_level", operator: "<=", state: "20", message: "Low battery: {name} ({state}%)", theme: "battery", battery_trim_name: true }] }),
  s("Device class and area", { alerts: [{ device_class: ["door", "window"], state: "on", message: "{name} is open", theme: "caution", show_filter_state: true }] }),
  s("Timer countdown", { alerts: [{ entity: "timer.tea", state: "active", message: "Tea ready in {timer}", theme: "info" }] }),
  s("Secondary value and text", { alerts: [{ entity: "sensor.open_zones", operator: "!=", state: "0", message: "Zones open", secondary_entity: "sensor.open_zones", secondary_attribute: "zone_names", show_secondary_name: true, secondary_text: "Check before leaving", theme: "warning" }] }),
  s("Template state and message", { alerts: [{ entity: "sensor.co2", operator: ">", state: "{{ states('input_number.threshold') }}", message: "CO2 {{ states('sensor.co2') }} ppm", theme: "storm" }] }),
  s("AND condition", { alerts: [{ entity: "binary_sensor.front_door", state: "on", conditions: [{ entity: "input_boolean.night", state: "on" }], message: "Door open at night", theme: "intruder" }] }),
  s("Compact", { alerts: [door], compact: true }),
  s("Vertical, centred, large buttons", { alerts: [door], vertical: true, large_buttons: true }),
  s("Persistent alert", { alerts: [{ ...door, persistent: true }] }),
  s("Snooze menu", { alerts: [door, smoke] }, { play: tap("Snooze") }),
  s("History", { alerts: [door, smoke] }, { play: tap("History") }),
  s("All clear message", { ...clearCfg, clear_message: "Everything is fine" }),
  s("All clear clock", { ...clearCfg, clear_display_mode: "clock", clear_clock_show_seconds: false }),
  s("All clear weather and clock", { ...clearCfg, clear_display_mode: "weather_clock", clear_weather_entity: "weather.home" }),
  s("All clear forecast", { ...clearCfg, clear_display_mode: "forecast", clear_weather_entity: "weather.home" }),
  s("No alerts configured", {}),
  s("Entity not readable", { alerts: [door] }, { entities: {} as never }),
  s("Failed action", { alerts: [{ ...door, tap_action: { action: "perform-action", perform_action: "light.turn_on", target: { entity_id: "light.desk" } } }] }, { serviceError: "EFAILED", play: tap("Front door is open") }),
]);
