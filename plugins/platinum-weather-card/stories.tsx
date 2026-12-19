// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories, mock } from "@homatic/testing";
import { daily, ents, sensors, weatherOnly } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const s = (name: string, config: Record<string, unknown>, e: Record<string, unknown> = ents(), extra: Record<string, unknown> = {}) =>
  ({ name, config: { type: "custom:platinum-weather-card", ...config }, entities: e as never, locale: en, forecasts: mock.forecast as never, ...extra });
const only = (sec: string) => ({ show_section_overview: sec === "overview", show_section_extended: sec === "extended", show_section_slots: sec === "slots", show_section_daily_forecast: sec === "daily_forecast" });
const slotsCfg = { ...sensors, entity_possible_tomorrow: "sensor.pos_tom", entity_rainfall: "sensor.rain", entity_observed_max: "sensor.obs_max", entity_observed_min: "sensor.obs_min", entity_temp_next: "sensor.next", entity_temp_next_label: "sensor.next_label", entity_temp_following: "sensor.following", entity_temp_following_label: "sensor.following_label", entity_wind_speed_kt: "sensor.wind_kt", entity_wind_gust_kt: "sensor.gust_kt", entity_visibility: "sensor.vis", custom1_value: "sensor.custom", custom1_icon: "mdi:molecule-co2", custom1_units: "ppm" };

export default defineStories([
  s("Weather entity only", weatherOnly),
  s("Hungarian", weatherOnly, ents(), { locale: { language: "hu", uses24h: true } }),
  s("Sensors: all sections", { ...sensors, ...daily, text_card_title: "Home", text_card_title_2: "Budapest", text_update_time_prefix: "Updated", entity_extended: "sensor.extended" }),
  s("Overview: complete with decimals and separator", { ...sensors, ...only("overview"), text_card_title: "Home", text_update_time_prefix: "Updated", option_show_overview_decimals: true, option_show_overview_separator: true }),
  s("Overview: observations", { ...sensors, ...only("overview"), overview_layout: "observations", text_card_title: "Home" }),
  s("Overview: forecast", { ...sensors, ...only("overview"), overview_layout: "forecast", text_card_title: "Home" }),
  s("Overview: title only", { ...sensors, ...only("overview"), overview_layout: "title only", text_card_title: "Home", text_card_title_2: "Budapest" }),
  s("Extended forecast text", { entity_extended: "sensor.extended", entity_todays_uv_forecast: "sensor.today_uv", entity_todays_fire_danger: "sensor.today_fire", ...only("extended") }),
  s("Slots: rain and temperatures", { ...slotsCfg, ...only("slots"), option_today_temperature_decimals: true, option_today_rainfall_decimals: true, slot_l1: "pop", slot_l2: "popforecast", slot_l3: "possible_today", slot_l4: "possible_tomorrow", slot_l5: "rainfall", slot_l6: "humidity", slot_l7: "pressure", slot_l8: "observed_max", slot_r1: "observed_min", slot_r2: "forecast_max", slot_r3: "forecast_min", slot_r4: "temp_next", slot_r5: "temp_following", slot_r6: "temp_maximums", slot_r7: "temp_minimums", slot_r8: "uv_summary" }),
  s("Slots: wind, sun, custom, blank", { ...slotsCfg, ...only("slots"), slot_l1: "wind", slot_l2: "wind_kt", slot_l3: "visibility", slot_l4: "sun_next", slot_l5: "sun_following", slot_l6: "empty", slot_r1: "custom1", slot_r2: "fire_danger", slot_r3: "remove" }),
  s("Slots: Beaufort and pressure decimals", { ...slotsCfg, ...only("slots"), option_show_beaufort: true, option_pressure_decimals: 2 }),
  s("Slots: fire danger colour", { ...slotsCfg, entity_fire_danger: "sensor.fire_c", ...only("slots") }),
  s("Slots: 12-hour clock", { ...slotsCfg, ...only("slots"), option_time_format: "12hour" }),
  s("Daily: horizontal, 3 days", { ...daily, ...only("daily_forecast"), daily_forecast_days: 3 }),
  s("Daily: horizontal from weather entity", { entity: "weather.home", ...only("daily_forecast"), daily_forecast_days: 5 }),
  s("Daily: vertical with extended text", { ...daily, ...only("daily_forecast"), daily_forecast_layout: "vertical", daily_forecast_days: 3, daily_extended_forecast_days: 2 }),
  s("Daily: vertical from weather entity", { entity: "weather.home", ...only("daily_forecast"), daily_forecast_layout: "vertical", daily_forecast_days: 7 }),
  s("Section order", { ...sensors, ...daily, section_order: ["daily_forecast", "slots", "overview"], show_section_extended: false }),
  s("Tap and hold actions", { ...weatherOnly, tap_action: { action: "more-info" }, hold_action: { action: "navigate", navigation_path: "/lovelace/weather" } }),
  s("Tap action fails", { ...weatherOnly, tap_action: { action: "perform-action", perform_action: "light.turn_on", target: { entity_id: "light.k" } } }, ents(), {
    serviceError: "EFAILED", play: async (r: { press(n: unknown): Promise<void>; find(t: string): unknown }) => { await r.press(r.find("Pressable")); } }),
  s("Sensor unavailable", { ...sensors, ...only("overview") }, { ...ents(), "sensor.temp": "unavailable", "sensor.feels": "unavailable" }),
  s("No forecast", { ...weatherOnly, ...only("daily_forecast") }, ents(), { forecasts: {} as never }),
  s("Narrow card", weatherOnly, ents(), { layout: { width: 220 } }),
  s("Nothing configured", {}),
]);
