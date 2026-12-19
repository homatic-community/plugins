// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories, mock } from "@homatic/testing";
import { ents, minimal } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const hide = (keep: "header" | "forecast_strip" | "forecast_list", over: Record<string, unknown> = {}) => ({
  header: { hide: keep !== "header" }, forecast_strip: { hide: keep !== "forecast_strip" }, forecast_list: { hide: keep !== "forecast_list" }, ...over,
});
const s = (name: string, config: Record<string, unknown>, e: Record<string, unknown> = ents(), extra: Record<string, unknown> = {}) =>
  ({ name, config: { ...minimal, time_zone: "UTC", ...config }, entities: e as never, locale: en, forecasts: mock.forecast as never, ...extra });
const rowsOnly = (rows: unknown[]) => ({ sections: hide("header", { header: { rows } }) });

export default defineStories([
  s("Default", {}),
  s("Hungarian", {}, ents(), { locale: { language: "hu", uses24h: true } }),
  s("Title and monochrome icons", { title: "Home", weather_icon_type: "monochrome" }),
  s("Night", {}, ents({ condition: "sunny", sun: "below_horizon" })),
  s("Fahrenheit, decimals", { temperature_unit: "fahrenheit", round_temperatures: false }, ents({ temp: 18.46 })),
  s("Additional temperature sensor", { additional_sensors: { temperature: "sensor.balcony" }, round_temperatures: false }),
  s("Tokyo time zone and Japanese locale", { entity: "weather.tokyo", title: "Tokyo", locale: "ja", time_zone: "Asia/Tokyo", sections: hide("forecast_strip", { forecast_strip: { forecast_type: "daily", count: 5 } }) }),
  s("Large temperature header", { weather_icon_type: "fill", sections: hide("header", { header: { weather_icon_size: "7rem", rows: [{ font_size: "4rem", alignment: "center", segments: [{ type: "weather", attribute: "temperature" }] }] } }) }),
  s("Header segments", { ...rowsOnly([
    { font_size: "3rem", segments: [{ type: "time", time_pattern: "HH:mm" }] },
    { segments: [{ type: "date", date_pattern: "EEE, d MMM" }, { type: "spacer" }, { type: "icon", icon: "mdi:water-percent" }, { type: "weather", attribute: "humidity" }] },
    { segments: [{ type: "icon", entity_id: "binary_sensor.front_door" }, { type: "template", template: "Door {{ 'open' if is_state('binary_sensor.front_door', 'on') else 'closed' }}" }] },
    { alignment: "center", segments: [{ type: "weather_icon" }, { type: "entity", entity_id: "sensor.balcony" }, { type: "text", text: "Balcony" }] },
  ]) }),
  s("Badge by band", { ...rowsOnly([{ font_size: "2rem", alignment: "center", segments: [{ type: "badge", entity_id: "sensor.aqi", background_color: { 0: "#00E400", 51: "#FFFF00", 101: "#FF7E00" } }] }]) }),
  s("Weather attributes and units", { ...rowsOnly([{ segments: [{ type: "weather", attribute: "wind_speed" }, { type: "weather", attribute: "pressure", unit: " hPa" }, { type: "weather", attribute: "wind_bearing", show_unit: false }] }]) }),
  s("Strip: hourly with sunset", { sections: hide("forecast_strip") }),
  s("Strip: hourly hour only, no attribute", { sections: hide("forecast_strip", { forecast_strip: { time_pattern: "H", hide_attribute: true, count: 8, font_size: "1.2rem" } }) }),
  s("Strip: daily wind", { weather_icon_type: "monochrome", sections: hide("forecast_strip", { forecast_strip: { forecast_type: "daily", attribute: "wind_speed", attribute_icon: "mdi:weather-windy", attribute_color: "#0288D1" } }) }),
  s("Strip: attribute missing", { sections: hide("forecast_strip", { forecast_strip: { attribute: "ozone" } }) }),
  s("Strip: wind gust", { sections: hide("forecast_strip", { forecast_strip: { forecast_type: "daily", attribute: "wind_gust_speed", attribute_icon: "mdi:weather-windy-variant" } }) }),
  s("List: pressure", { sections: hide("forecast_list", { forecast_list: { attribute: "pressure", gradient: { 1000: "#9ecae1", 1030: "#08519c" } } }) }),
  s("List: daily", { sections: hide("forecast_list") }),
  s("List: hourly, slim bars", { sections: hide("forecast_list", { forecast_list: { forecast_type: "hourly", count: 6, time_pattern: "HH:mm", row_height: "36px", bar_thickness: "6px" } }) }),
  s("List: precipitation with gradient", { sections: hide("forecast_list", { forecast_list: { attribute: "precipitation", attribute_unit: " mm", gradient: { 0: "#9ecae1", 10: "#08519c" } } }) }),
  s("List: other weather entity", { sections: hide("forecast_list", { forecast_list: { weather_entity: "weather.tokyo", count: 3, hide_current_temp_indicator: true } }) }),
  s("Tap action navigate", { tap_action: { action: "navigate", navigation_path: "/lovelace/weather" } }),
  s("Tap action fails", { tap_action: { action: "perform-action", perform_action: "light.turn_on", target: { entity_id: "light.k" } } }, { ...ents(), ...mock.entities(mock.light("light.k")) }, {
    serviceError: "EFAILED", play: async (r: { press(n: unknown): Promise<void>; find(t: string): unknown }) => { await r.press(r.find("Pressable")); } }),
  s("No forecast", {}, ents(), { forecasts: {} as never }),
  s("Weather unavailable", {}, { ...ents(), "weather.home": "unavailable" }),
  s("Narrow card", {}, ents(), { layout: { width: 200 } }),
  s("Missing entity", { entity: undefined }),
]);
