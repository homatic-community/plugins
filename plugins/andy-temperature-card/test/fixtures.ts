import { mock } from "@homatic/testing";

export const ents = (o: { temp?: number; unavailable?: boolean } = {}) => mock.entities(
  o.unavailable ? mock.sensor("sensor.temp", "unavailable", { unit: "°C", name: "Living room" }) : mock.sensor("sensor.temp", o.temp ?? 22.4, { unit: "°C", device_class: "temperature", name: "Living room" }),
  mock.sensor("sensor.outdoor", 4.5, { unit: "°C", device_class: "temperature", name: "Outdoor" }),
  mock.sensor("sensor.humidity", 48, { unit: "%", device_class: "humidity", name: "Humidity" }),
  mock.sensor("sensor.battery", 87, { unit: "%", name: "Battery" }),
);
export const minimal = { type: "custom:andy-temperature-card", entity: "sensor.temp", name: "Living room" };
