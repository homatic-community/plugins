import { mock } from "@homatic/testing";

export const ents = (o: { condition?: string; temp?: number; sun?: "above_horizon" | "below_horizon" } = {}) => ({
  ...mock.entities(
    mock.weather("weather.home", { condition: o.condition ?? "partlycloudy", temperature: o.temp ?? 18, humidity: 62, wind_speed: 11 }),
    mock.sensor("sensor.outdoor_temperature", 64.4, { unit: "°F", device_class: "temperature" }),
    mock.sensor("sensor.outdoor_humidity", 48, { unit: "%", device_class: "humidity" }),
    mock.sensor("sensor.living_room_temperature", 21.4, { unit: "°C", device_class: "temperature" }),
    mock.sensor("sensor.weather_report", "ok", { attributes: { text: "Sunny spells this afternoon, showers later in the evening." } } as never),
  ),
  "sun.sun": o.sun === "below_horizon"
    ? { state: "below_horizon", attributes: { next_rising: "2026-06-16T03:20:00+00:00", next_setting: "2026-06-16T19:10:00+00:00", elevation: -20, friendly_name: "Sun" } }
    : { state: "above_horizon", attributes: { next_rising: "2026-06-16T03:20:00+00:00", next_setting: "2026-06-15T19:10:00+00:00", elevation: 52, friendly_name: "Sun" } },
});
export const minimal = { type: "custom:cielo-weather-card", entity: "weather.home", time_zone: "UTC" };
