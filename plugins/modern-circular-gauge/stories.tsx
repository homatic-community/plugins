// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories, mock } from "@homatic/testing";
import { entities, segments, simple } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const room = { type: "custom:modern-circular-gauge", entity: "sensor.room_temp", min: 10, max: 30, unit: "°C" };
const s = (name: string, config: Record<string, unknown>, extra: Record<string, unknown> = {}) =>
  ({ name, config: { ...simple, ...config }, entities: entities() as never, locale: en, history: mock.history.auto, ...extra });
const r = (name: string, config: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({ name, config: { ...room, ...config }, entities: entities() as never, locale: en, history: mock.history.auto, ...extra });
const temp = [{ from: 13, color: [11, 182, 239] }, { from: 19, color: [43, 255, 0] }, { from: 24, color: [252, 161, 3] }];

export default defineStories([
  s("Simple gauge", {}),
  s("Hungarian", {}, { locale: { language: "hu", uses24h: true } }),
  s("Light dashboard", {}, { theme: { colorScheme: "light" } }),
  s("Half gauge", { gauge_type: "half", name: "Power plug" }),
  s("Full gauge", { gauge_type: "full" }),
  s("Full gauge, rotated", { gauge_type: "full", rotate_gauge: true }),
  s("Header on top, custom name and font", { name: "Power plug", header_position: "top", header_font_size: 18 }),
  s("Header hidden", { show_header: false }),
  s("Icon: custom, larger, higher", { icon: "mdi:flash", icon_size: 18, icon_vertical_position: 70 }),
  s("Icon hidden", { show_icon: false }),
  s("Entity picture", { entity: "sensor.pic", show_entity_picture: true }, { entities: { ...entities(), "sensor.pic": { state: "5", attributes: { friendly_name: "Camera", entity_picture: "/local/cat.png" } } } }),
  s("Decimals and unit superscript off", { decimals: 1, unit: "kW", unit_superscript: false }),
  s("Attribute", { entity: "sensor.attr", attribute: "level", max: 100, decimals: 1, unit: "%" }),
  s("State and unit hidden", { show_state: false }),
  s("Unit hidden", { show_unit: false }),
  s("Big state font", { state_font_size: 36 }),
  s("State text override", { state_text: "Heavy load" }),
  s("State format: percentage", { state_format: "percentage" }),
  s("State format: direction", { entity: "sensor.wind_dir", max: 360, state_format: "direction", name: "Wind" }),
  s("Gauge radius and widths", { gauge_radius: 40, gauge_background_style: { width: 12, color: "#3b3b5c", opacity: 0.6 }, gauge_foreground_style: { width: 8, color: "#ff7043" } }),
  s("Start from zero", { entity: "sensor.attr", attribute: "level", min: -100, max: 100, start_from_zero: true, unit: "%" }, { entities: { ...entities(), "sensor.attr": { state: "on", attributes: { level: -40, unit_of_measurement: "kW" } } } }),
  s("Inverted mode", { inverted_mode: true }),
  r("Segments", { segments: temp, adaptive_icon_color: true, adaptive_state_color: true }),
  r("Segment labels", { segments: [{ from: 0, color: "green", label: "Cold" }, { from: 20, color: "orange", label: "Warm" }], adaptive_state_color: true }),
  r("Needle with segments", { needle: true, segments: temp }),
  r("Needle: arrow, line and custom", { needle: true, needle_config: { type: "arrow", scale: 1.6, border_width: 2 } }),
  r("Needle: line", { needle: true, segments: temp, needle_config: { type: "line", scale: 2, border_width: 3 } }),
  r("Needle: custom path", { needle: true, needle_config: { type: "custom", custom_path: "M 6 0 L -4 -5 L -1 0 L -4 5 Z", scale: 1.4, rotate: 0 } }),
  r("Smooth segments gradient", { smooth_segments: true, segments: temp, gauge_foreground_style: { color: "adaptive" }, gauge_background_style: { width: 2, color: "adaptive" }, adaptive_icon_color: true }),
  s("Secondary entity", { secondary: { entity: "sensor.voltage", decimals: 0 } }),
  s("Secondary big with labels", { label: "Power", secondary: { entity: "sensor.voltage", state_size: "big", label: "Voltage", decimals: 0 } }),
  s("Secondary as text", { secondary: "Rising" }),
  s("Tertiary entity", { tertiary: { entity: "sensor.humidity", label: "Humidity", decimals: 0 }, secondary: { entity: "sensor.voltage", decimals: 0 } }),
  r("Dual gauge (secondary inner)", { secondary: { entity: "sensor.target_temp", unit: "°C", show_gauge: "inner", min: 10, max: 30 } }),
  r("Triple gauge", { secondary: { entity: "sensor.target_temp", unit: "°C", show_gauge: "inner", min: 10, max: 30 }, tertiary: { entity: "sensor.humidity", show_gauge: "inner", min: 0, max: 100 } }),
  r("Secondary as a dot", { secondary: { entity: "sensor.target_temp", unit: "°C", show_gauge: "outer", min: 10, max: 30 } }),
  s("Combined gauge", { gauge_type: "full", combine_gauges: true, secondary: { entity: "sensor.voltage", decimals: 0 } }),
  s("History graph", { show_graph: true, graph_hours_to_show: 24, graph_points_per_hour: 2, secondary: { entity: "sensor.voltage", show_in_graph: true, decimals: 0 } }),
  s("History graph, adaptive range", { show_graph: true, adaptive_graph_range: true }),
  s("Timer", { entity: "timer.kettle", max: "", name: "Kettle" }),
  s("Timer, compact time", { entity: "timer.kettle", max: "", time_format: "compact", show_seconds: false }),
  s("Timestamp", { entity: "sensor.next_alarm", max: 7200, name: "Next alarm" }),
  s("Duration sensor in minutes", { entity: "sensor.cook_time", max: 7200, time_format: "minutes" }),
  s("Jinja templates", { max: "{{ states('sensor.max_number') | float * 25 }}", name: "{{ 'Power plug' }}", icon: "{{ 'mdi:flash-outline' }}", secondary: "{{ 'Rising' if true else 'Falling' }}" }),
  s("Tap actions", { name: "Power plug", tap_action: { action: "none" } }),
  s("Action fails", { tap_action: { action: "url", url: "https://example.com" } }, { play: async (x: { press(n: unknown): Promise<void>; find(t: string): unknown }) => { await x.press(x.find("Pressable")); } }),
  s("Badge", { type: "custom:modern-circular-gauge-badge", name: "Power", show_name: true }),
  s("Badge with segments", { type: "custom:modern-circular-gauge-badge", segments, gauge_foreground_style: { color: "adaptive" } }),
  s("Unavailable", {}, { entities: { ...entities(), "sensor.power": "unavailable" } }),
  s("Non-numeric state", {}, { entities: { ...entities(), "sensor.power": "high" } }),
  s("Entity not found", { entity: "sensor.nope" }, { entities: {} }),
  { name: "Missing entity option", config: { type: "custom:modern-circular-gauge" }, entities: {}, locale: en },
  s("Templated entity", { entity: "{{ 'sensor.power' }}" }),
  s("JavaScript template", { max: "[[[ return 1000 ]]]" }),
  s("Narrow card", { secondary: { entity: "sensor.voltage", decimals: 0 } }, { layout: { width: 180 } }),
]);
