// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories } from "@homatic/testing";
import { ents, forecasts, minimal } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const s = (name: string, config: Record<string, unknown>, e: Record<string, unknown> = ents(), extra: Record<string, unknown> = {}) =>
  ({ name, config: { ...minimal, ...config }, entities: e as never, locale: en, forecasts: forecasts as never, ...extra });
const attrs = ["humidity", "pressure", "wind_speed", "visibility"];

export default defineStories([
  s("Default", {}),
  s("Hungarian", { current: { show_attributes: ["humidity", "wind_speed"] } }, ents(), { locale: { language: "hu", uses24h: true } }),
  s("Name override", { name: "Outside" }),
  s("Name parts", { name: [{ type: "text", text: "Garden" }, { type: "text", text: "-" }, { type: "entity" }] }),
  s("Current only", { show_forecast: false, current: { show_attributes: true } }),
  s("Forecast only", { show_current: false }),
  s("Attributes: default list", { current: { show_attributes: attrs } }),
  s("Attributes: compact layout", { current: { attributes_layout: "compact", show_attributes: [...attrs, "dew_point", "uv_index"] } }),
  s("Attributes: entities, labels, icons", { current: { show_attributes: [{ name: "humidity", entity: "sensor.outdoor_humidity", label: "Outdoors", icon: "mdi:flower" }, { entity: "sensor.pollen", label: "Pollen", icon: "mdi:flower-pollen" }, "wind_speed"] } }),
  s("Temperature entity, precision, secondary info", { current: { temperature_entity: "sensor.outdoor_temp", temperature_precision: 1, secondary_info_attribute: "humidity" } }),
  s("Secondary info from an entity", { current: { secondary_info_attribute: { entity: "sensor.pollen", icon: "mdi:flower" } } }),
  s("Hourly default with sun times", { default_forecast: "hourly" }),
  s("Hourly grouped by 3, 6 slots", { default_forecast: "hourly", forecast: { hourly_group_size: 3, hourly_slots: 6, extra_attribute: "precipitation_probability" } }),
  s("Daily: 5 slots and wind direction", { forecast: { daily_slots: 5, extra_attribute: "wind_direction" } }),
  s("Daily: UV index", { forecast: { daily_slots: 5, extra_attribute: "uv_index" } }),
  s("Only daily subscribed", { forecast_types: "daily", default_forecast: "hourly" }),
  s("Chart: temperature and precipitation", { forecast: { mode: "chart" } }),
  s("Chart: no colour thresholds, precision 1", { forecast: { mode: "chart", use_color_thresholds: false, temperature_precision: 1 } }),
  s("Chart: UV index with selector", { forecast: { mode: "chart", default_chart_attribute: "uv_index", show_attribute_selector: true } }),
  s("Chart: humidity, hourly", { default_forecast: "hourly", forecast: { mode: "chart", default_chart_attribute: "humidity", hourly_group_size: 2 } }),
  s("Custom icons path", { icons_path: "/local/img/weather-icons", forecast: { daily_slots: 4 } }),
  s("Fahrenheit", { temperature_unit: "fahrenheit", current: { show_attributes: ["dew_point", "apparent_temperature"] } }),
  s("Card tap navigates", { tap_action: { action: "navigate", navigation_path: "/lovelace/weather" } }),
  s("Tap action fails", { tap_action: { action: "perform-action", perform_action: "light.turn_on", target: { entity_id: "light.k" } } }, ents(), {
    serviceError: "EFAILED", play: async (r: { press(n: unknown): Promise<void>; findAll(t: string): unknown[] }) => { await r.press(r.findAll("Pressable")[0]); } }),
  s("No forecast", {}, ents(), { forecasts: {} as never }),
  s("Weather unavailable", {}, { ...ents(), "weather.home": "unavailable" }),
  s("Narrow card", { current: { show_attributes: attrs } }, ents(), { layout: { width: 220 } }),
  s("Missing entity", { entity: undefined }),
]);
