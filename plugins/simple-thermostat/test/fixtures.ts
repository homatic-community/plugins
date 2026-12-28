import { mock } from "@homatic/testing";

export const ents = (o: { dual?: boolean; state?: "unavailable" } = {}) => mock.entities(
  o.state === "unavailable"
    ? mock.climate("climate.hvac", { unavailable: true })
    : mock.climate("climate.hvac", {
      hvac_modes: ["off", "heat", "cool", "auto"], hvac_mode: "heat", current_temperature: 20.4, temperature: 22, preset_modes: ["none", "eco", "away"], preset_mode: "eco", fan_modes: ["low", "high"],
      attributes: o.dual ? { target_temp_low: 19, target_temp_high: 24, temperature: null } : {},
    }),
  mock.sensor("sensor.hvac_energy", 12.345, { unit: "kWh" }),
  mock.sensor("sensor.last_run", "2026-06-15T11:30:00+00:00"),
  mock.binarySensor("binary_sensor.fault", true, { device_class: "problem" }),
  mock.binarySensor("binary_sensor.fault_ok", false, { device_class: "problem" }),
  mock.switch("switch.pump", true),
);
export const minimal = { type: "custom:simple-thermostat", entity: "climate.hvac" };
