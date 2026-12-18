import { mock } from "@homatic/testing";

export const entities = mock.entities(
  mock.light("light.bed_light", { brightness: 120 }),
  mock.light("light.ceiling_lights"),
  mock.switch("switch.kitchen", { state: "on" } as never),
  mock.sensor("sensor.temp", 21.5, { unit: "°C", device_class: "temperature" }),
);
