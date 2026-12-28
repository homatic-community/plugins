import { mock } from "@homatic/testing";

export const ents = () => mock.entities(
  mock.sensor("sensor.battery", 42, { unit: "%", device_class: "battery", name: "Phone battery" }),
  mock.sensor("sensor.power", 1830.456, { unit: "W", name: "Power" }),
  mock.sensor("sensor.limit", 2500, { unit: "W" }),
  mock.sensor("sensor.mode", "eco", { name: "Mode" }),
  mock.sensor("sensor.gone", "unavailable", { name: "Gone" }),
);
export const minimal = { type: "custom:bar-card", entity: "sensor.battery" };
