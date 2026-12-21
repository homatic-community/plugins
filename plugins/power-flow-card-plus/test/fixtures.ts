import { mock } from "@homatic/testing";

export const ents = (o: { grid?: number; solar?: number; battery?: number; soc?: number } = {}) => ({
  ...mock.entities(
    mock.sensor("sensor.grid_power", o.grid ?? 850, { unit: "W", device_class: "power", name: "Grid power" }),
    mock.sensor("sensor.grid_consumption", Math.max(o.grid ?? 850, 0), { unit: "W", device_class: "power" }),
    mock.sensor("sensor.grid_production", Math.max(-(o.grid ?? 850), 0), { unit: "W", device_class: "power" }),
    mock.sensor("sensor.solar_power", o.solar ?? 2400, { unit: "W", device_class: "power", name: "Solar power" }),
    mock.sensor("sensor.battery_power", o.battery ?? 600, { unit: "W", device_class: "power", name: "Battery power" }),
    mock.sensor("sensor.battery_soc", o.soc ?? 64, { unit: "%", device_class: "battery", name: "Battery" }),
    mock.sensor("sensor.home_power", 2650, { unit: "W", device_class: "power" }),
    mock.sensor("sensor.wallbox_power", 1800, { unit: "W", device_class: "power", name: "Wallbox" }),
    mock.sensor("sensor.heat_pump_power", 0.9, { unit: "kW", device_class: "power", name: "Heat pump" }),
    mock.sensor("sensor.dryer_power", 0, { unit: "W", device_class: "power", name: "Dryer" }),
    mock.sensor("sensor.pool_power", 320, { unit: "W", device_class: "power", name: "Pool" }),
    mock.sensor("sensor.wind_power", 140, { unit: "W", device_class: "power", name: "Wind" }),
    mock.sensor("sensor.fossil_percent", 35, { unit: "%" }),
    mock.sensor("sensor.car_soc", 55, { unit: "%", device_class: "battery" }),
    mock.sensor("sensor.generator_power", 1200, { unit: "W", device_class: "power" }),
    mock.binarySensor("binary_sensor.grid_down", false, { name: "Grid down" }),
    mock.binarySensor("binary_sensor.car_plugged", true, { name: "Car plugged" }),
    mock.sensor("sensor.broken", "unavailable"),
  ),
  "switch.battery_force": { state: "off", attributes: { friendly_name: "Force charge" } },
});
