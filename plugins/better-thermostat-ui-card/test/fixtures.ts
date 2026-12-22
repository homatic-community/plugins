import { mock } from "@homatic/testing";

export const normal = { type: "custom:better-thermostat-normal-climate-card", entity: "climate.bt_living" };
export const mini = { type: "custom:better-thermostat-mini-climate-card", entity: "climate.bt_living" };

/** A Better Thermostat entity: climate attributes plus call_for_heat, window_open and friends. */
export const climate = (o: Parameters<typeof mock.climate>[1] = {}) => mock.climate("climate.bt_living", {
  name: "Living room", hvac_mode: "heat", hvac_modes: ["off", "heat", "cool"], current_temperature: 20.5, temperature: 22, hvac_action: "heating",
  preset_modes: ["none", "eco", "away", "boost"], preset_mode: "none", current_humidity: 48.4, ...o,
  attributes: { call_for_heat: true, window_open: false, min_temp: 5, max_temp: 30, target_temp_step: 0.5, supported_features: 401, ...(o.attributes ?? {}) },
});

export const entities = (o: Parameters<typeof mock.climate>[1] = {}) => mock.entities(
  climate(o),
  mock.binarySensor("binary_sensor.window", true, { device_class: "window" }),
  mock.sensor("sensor.humidity", 55, { unit: "%", device_class: "humidity" }),
  mock.climate("climate.plain", { name: "Plain AC", hvac_mode: "cool", hvac_modes: ["off", "cool"], temperature: 24 }),
);

export const range = () => entities({ hvac_mode: "heat_cool", hvac_modes: ["off", "heat_cool"], attributes: { temperature: null, target_temp_low: 19, target_temp_high: 24, supported_features: 402 }, hvac_action: "idle" });
