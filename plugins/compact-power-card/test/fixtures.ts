import { mock } from "@homatic/testing";

export const ents = (o: { pv?: number; grid?: number; battery?: number; unavailable?: boolean } = {}) => mock.entities(
  mock.sensor("sensor.pv", o.unavailable ? "unavailable" : o.pv ?? 3200, { unit: "W", device_class: "power", name: "PV" }),
  mock.sensor("sensor.grid", o.grid ?? 400, { unit: "W", device_class: "power", name: "Grid" }),
  mock.sensor("sensor.battery", o.battery ?? -600, { unit: "W", device_class: "power", name: "Battery" }),
  mock.sensor("sensor.soc", 64, { unit: "%", device_class: "battery" }),
  mock.sensor("sensor.soc2", 40, { unit: "%", device_class: "battery" }),
  mock.sensor("sensor.home", 2400, { unit: "W", device_class: "power", name: "Home" }),
  mock.sensor("sensor.import", 700, { unit: "W", device_class: "power" }),
  mock.sensor("sensor.export", 0, { unit: "W", device_class: "power" }),
  mock.sensor("sensor.charge", 0, { unit: "W", device_class: "power" }),
  mock.sensor("sensor.discharge", 900, { unit: "W", device_class: "power" }),
  mock.sensor("sensor.pv_kw", 3.2, { unit: "kW", device_class: "power" }),
  mock.sensor("sensor.voltage", 241.6, { unit: "V" }),
  mock.sensor("sensor.energy_today", 14.26, { unit: "kWh", device_class: "energy" }),
  mock.sensor("sensor.ev", 7200, { unit: "W", device_class: "power", name: "EV charger" }),
  mock.sensor("sensor.pool", 30, { unit: "W", device_class: "power", name: "Pool pump" }),
  mock.climate("climate.garage", { current_temperature: 14.5, temperature: 16 }),
  mock.switch("switch.car", false),
);
export const minimal = { type: "custom:compact-power-card", entities: { pv: { entity: "sensor.pv" }, grid: { entity: "sensor.grid" }, battery: [{ entity: "sensor.battery" }] } };
