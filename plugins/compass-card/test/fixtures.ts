import { mock } from "@homatic/testing";

export const entities = (o: { dir?: string; speed?: string; dir2?: string; uv?: string } = {}) => ({
  ...mock.entities(
    mock.sensor("sensor.wind_dir", Number(o.dir ?? 225), { unit: "°" }),
    mock.sensor("sensor.wind_speed", Number(o.speed ?? 12.34), { unit: "km/h" }),
    mock.sensor("sensor.friend_dir", Number(o.dir2 ?? 90), { unit: "°" }),
    mock.sensor("sensor.uvi", Number(o.uv ?? 7)),
  ),
  "sensor.wind_name": { state: "NNE", attributes: { friendly_name: "Wind name" } },
  "sun.sun": { state: "above_horizon", attributes: { azimuth: 135.5, elevation: 32.25, friendly_name: "Sun" } },
});

export const minimal = { type: "custom:compass-card", indicator_sensors: [{ sensor: "sensor.wind_dir" }] };
export const wind = {
  type: "custom:compass-card",
  header: { title: { value: "Wind" } },
  indicator_sensors: [{ sensor: "sensor.wind_dir" }],
  value_sensors: [{ sensor: "sensor.wind_speed", decimals: 1 }],
};
export const sun = {
  type: "custom:compass-card",
  header: { title: { value: "Sun" }, icon: { value: "mdi:weather-sunny", color: "orange" } },
  indicator_sensors: [{ sensor: "sun.sun", attribute: "azimuth", indicator: { image: "circle" } }],
  value_sensors: [{ sensor: "sun.sun", attribute: "elevation", decimals: 1, units: "°" }],
};
export const uvBands = { sensor: "sensor.uvi", bands: [{ from_value: 3, color: "yellow" }, { from_value: 6, color: "orange" }, { from_value: 8, color: "red" }], unknown: { color: "grey" } };
