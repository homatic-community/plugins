// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories } from "@homatic/testing";
import { entities, segs, simple } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const s = (name: string, config: Record<string, unknown>, extra: Record<string, unknown> = {}) =>
  ({ name, config: { ...simple, ...config }, entities: entities() as never, locale: en, ...extra });
const energy = [{ from: 0, color: "var(--green-color)" }, { from: 20, color: "var(--amber-color)" }, { from: 30, color: "var(--red-color)" }];
const iconTpl = "{{ {'icon': 'mdi:flash', 'color': 'orange', 'label': '5 W'} | tojson }}";
const segTpl = "{{ [{'from': 0, 'color': 'green'}, {'from': 20, 'color': 'red'}] | tojson }}";
const press = (label: string) => async (r: { press(n: unknown): Promise<void>; find(t: string, p: (n: { props: Record<string, unknown> }) => boolean): unknown }) => { await r.press(r.find("Pressable", (p) => p.props.accessibilityLabel === label)); };

export default defineStories([
  s("Severity gauge", { header: "Living room" }),
  s("Hungarian", { header: "Nappali" }, { locale: { language: "hu", uses24h: true } }),
  s("Light dashboard", { segments: energy }, { theme: { colorScheme: "light" } }),
  s("Segments, basic colour", { segments: energy }),
  s("Segments, interpolated colour", { segments: energy, severity_color_mode: "interpolation" }),
  s("Segments, gradient fill with gradient background", { segments: energy, severity_color_mode: "gradient", gradient_background: true, gradient_resolution: "medium" }),
  s("pos segments", { segments: [{ pos: 0, color: "var(--blue-color)" }, { pos: 0.5, color: "var(--green-color)" }, { pos: 1, color: "var(--red-color)" }], severity_color_mode: "interpolation" }),
  s("Centered severity gauge", { entity: "sensor.attr", attribute: "level", min: 0, max: 130, severity_centered: true, segments: energy }),
  s("Rounded ends and marker", { round: "full", marker: true }),
  s("Needle gauge", { needle: true, segments: energy }),
  s("Needle with a gradient", { needle: true, gradient: true, segments: energy, needle_color: { light: "#222222", dark: "#ffffff" } }),
  s("HA needle style", { needle: true, needle_style: "ha", segments: energy }),
  s("Custom needle shape", { needle: true, segments: energy, shapes: { main_needle: "M -45 0 L -30 -4 L -30 4 Z" }, needle_color: "#ff4081" }),
  s("Inner gauge, severity", { entity2: "sensor.target", inner: { min: 0, max: 100, segments: energy }, segments: energy }),
  s("Inner gauge, static", { entity2: "sensor.target", inner: { mode: "static", min: 0, max: 100, segments: energy } }),
  s("Inner gauge, needle", { entity2: "sensor.target", inner: { mode: "needle", min: 0, max: 100, segments: energy, needle_color: "#00e5ff" }, needle: true }),
  s("Inner value on the main gauge", { entity2: "sensor.target", inner: { mode: "on_main", min: 0, max: 100, needle_color: "#ffeb3b" }, segments: energy }),
  s("Equal layout", { entity2: "sensor.target", inner: { min: 0, max: 100 }, layout: "equal" }),
  s("Min and max indicators with labels", { min_indicator: { type: "entity", value: "sensor.min_today", color: "#2196f3", label: true, precision: 0 }, max_indicator: { type: "number", value: 30, color: "#f44336", label: true, label_color: "#ffffff" } }),
  s("Setpoint", { setpoint: { type: "number", value: 24, label: true, precision: 1, color: "var(--purple-color)" } }),
  s("Value texts", { value_texts: { primary: { value: "Warm", color: "orange", unit_of_measurement: "deg", unit_before_value: true, font_size_reduction: 8 } }, entity2: "sensor.target", titles: { primary: { value: "Temperature", color: "var(--primary-text-color)" }, secondary: { value: "Humidity" } } }),
  s("Icon as a value text", { value_texts: { primary: { value: "icon(mdi:thermometer)" } } }),
  s("Titles", { titles: { primary: { value: "Temperature", font_size: "18px" }, secondary: { value: "Indoor", color: "orange" } } }),
  s("Icons: battery and mode", { icons: { left: { type: "battery", value: "sensor.phone_battery", state: "binary_sensor.charging" }, right: { type: "hvac-mode", value: "climate.ac" } } }),
  s("Icon template", { icons: { right: { type: "template", value: iconTpl } } }, { templates: { [iconTpl]: '{"icon": "mdi:flash", "color": "orange", "label": "5 W"}' } }),
  s("Templates", { min: "{{ 10 }}", max: "{{ states('sensor.max_limit') | float }}", value: "{{ states(entity) | float + 1 }}", titles: { primary: { value: "{{ 'Updated' }}" } } }),
  s("Segments from a template", { segments: segTpl }, { templates: { [segTpl]: '[{"from": 0, "color": "green"}, {"from": 20, "color": "red"}]' } }),
  s("Attribute", { entity: "sensor.attr", attribute: "level", max: 100 }),
  s("Feature: temperature and modes", { feature_entity: "climate.ac", features: [{ type: "overview" }, { type: "adjust-temperature" }, { type: "climate-hvac-modes", hvac_modes: ["off", "cool", "heat"] }, { type: "climate-fan-modes" }, { type: "climate-preset-modes" }, { type: "climate-swing-modes" }] }),
  s("Feature: fan modes page", { feature_entity: "climate.ac", features: [{ type: "overview" }, { type: "adjust-temperature" }, { type: "climate-fan-modes" }] }, { play: press("Page 2: Fan mode") }),
  s("Feature: custom controls", { features: [{ type: "custom", page_icon: "mdi:lightbulb-group", controls: [{ icon: "mdi:lightbulb", action: "light.toggle", entity: "light.kitchen", active_state: "on", icon_color: "var(--amber-color)" }, { icon: "mdi:brightness-7", action: "light.turn_on", entity: "light.kitchen", attribute: "brightness", active_operator: "gt", active_state: 127, data: { brightness_pct: 100 } }, { icon: "mdi:brightness-5", action: "light.turn_on", entity: "light.kitchen", data: { brightness_pct: 20 } }] }] }),
  s("Feature action fails", { features: [{ type: "custom", controls: [{ icon: "mdi:lightbulb", action: "light.toggle", entity: "light.kitchen" }] }] }, { serviceError: "EFAILED", play: press("mdi:lightbulb") }),
  s("Tap actions", { tap_action: { action: "navigate", navigation_path: "/lovelace/climate" }, hold_action: { action: "more-info" } }),
  s("Action fails", { tap_action: { action: "url", url: "https://example.com" } }, { play: async (r: { press(n: unknown): Promise<void>; find(t: string): unknown }) => { await r.press(r.find("Pressable")); } }),
  s("Unavailable", {}, { entities: { ...entities(), "sensor.temp": "unavailable" } }),
  s("Non-numeric state", {}, { entities: { ...entities(), "sensor.temp": "warm" } }),
  s("Entity not found", { entity: "sensor.nope" }, { entities: {} }),
  { name: "Missing entity", config: { type: "custom:gauge-card-pro" }, entities: {}, locale: en },
  s("Narrow card", { entity2: "sensor.target", inner: { min: 0, max: 100 }, icons: { left: { type: "battery", value: "sensor.phone_battery" } } }, { layout: { width: 180 } }),
]);
