import { mock } from "@homatic/testing";

export const ents = (o: { unavailableKitchen?: boolean } = {}) => ({
  ...mock.entities(
    mock.sensor("sensor.house", 21.4, { unit: "°C", device_class: "temperature", name: "House" }),
    mock.sensor("sensor.kitchen", o.unavailableKitchen ? "unavailable" : 23.1, { unit: "°C", device_class: "temperature", name: "Kitchen" }),
    mock.sensor("sensor.bedroom", 18.6, { unit: "°C", device_class: "temperature", name: "Bedroom" }),
    mock.sensor("sensor.living", 22.0, { unit: "°C", device_class: "temperature", name: "Living" }),
    mock.sensor("sensor.humidity", 54, { unit: "%", device_class: "humidity", name: "Humidity" }),
    mock.sensor("sensor.co2", 1150, { unit: "ppm", device_class: "carbon_dioxide", name: "CO2" }),
    mock.sensor("sensor.house_f", 70.5, { unit: "°F", device_class: "temperature", name: "House F" }),
    mock.sensor("sensor.rate", 0.4, { unit: "°C/h", name: "Rate" }),
  ),
  "sensor.range": { state: "21.4", attributes: { minimum: 17.2, maximum: 24.8, minimum_timestamp: "2026-06-15T04:30:00+00:00", maximum_timestamp: "2026-06-15T15:10:00+00:00", unit_of_measurement: "°C", device_class: "temperature" } },
});
export const rooms = [
  { name: "Kitchen", short: "KI", entity: "sensor.kitchen" },
  { name: "Bedroom", short: "BE", entity: "sensor.bedroom" },
  { name: "Living Room", short: "LR", entity: "sensor.living" },
];
export const minimal = { type: "custom:room-climate-card", entity: "sensor.house" };
