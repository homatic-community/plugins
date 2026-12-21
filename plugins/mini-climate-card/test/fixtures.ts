import { mock } from "@homatic/testing";

export const config = { type: "custom:mini-climate", entity: "climate.ac" };

export const climate = (o: Parameters<typeof mock.climate>[1] = {}) => mock.climate("climate.ac", {
  name: "Air conditioner", hvac_modes: ["off", "heat", "cool", "dry", "fan_only"], hvac_mode: "cool", current_temperature: 24.5, temperature: 23,
  fan_modes: ["auto", "low", "medium", "high"], hvac_action: "cooling", ...o,
  attributes: { fan_mode: "low", swing_mode: "off", swing_modes: ["off", "horizontal"], preset_mode: "eco", min_temp: 16, max_temp: 31, target_temp_step: 0.5, ...(o.attributes ?? {}) },
});

export const entities = (o: Parameters<typeof mock.climate>[1] = {}) => mock.entities(
  climate(o),
  mock.sensor("sensor.room_temp", 21.256, { unit: "°C", device_class: "temperature", name: "Room temperature" }),
  mock.sensor("sensor.humidity", 48.02, { unit: "%", device_class: "humidity", name: "Humidity" }),
  mock.sensor("sensor.power", 120, { unit: "W", name: "Power" }),
  mock.switch("switch.ac_power", true, { name: "AC power" }),
  mock.switch("switch.turbo", false, { name: "Turbo" }),
  { entity_id: "input_number.target", state: "20", attributes: { friendly_name: "Target", min: 10, max: 30, step: 1 }, last_changed: "2026-01-01T00:00:00Z", last_updated: "2026-01-01T00:00:00Z" },
);
