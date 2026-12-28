import { mock } from "@homatic/testing";

export const ents = (o: { solar?: number; grid?: number; battery?: number; soc?: number; unavailable?: boolean } = {}) => mock.entities(
  mock.sensor("sensor.solar", o.unavailable ? "unavailable" : o.solar ?? 3000, { unit: "W", device_class: "power", attributes: { icon: "mdi:solar-power" } } as never),
  mock.sensor("sensor.grid", o.grid ?? 1000, { unit: "W", device_class: "power" }),
  mock.sensor("sensor.grid_consumption", Math.max(0, -(o.grid ?? 1000)), { unit: "W" }),
  mock.sensor("sensor.grid_production", Math.max(0, o.grid ?? 1000), { unit: "W" }),
  mock.sensor("sensor.battery", o.battery ?? 0, { unit: "W" }),
  mock.sensor("sensor.soc", o.soc ?? 64, { unit: "%" }),
  mock.sensor("sensor.solar_energy", 12.5, { unit: "kWh", device_class: "energy" }),
  mock.sensor("sensor.energy_consumed", 4.2, { unit: "kWh", device_class: "energy" }),
  mock.sensor("sensor.energy_produced", 6.1, { unit: "kWh", device_class: "energy" }),
  mock.sensor("sensor.energy_grid_net", -1.9, { unit: "kWh", device_class: "energy" }),
  mock.sensor("sensor.energy_home", 10.6, { unit: "kWh", device_class: "energy" }),
);
export const minimal = { type: "custom:power-wheel-card", title: "Power wheel", solar_power_entity: "sensor.solar", grid_power_entity: "sensor.grid" };
export const energy = { solar_energy_entity: "sensor.solar_energy", grid_energy_consumption_entity: "sensor.energy_consumed", grid_energy_production_entity: "sensor.energy_produced" };
