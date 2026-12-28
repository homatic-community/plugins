import { mock } from "@homatic/testing";
import type { HistoryPoint } from "@homatic/sdk";

export const ents = (o: { temp?: number; rate?: number; wind?: number; lux?: number; hum?: number; dew?: number; unavailableWeather?: boolean } = {}) => ({
  ...mock.entities(
    o.unavailableWeather ? mock.weather("weather.home", { unavailable: true }) : mock.weather("weather.home", { condition: "partlycloudy", temperature: 18 }),
    mock.sensor("sensor.temp", o.temp ?? 17.4, { unit: "°C", device_class: "temperature" }),
    mock.sensor("sensor.rain", 12.4, { unit: "mm", device_class: "precipitation", state_class: "total_increasing" }),
    mock.sensor("sensor.rate", o.rate ?? 0, { unit: "mm/h" }),
    mock.sensor("sensor.pressure", 1013.6, { unit: "hPa" }),
    mock.sensor("sensor.humidity", o.hum ?? 62, { unit: "%" }),
    mock.sensor("sensor.dew", o.dew ?? 9.8, { unit: "°C" }),
    mock.sensor("sensor.wind", o.wind ?? 12, { unit: "km/h" }),
    mock.sensor("sensor.gust", 25, { unit: "km/h" }),
    mock.sensor("sensor.dir", 225, { unit: "°" }),
    mock.sensor("sensor.lux", o.lux ?? 30000, { unit: "lx" }),
    mock.sensor("sensor.uv", 4.2, {}),
  ),
  "sun.sun": { state: "above_horizon", attributes: { next_rising: "2026-06-16T03:20:00+00:00", next_setting: "2026-06-15T19:10:00+00:00" } },
});

/** Two weeks of a temperature wave and a rain counter, ending at the mock's now. */
export const history = (): Record<string, HistoryPoint[]> => {
  const temp: HistoryPoint[] = [], rain: HistoryPoint[] = [];
  let total = 100;
  for (let i = 14 * 8; i >= 0; i--) {
    const t = mock.NOW - i * 3 * 3600_000;
    const v = 15 + 6 * Math.sin((t / 3600_000 / 24) * 2 * Math.PI - 2);
    temp.push({ t, s: v.toFixed(1), v });
    if (i % 5 === 0) total += 1.2;
    rain.push({ t, s: String(total), v: total });
  }
  return { "sensor.temp": temp, "sensor.rain": rain };
};
export const minimal = { type: "custom:weather-station-card", weather_entity: "weather.home", sensors: { temperature: "sensor.temp", precipitation: "sensor.rain" } };
export const sensorsAll = { temperature: "sensor.temp", precipitation: "sensor.rain", precipitation_rate: "sensor.rate", pressure: "sensor.pressure", humidity: "sensor.humidity", dew_point: "sensor.dew", wind_speed: "sensor.wind", gust_speed: "sensor.gust", wind_direction: "sensor.dir", illuminance: "sensor.lux", uv_index: "sensor.uv" };
