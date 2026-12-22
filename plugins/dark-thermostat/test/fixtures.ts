import { mock } from "@homatic/testing";

export const config = { type: "custom:thermostat-dark-card", entity: "climate.living_room", pending: 0 };

export const entities = (o: Parameters<typeof mock.climate>[1] = {}) => mock.entities(
  mock.climate("climate.living_room", { name: "Living room", hvac_mode: "heat", current_temperature: 19.5, temperature: 21, hvac_modes: ["off", "heat", "cool", "heat_cool"], preset_modes: ["eco", "home", "vacation"], preset_mode: "eco", hvac_action: "heating", ...o }),
  mock.sensor("sensor.ext_temp", 18.4, { unit: "°C", device_class: "temperature" }),
  mock.sensor("sensor.status", "Away in 2 h", { name: "Status" }),
);

export const dual = () => entities({ hvac_mode: "heat_cool", attributes: { temperature: null, target_temp_low: 19, target_temp_high: 24 }, hvac_action: "idle" });
