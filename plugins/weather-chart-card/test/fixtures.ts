import { mock } from "@homatic/testing";
import type { ForecastItem } from "@homatic/sdk";

export const ents = (o: { condition?: string } = {}) => ({
  ...mock.entities(
    mock.weather("weather.home", { condition: o.condition ?? "partlycloudy", temperature: 18.4, attributes: { apparent_temperature: 16.8, dew_point: 9.5, wind_gust_speed: 28, visibility: 24, description: "Mild with sunny spells" } }),
    mock.sensor("sensor.out_temp", 19.26, { unit: "°C" }), mock.sensor("sensor.out_press", 1004.7, { unit: "hPa" }), mock.sensor("sensor.out_hum", 71, { unit: "%" }), mock.sensor("sensor.uv", 5.4),
    mock.sensor("sensor.wind_dir", 90, { unit: "°" }), mock.sensor("sensor.wind", 5, { unit: "m/s" }), mock.sensor("sensor.feels", 15.5, { unit: "°C" }), mock.sensor("sensor.dew", 8.1, { unit: "°C" }),
    mock.sensor("sensor.gust", 9, { unit: "m/s" }), mock.sensor("sensor.vis", 12, { unit: "km" }), mock.sensor("sensor.desc", "Light showers"),
  ),
  "sun.sun": { state: "above_horizon", attributes: { next_rising: "2026-06-16T03:20:00+00:00", next_setting: "2026-06-15T19:10:00+00:00", friendly_name: "Sun" } },
});
export const forecasts = (id: string, q: { type: "daily" | "hourly" | "twice_daily"; now: number }, e: never): ForecastItem[] | undefined =>
  (mock.forecast(id, q, e) ?? []).map((it, i) => ({ ...it, wind_speed: 8 + ((i * 5) % 20), wind_bearing: (i * 61) % 360, precipitation: i % 3 === 1 ? 0.4 + (i % 4) * 1.7 : 0, precipitation_probability: i % 3 === 1 ? 50 + (i % 4) * 10 : 0 }) as ForecastItem);
export const minimal = { type: "custom:weather-chart-card", entity: "weather.home" };
