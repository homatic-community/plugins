// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories } from "@homatic/testing";
import { ents, forecasts, minimal } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const s = (name: string, config: Record<string, unknown>, e: Record<string, unknown> = ents(), extra: Record<string, unknown> = {}) =>
  ({ name, config: { ...minimal, ...config }, entities: e as never, locale: en, forecasts: forecasts as never, ...extra });
const sensors = { temp: "sensor.out_temp", press: "sensor.out_press", humid: "sensor.out_hum", uv: "sensor.uv", winddir: "sensor.wind_dir", windspeed: "sensor.wind", feels_like: "sensor.feels", dew_point: "sensor.dew", wind_gust_speed: "sensor.gust", visibility: "sensor.vis", description: "sensor.desc" };

export default defineStories([
  s("Default", {}),
  s("Hungarian", { show_time: true, show_day: true }, ents(), { locale: { language: "hu", uses24h: true } }),
  s("Locale option", { locale: "hu", title: "Odakint" }),
  s("Title", { title: "Outside" }),
  s("Time, day and date", { show_time: true, show_day: true, show_date: true, use_12hour_format: true, time_size: 24, day_date_size: 13 }),
  s("Time with seconds", { show_time: true, show_time_seconds: true }),
  s("Main section only values", { show_temperature: false, show_attributes: false }),
  s("Chart only", { show_main: false, show_attributes: false, forecast: { condition_icons: false, show_wind_forecast: false } }),
  s("All attributes, own sensors", { ...sensors, show_feels_like: true, show_dew_point: true, show_wind_gust_speed: true, show_visibility: true, show_description: true, show_last_changed: true }),
  s("All attributes from the weather entity", { show_feels_like: true, show_dew_point: true, show_wind_gust_speed: true, show_visibility: true, show_description: true }),
  s("Sun hidden, some attributes off", { show_sun: false, show_humidity: false, show_wind_direction: false }),
  s("Units: mmHg and Beaufort", { units: { pressure: "mmHg", speed: "Bft" } }),
  s("Units: inHg and mph", { units: { pressure: "inHg", speed: "mph" } }),
  s("Custom icons and sizes", { icons: "/local/weather-icons", icons_size: 32, current_temp_size: 36 }),
  s("Animated icon options (accepted)", { animated_icons: true, icon_style: "style2" }),
  s("Chart style 2", { forecast: { style: "style2" } }),
  s("Chart: 4 forecasts, rounded, bigger labels", { forecast: { number_of_forecasts: 4, round_temp: true, labels_font_size: 14, chart_height: 220 } }),
  s("Chart: colours", { forecast: { temperature1_color: "rgba(244, 67, 54, 1)", temperature2_color: "#009688", precipitation_color: "rgba(63, 81, 181, 0.9)", chart_text_color: "#3f51b5", chart_datetime_color: "var(--primary-color)" } }),
  s("Chart: thin precipitation bars with probability", { forecast: { precip_bar_size: 40, show_probability: true } }),
  s("Chart: precipitation probability", { forecast: { precipitation_type: "probability" } }),
  s("Hourly chart", { forecast: { type: "hourly", number_of_forecasts: 8 } }),
  s("Hourly chart with autoscroll", { autoscroll: true, forecast: { type: "hourly" } }),
  s("No forecast", {}, ents(), { forecasts: {} as never }),
  s("Weather unavailable", {}, { ...ents(), "weather.home": "unavailable" }),
  s("Narrow card", { show_time: true }, ents(), { layout: { width: 240 } }),
  s("Missing entity", { entity: undefined }),
]);
