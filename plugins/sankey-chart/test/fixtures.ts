import { mock } from "@homatic/testing";

const kwh = (id: string, v: number, name: string) => ({ [id]: { state: String(v), attributes: { friendly_name: name, unit_of_measurement: "kWh", device_class: "energy", state_class: "total_increasing" } } });
export const ents = () => ({
  ...mock.entities(
    mock.sensor("sensor.grid_power", 1800, { unit: "W", device_class: "power", name: "Grid" }),
    mock.sensor("sensor.solar_power", 2600, { unit: "W", device_class: "power", name: "Solar" }),
    mock.sensor("sensor.battery_power", -400, { unit: "W", device_class: "power", name: "Battery" }),
    mock.sensor("sensor.house_power", 4200, { unit: "W", device_class: "power", name: "House" }),
    mock.sensor("sensor.kitchen_power", 900, { unit: "W", device_class: "power", name: "Kitchen" }),
    mock.sensor("sensor.living_power", 1100, { unit: "W", device_class: "power", name: "Living room" }),
    mock.sensor("sensor.heat_pump_power", 1500, { unit: "W", device_class: "power", name: "Heat pump" }),
    mock.sensor("sensor.garage_power", 60, { unit: "W", device_class: "power", name: "Garage" }),
    mock.sensor("sensor.temperature", 24, { unit: "°C", device_class: "temperature", name: "Temperature" }),
    mock.sensor("sensor.broken", "unavailable"),
    mock.sensor("sensor.co2_signal_co2_intensity", 300, { unit: "g/kWh" }),
    mock.sensor("sensor.split_share", 600, { unit: "W" }),
  ),
  ...kwh("sensor.grid_energy", 12.5, "Grid energy"), ...kwh("sensor.mock_solar", 20, "Solar energy"), ...kwh("sensor.house_energy", 30, "House energy"), ...kwh("sensor.kitchen_energy", 8, "Kitchen energy"),
  "sensor.gas": { state: "5", attributes: { friendly_name: "Gas", unit_of_measurement: "m³" } },
  "light.kitchen": { state: "on", attributes: { friendly_name: "Kitchen light" } },
});
