import { mock } from "@homatic/testing";
import type { ForecastItem } from "@homatic/sdk";

export const WX_ATTRS = { wind_gust_speed: 28, visibility: 24, ozone: 61.2, uv_index: 4, dew_point: 9.5, apparent_temperature: 16.8, cloud_coverage: 40 };
export const ents = (o: { condition?: string; sun?: string } = {}) => {
  const w = mock.weather("weather.home", { condition: o.condition ?? "partlycloudy", temperature: 18.4, attributes: WX_ATTRS });
  return {
    ...mock.entities(w, mock.sensor("sensor.outdoor_temp", 19.26, { unit: "°C" }), mock.sensor("sensor.outdoor_humidity", 71, { unit: "%" }), mock.sensor("sensor.pollen", 12, { unit: "p/m³", device_class: "aqi" }), mock.light("light.k")),
    "sun.sun": { state: o.sun ?? "above_horizon", attributes: { next_rising: "2026-06-16T03:20:00+00:00", next_setting: "2026-06-15T19:10:00+00:00", friendly_name: "Sun" } },
  };
};
/** The mock forecast plus the attributes this card can show. */
export const forecasts = (id: string, q: { type: "daily" | "hourly" | "twice_daily"; now: number }, e: never): ForecastItem[] | undefined =>
  (mock.forecast(id, q, e) ?? []).map((it, i) => ({ ...it, uv_index: Math.max(0, 6 - Math.abs(i - 3)), humidity: 50 + ((i * 7) % 30), wind_bearing: (i * 47) % 360, wind_speed: 10 + (i % 5) }) as ForecastItem);
export const minimal = { type: "custom:weather-forecast-card", entity: "weather.home" };
