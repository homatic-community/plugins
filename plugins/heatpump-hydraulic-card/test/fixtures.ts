import { mock } from "@homatic/testing";

export const ents = (o: { mode?: string; valve?: boolean; power?: number } = {}) => mock.entities(
  mock.sensor("sensor.hp_mode", o.mode ?? "Heating", { name: "Mode" }),
  mock.sensor("sensor.hp_power", o.power ?? 1200, { unit: "W", device_class: "power" }),
  mock.sensor("sensor.hp_heat", 4.8, { unit: "kW", device_class: "power" }),
  mock.sensor("sensor.hp_flow", 35.2, { unit: "°C", device_class: "temperature" }),
  mock.sensor("sensor.hp_return", 29.8, { unit: "°C", device_class: "temperature" }),
  mock.sensor("sensor.outdoor", 6.1, { unit: "°C", device_class: "temperature" }),
  mock.sensor("sensor.dhw_top", 52, { unit: "°C", device_class: "temperature" }),
  mock.sensor("sensor.dhw_mid", 47, { unit: "°C", device_class: "temperature" }),
  mock.sensor("sensor.dhw_bottom", 31, { unit: "°C", device_class: "temperature" }),
  mock.sensor("sensor.pv", 0.8, { unit: "kW", device_class: "power" }),
  mock.sensor("sensor.grid", 400, { unit: "W", device_class: "power" }),
  mock.sensor("sensor.battery", 0, { unit: "W", device_class: "power" }),
  mock.sensor("sensor.hc2_flow", 31.4, { unit: "°C" }),
  mock.sensor("sensor.room", 21.3, { unit: "°C", device_class: "temperature" }),
  mock.sensor("sensor.room2", 70.0, { unit: "°F", device_class: "temperature" }),
  mock.sensor("sensor.room_target", 22, { unit: "°C" }),
  mock.binarySensor("binary_sensor.valve", !!o.valve),
  mock.binarySensor("binary_sensor.hc_pump", true),
  mock.binarySensor("binary_sensor.defrost", false),
);
export const entities = {
  mode: "sensor.hp_mode", power: ["sensor.hp_power"], heat: "sensor.hp_heat", flow: "sensor.hp_flow", return: "sensor.hp_return", outdoor: "sensor.outdoor",
  dhw_top: "sensor.dhw_top", dhw_middle: "sensor.dhw_mid", dhw_bottom: "sensor.dhw_bottom", valve: "binary_sensor.valve", pv: "sensor.pv", grid: "sensor.grid",
  hc_pump: "binary_sensor.hc_pump", room: "sensor.room", room_target: "sensor.room_target",
};
export const minimal = { type: "custom:heatpump-hydraulic-card", title: "Heat pump", entities, mode_map: { Heating: "heating", "Hot water": "dhw", Defrost: "defrost", Standby: "idle" } };
