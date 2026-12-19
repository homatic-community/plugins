import { mock } from "@homatic/testing";

export const ents = (o: { condition?: string; temp?: number; sun?: string } = {}) => ({
  ...mock.entities(
    mock.weather("weather.home", { condition: o.condition ?? "partlycloudy", temperature: o.temp ?? 18, humidity: 62, wind_speed: 11 }),
    mock.weather("weather.tokyo", { condition: "rainy", temperature: 26 }),
    mock.sensor("sensor.balcony", 17.3, { unit: "°C", device_class: "temperature" }),
    mock.sensor("sensor.aqi", 38, { unit: "AQI" }),
    mock.binarySensor("binary_sensor.front_door", true, { device_class: "door" }),
    mock.sensor("sensor.next", "18:00 Dinner"),
  ),
  "sun.sun": { state: o.sun ?? "above_horizon", attributes: { next_rising: "2026-06-16T03:20:00+00:00", next_setting: "2026-06-15T19:10:00+00:00", friendly_name: "Sun" } },
});
export const minimal = { type: "custom:clock-weather-card", entity: "weather.home" };
