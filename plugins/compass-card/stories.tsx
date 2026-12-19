// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories, mock } from "@homatic/testing";
import { entities, minimal, sun, uvBands, wind } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const s = (name: string, config: Record<string, unknown>, ents: Record<string, unknown> = entities(), extra: Record<string, unknown> = {}) =>
  ({ name, config: { type: "custom:compass-card", ...config }, entities: ents as never, locale: en, ...extra });

export default defineStories([
  s("Wind: friend direction and value", wind),
  s("Hungarian", wind, entities(), { locale: { language: "hu", uses24h: true } }),
  s("Sun: circle indicator and an attribute", sun),
  s("Indicator arrow_inward", { ...minimal, indicator_sensors: [{ sensor: "sensor.wind_dir", indicator: { image: "arrow_inward" } }] }),
  s("Indicator mdi icon outside the circle", { ...minimal, indicator_sensors: [{ sensor: "sensor.wind_dir", indicator: { image: "mdi:weather-sunset-down", size: 24, radius: 85, color: "#ff00ff" } }] }),
  s("Indicator /local image", { ...minimal, indicator_sensors: [{ sensor: "sensor.wind_dir", indicator: { image: "/local/images/person.png", size: 26, radius: 80 } }] }),
  s("Two indicators and two values", { ...wind, indicator_sensors: [{ sensor: "sensor.wind_dir", indicator: { color: "orange" } }, { sensor: "sensor.friend_dir", indicator: { image: "circle", color: "#3366ff" } }], value_sensors: [{ sensor: "sensor.wind_speed", decimals: 1 }, { sensor: "sun.sun", attribute: "elevation", units: "°" }] }),
  s("North, east, south and west", { ...minimal, compass: { north: { show: true, color: "red" }, east: { show: true }, south: { show: true }, west: { show: true } } }),
  s("North offset 15", { ...minimal, compass: { north: { show: true, offset: 15 }, east: { show: true }, south: { show: true }, west: { show: true }, ticks: { show: true } } }),
  s("Tick marks", { ...minimal, compass: { ticks: { show: true, step: 10, radius: 62, color: "accent" } } }),
  s("Sparse ticks, thick circle", { ...minimal, compass: { circle: { stroke_width: 6, color: "#2e7d32" }, ticks: { show: true, step: 45, radius: 50 } } }),
  s("Circle hidden", { ...minimal, compass: { circle: { show: false } } }),
  s("Circle background image", { ...minimal, compass: { circle: { background_image: "/local/compass.png", background_opacity: 0.5 } } }),
  s("Scale 60", { ...minimal, compass: { scale: 60 } }),
  s("Decimals and units", { ...wind, value_sensors: [{ sensor: "sensor.wind_speed", decimals: 2, units: "mph", state_value: { color: "orange" }, state_units: { color: "#00aaff" } }] }),
  s("Parts hidden", { ...wind, header: { title: { show: false, value: "Wind" } }, indicator_sensors: [{ sensor: "sensor.wind_dir", state_abbreviation: { show: false }, state_units: { show: false } }], value_sensors: [{ sensor: "sensor.wind_speed", state_value: { show: false } }] }),
  s("Dynamic style by UV index", { ...sun, header: { title: { value: "Sun" }, icon: { value: "mdi:white-balance-sunny", color: "green", dynamic_style: uvBands } }, compass: { circle: { color: "green", dynamic_style: uvBands }, north: { show: true, color: "green", dynamic_style: uvBands } } }),
  s("Dynamic style: hidden below the horizon", { ...sun, indicator_sensors: [{ sensor: "sun.sun", attribute: "azimuth", indicator: { image: "circle", show: false, dynamic_style: { sensor: "sun.sun", attribute: "elevation", bands: [{ from_value: 0, show: true }] } } }] }, { ...entities(), "sun.sun": { state: "below_horizon", attributes: { azimuth: 330, elevation: -12, friendly_name: "Sun" } } }),
  s("Dynamic style: unknown value", { ...sun, compass: { circle: { dynamic_style: uvBands } } }, { ...entities(), "sensor.uvi": "unknown" }),
  s("German abbreviations", { ...minimal, language: "de" }, entities({ dir: "112.5" })),
  s("Direction as an abbreviation", { ...minimal, indicator_sensors: [{ sensor: "sensor.wind_name" }] }),
  s("Header icon and title", { ...wind, header: { title: { value: "Wind", color: "accent" }, icon: { value: "mdi:weather-windy", color: "#00aaff" } } }),
  s("Unknown direction: north", { ...minimal }, { ...entities(), "sensor.wind_dir": "unavailable" }),
  s("Unknown direction: last", { ...minimal, unknown_direction: "last" }, { ...entities(), "sensor.wind_dir": "unavailable" }),
  s("Unknown direction: hide", { ...wind, unknown_direction: "hide" }, { ...entities(), "sensor.wind_dir": "unavailable" }),
  s("Tap actions", { ...wind, tap_action: { action: "navigate", navigation_path: "/lovelace/weather" }, value_sensors: [{ sensor: "sensor.wind_speed", tap_action: { action: "more-info" } }] }),
  s("Tap action fails", { ...wind, tap_action: { action: "perform-action", perform_action: "light.turn_on", target: { entity_id: "light.kitchen" } } }, { ...entities(), ...mock.entities(mock.light("light.kitchen")) }, {
    serviceError: "EFAILED", play: async (r: { press(n: unknown): Promise<void>; find(t: string): unknown }) => { await r.press(r.find("Pressable")); } }),
  s("Value sensor unavailable", wind, { ...entities(), "sensor.wind_speed": "unavailable" }),
  s("Non-numeric value", wind, { ...entities(), "sensor.wind_speed": "gusty" }),
  s("Entity not found", minimal, {}),
  s("Narrow card", wind, entities(), { layout: { width: 200 } }),
  s("Missing indicator_sensors", {}),
  s("Invalid indicator_sensors", { indicator_sensors: [{ foo: 1 }] }),
]);
