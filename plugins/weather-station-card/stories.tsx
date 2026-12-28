// Storybook scenarios (`npm run storybook`): one per documented option group and error state.
import { defineStories, mock } from "@homatic/testing";
import { ents, history, minimal, sensorsAll } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const s = (name: string, config: Record<string, unknown> = {}, e: Record<string, unknown> = ents(), extra: Record<string, unknown> = {}) =>
  ({ name, config: { ...minimal, ...config }, entities: e as never, locale: en, history: history() as never, forecasts: mock.forecast as never, ...extra });
const live = { sensors: sensorsAll, show_main: true, show_current_condition: true, show_time: true, show_date: true, show_attributes: true };

export default defineStories([
  s("Combination, daily"),
  s("Today view", { forecast: { type: "today" } }),
  s("Hourly view", { forecast: { type: "hourly", chart_height: 180 } }),
  s("Station only", { show_forecast: false, days: 10 }),
  s("Forecast only", { show_station: false, forecast_days: 5 }),
  s("Live panel and attributes", live),
  s("Opt-in attributes", { ...live, show_humidity: true, show_dew_point: true, show_wind_gust_speed: true, show_illuminance: true, show_sun: true }),
  s("Raining", live, ents({ rate: 4 })),
  s("Windy", live, ents({ wind: 45, lux: 90000 })),
  s("Fog", live, ents({ hum: 98, dew: 17, wind: 1 })),
  s("Custom colours, one decimal", { forecast: { temperature1_color: "#e53935", temperature2_color: "#3949ab", precipitation_color: "#26c6da", round_temp: false } }),
  s("Actions", { tap_action: { action: "navigate", navigation_path: "/garden" }, hold_action: { action: "more-info", entity: "sensor.temp" } }),
  s("Without history", { show_forecast: false }, ents(), { history: {} as never }),
  s("Weather entity unavailable", { sensors: undefined }, ents({ unavailableWeather: true })),
  s("Nothing configured", { weather_entity: undefined, sensors: undefined }),
]);
