import { mock } from "@homatic/testing";
import type { ForecastItem } from "@homatic/sdk";

export const ents = (o: { condition?: string; forecasts?: ("daily" | "hourly" | "twice_daily")[] } = {}) => ({
  ...mock.entities(mock.weather("weather.home", { condition: o.condition ?? "partlycloudy", temperature: 18.4, forecasts: o.forecasts }), mock.light("light.k")),
  "zone.home": { state: "zoning", attributes: { latitude: 47.5, longitude: 19.04, friendly_name: "Home" } },
});
/** The mock forecast with wind, probability and conditions that change often enough to draw spans. */
const CYCLE = ["sunny", "sunny", "partlycloudy", "cloudy", "rainy", "rainy", "lightning-rainy", "cloudy", "partlycloudy", "sunny", "snowy", "windy"];
export const forecasts = (id: string, q: { type: "daily" | "hourly" | "twice_daily"; now: number }, e: never): ForecastItem[] | undefined =>
  (mock.forecast(id, q, e) ?? []).map((it, i) => ({ ...it, condition: CYCLE[i % CYCLE.length], wind_speed: 8 + ((i * 5) % 24), wind_bearing: (i * 37) % 360, precipitation: CYCLE[i % CYCLE.length]!.includes("rain") ? 0.4 + (i % 3) * 0.3 : 0, precipitation_probability: CYCLE[i % CYCLE.length]!.includes("rain") ? 40 + (i % 4) * 10 : 5 }) as ForecastItem);
export const minimal = { type: "custom:hourly-weather", entity: "weather.home" };
