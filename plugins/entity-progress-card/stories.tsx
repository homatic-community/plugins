// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories, mock } from "@homatic/testing";
import { card, entities } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const s = (name: string, config: Record<string, unknown>, extra: Record<string, unknown> = {}) =>
  ({ name, config: { ...card, ...config }, entities: entities() as never, locale: en, history: mock.history.auto, ...extra });
const e = (name: string, entity: string, config: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) => s(name, { entity, name: undefined, icon: undefined, ...config }, extra);
const rows = [{ entity: "sensor.cpu", name: "CPU", theme: "critical_when_high" }, { entity: "sensor.phone_battery", name: "Phone", theme: "critical_when_low" }, { entity: "light.desk", name: "Desk lamp", theme: "light" }, { entity: "cover.blind", name: "Blind" }];

export default defineStories([
  s("Card", {}),
  s("Hungarian", {}, { locale: { language: "hu", uses24h: true } }),
  s("Light dashboard", { theme: "critical_when_high" }, { theme: { colorScheme: "light" } }),
  e("Battery: critical when low", "sensor.phone_battery", { theme: "critical_when_low" }),
  e("CPU: critical when high", "sensor.cpu", { theme: "critical_when_high" }),
  e("Temperature theme", "sensor.temp", { theme: "temperature" }),
  e("Light theme", "light.desk", { theme: "light" }),
  e("Custom theme", "sensor.washer_progress", { custom_theme: [{ min: 0, max: 50, color: "red" }, { min: 50, max: 80, color: "orange", icon: "mdi:alert" }, { min: 80, max: 100, color: "green" }] }),
  e("Colour mode: segment", "sensor.cpu", { theme: "critical_when_high", bar_color_mode: "segment", bar_size: "large" }),
  e("Colour mode: rainbow", "sensor.cpu", { theme: "critical_when_high", bar_color_mode: "rainbow", bar_size: "large" }),
  e("Colour mode: rainbow_full", "sensor.cpu", { theme: "critical_when_high", bar_color_mode: "rainbow_full", bar_size: "large" }),
  e("Colour mode: segment_full", "sensor.cpu", { theme: "critical_when_high", bar_color_mode: "segment_full", bar_size: "large" }),
  s("Colours: bar_color and color", { bar_color: "teal", color: "pink" }),
  s("Bar sizes and segments", { bar_size: "xlarge", bar_segments: 10 }),
  s("Reversed and right to left", { reverse: true, bar_orientation: "rtl" }),
  e("Centered at zero", "sensor.balance", { center_zero: true, theme: "critical_when_extreme_center", name: "Balance" }),
  s("Range, decimals, unit, sign", { entity: "sensor.temp", min_value: 0, max_value: 50, decimal: 2, unit: "deg", value_sign: true, icon: "mdi:thermometer", name: "Temperature" }),
  s("Max from another entity", { entity: "sensor.attrs", attribute: "level", max_value: { entity: "sensor.max_limit" }, name: "Weight" }),
  s("Hidden parts", { hide: ["icon", "unit"], state_content: ["state"] }),
  s("Hidden icon shape", { hide: ["shape"] }),
  s("Secondary info", { entity: "sensor.attrs", state_content: ["state", "mode", "last_changed"], custom_info: "Weekly", attribute: "level", max_value: 100 }),
  s("Vertical layout", { layout: "vertical" }),
  s("Watermarks", { watermark: { low: 20, high: 80 } }),
  e("Alert: border", "sensor.cpu", { alert_when: { above: 90 } }),
  e("Alert: background", "sensor.cpu", { alert_when: { above: 90, highlight: "background", color: "orange" } }),
  e("Alert: label", "sensor.cpu", { alert_when: { above: 90, highlight: "label", label: "Too high" } }),
  e("Trend and peak markers", "sensor.cpu", { trend_indicator: true, peak_marker: { window: 7200 } }),
  e("Light, cover, fan, timer", "timer.kettle", { name: "Kettle" }),
  e("Fan", "fan.bedroom"),
  s("Tap actions", { tap_action: { action: "navigate", navigation_path: "/lovelace/laundry" }, icon_tap_action: { action: "more-info" } }),
  s("Action fails", { tap_action: { action: "url", url: "https://example.com" } }, { play: async (r: { press(n: unknown): Promise<void>; find(t: string): unknown }) => { await r.press(r.find("Pressable")); } }),
  { name: "Template card", config: { type: "custom:entity-progress-card-template", entity: "sensor.washer_progress", percent: "{{ states('sensor.washer_progress') | float / 2 }}", name: "{{ 'Washer, half' }}", icon: "{{ 'mdi:washing-machine' }}", secondary: "{{ 'Rinsing' }}", color: "{{ 'orange' }}" }, entities: entities() as never, locale: en },
  { name: "Badge", config: { type: "custom:entity-progress-badge", entity: "sensor.cpu", theme: "critical_when_high", name: "CPU" }, entities: entities() as never, locale: en },
  { name: "Badge template", config: { type: "custom:entity-progress-badge-template", percent: "{{ 40 }}", name: "Tank", icon: "mdi:water" }, entities: entities() as never, locale: en },
  { name: "Tile feature", config: { type: "custom:entity-progress-feature", entity: "light.desk", theme: "light", hide: ["icon", "name"] }, entities: entities() as never, locale: en },
  { name: "Multi-card", config: { type: "custom:entity-progress-multi-card", bar_size: "medium", entities: rows }, entities: entities() as never, locale: en },
  { name: "Multi-feature", config: { type: "custom:entity-progress-multi-feature", entities: rows }, entities: entities() as never, locale: en },
  s("Unavailable", {}, { entities: { ...entities(), "sensor.washer_progress": "unavailable" } }),
  s("Unknown", {}, { entities: { ...entities(), "sensor.washer_progress": "unknown" } }),
  s("Non-numeric state", {}, { entities: { ...entities(), "sensor.washer_progress": "busy" } }),
  s("Entity not found", { entity: "sensor.nope" }, { entities: {} }),
  { name: "Missing entity", config: { type: "custom:entity-progress-card" }, entities: {}, locale: en },
  { name: "Multi-card without entities", config: { type: "custom:entity-progress-multi-card" }, entities: {}, locale: en },
  s("Narrow card", { theme: "critical_when_high", state_content: "state" }, { layout: { width: 180 } }),
]);
