// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories, mock } from "@homatic/testing";
import { ents, minimal } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const NIGHT = Date.UTC(2026, 5, 15, 23, 0);
const DUSK = Date.UTC(2026, 5, 15, 18, 50);
const s = (name: string, config: Record<string, unknown>, e: Record<string, unknown> = ents(), extra: Record<string, unknown> = {}) =>
  ({ name, config: { ...minimal, ...config }, entities: e as never, locale: en, forecasts: mock.forecast as never, ...extra });
const night = (condition: string) => ents({ sun: "below_horizon", condition });

export default defineStories([
  s("Default", {}),
  s("Sunny, hills, with clock", { scenery: "hills", show_clock: true }, ents({ condition: "sunny", temp: 27 })),
  s("Clear night with moon and stars", { show_clock: true, clock_style: "analog" }, night("clear-night"), { now: NIGHT }),
  s("Rain", {}, ents({ condition: "rainy", temp: 12 })),
  s("Thunderstorm, no scenery", { scenery: "none" }, ents({ condition: "lightning-rainy", temp: 16 })),
  s("Snow at night", {}, night("snowy"), { now: NIGHT }),
  s("Fog, veil, frosted chips", { veil: true, metrics_blur: true }, ents({ condition: "fog", temp: 6 })),
  s("Dusk", { show_clock: true, clock_style: "stack" }, ents({ condition: "partlycloudy" }), { now: DUSK }),
  s("Flip clock, large, swapped", { show_clock: true, clock_style: "flip", clock_size: "large", swap_clock: true }),
  s("Metrics: all twelve", { metrics: ["feels_like", "wind", "wind_gust", "humidity", "precipitation", "uv_index", "pressure", "visibility", "dew_point", "cloud_coverage", "sunrise", "sunset"] }),
  s("Sensors override, decimals", { sensors: { temperature: "sensor.outdoor_temperature", humidity: "sensor.outdoor_humidity" }, decimals: 1, name: "Garden" }),
  s("Tall sky, 36 hours, 5 days", { sky_height: 300, hours_to_show: 36, forecast_days: 5 }),
  s("No hourly, no metrics", { show_hourly: false, show_metrics: false }),
  s("Daily hidden", { show_daily: false }),
  s("12-hour clock, other city", { show_clock: true, time_format: "12h", time_zone: "America/New_York", latitude: 40.71, longitude: -74.01, name: "New York" }),
  s("Day preview (tap a day)", { show_hourly: false }, ents(), { play: async (r: { press(n: unknown): Promise<void>; findAll(t: string): { props: Record<string, unknown> }[] }) => { await r.press(r.findAll("Pressable").filter((p) => p.props.fillWidth)[2]); } }),
  s("Kiosk", { layout: "kiosk", extra_entities: ["sensor.living_room_temperature", { entity: "sensor.outdoor_humidity", name: "Outside", icon: "mdi:water" }], bulletin: "sensor.weather_report", bulletin_attribute: "text" }, ents(), { layout: { width: 358, viewportHeight: 844 } }),
  s("Kiosk, weather on top", { layout: "kiosk", weather_position: "top" }, night("cloudy"), { now: NIGHT }),
  s("Hungarian", {}, ents(), { locale: { language: "hu", uses24h: true } }),
  s("Narrow card", {}, ents(), { layout: { width: 220 } }),
  s("No forecast", {}, ents(), { forecasts: {} as never }),
  s("Weather unavailable", {}, { ...ents(), "weather.home": "unavailable" }),
  s("Not a weather entity", { entity: "sensor.outdoor_temperature" }),
  s("Missing entity", { entity: undefined }),
]);
