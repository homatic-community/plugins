import { mock } from "@homatic/testing";

export const ents = (o: { condition?: string; sun?: string; unavailable?: boolean } = {}) => ({
  ...mock.entities(
    o.unavailable ? mock.weather("weather.home", { unavailable: true }) : mock.weather("weather.home", { condition: o.condition ?? "partlycloudy", temperature: 18.4, humidity: 62, wind_speed: 11, wind_bearing: 225 }),
  ),
  "sun.sun": { state: o.sun ?? "above_horizon", attributes: { next_rising: "2026-06-16T03:20:00+00:00", next_setting: "2026-06-15T19:10:00+00:00", friendly_name: "Sun" } },
});
export const minimal = { type: "custom:weather-card", entity: "weather.home" };
