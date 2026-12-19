import { mock } from "@homatic/testing";
import { at } from "./time.ts";

export const card = { type: "custom:battery-state-card" };
export const entities = () => ({
  ...mock.entities(
    mock.battery("sensor.phone_battery", 85, { name: "Phone Battery" }),
    mock.battery("sensor.door_lock_battery", 12, { name: "Door lock Battery level" }),
    mock.battery("sensor.remote_battery", 47, { name: "Remote Battery" }),
    mock.battery("sensor.unavailable_battery", 0, { name: "Dead sensor Battery", unavailable: true }),
    mock.binarySensor("binary_sensor.window_battery", true, { device_class: "battery", name: "Window Battery" }),
    mock.sensor("sensor.vacuum_state", "charging", { name: "Vacuum" }),
    mock.sensor("sensor.temp", 21, { unit: "°C", device_class: "temperature", name: "Temperature" }),
    mock.switch("switch.other", true),
  ),
  "sensor.tablet": { state: "unknown", attributes: { battery_level: 33, friendly_name: "Tablet" }, last_changed: at(-7200), last_updated: at(-7200) },
});
