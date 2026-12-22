import { mock } from "@homatic/testing";

export const entities = {
  ...mock.entities(
    mock.sensor("sensor.bedroom_temperature", 21.5, { unit: "°C", device_class: "temperature" }),
    mock.sensor("sensor.bedroom_max_temp", 24.25, { unit: "°C", device_class: "temperature" }),
    mock.sensor("sensor.bedroom_min_temp", 18, { unit: "°C", device_class: "temperature" }),
    mock.sensor("sensor.power", 1500, { unit: "W" }),
    mock.switch("switch.livingroom_tv", true),
    mock.switch("switch.livingroom_light", false),
    mock.light("light.living_room", { brightness: 128 }),
  ),
  "vacuum.xiaomi": { state: "cleaning", attributes: { friendly_name: "Vacuum", battery_level: 80, status: "Cleaning" } },
  "timer.pasta": { state: "active", attributes: { friendly_name: "Pasta", finishes_at: new Date(mock.NOW + 125_000).toISOString(), duration: "0:05:00" } },
  "timer.egg": { state: "paused", attributes: { friendly_name: "Egg", remaining: "0:01:30" } },
  "binary_sensor.back_door": { state: "off", attributes: { friendly_name: "Back door" } },
};
