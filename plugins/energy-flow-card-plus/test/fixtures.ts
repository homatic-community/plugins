import { mock } from "@homatic/testing";

const energy = (id: string, kwh: number, name: string) => ({ [id]: { state: String(kwh), attributes: { friendly_name: name, unit_of_measurement: "kWh", device_class: "energy", state_class: "total_increasing" } } });
export const ents = () => ({
  ...energy("sensor.mock_grid_import", 1234, "Grid import"), ...energy("sensor.mock_grid_export", 560, "Grid export"), ...energy("sensor.mock_solar", 2210, "Solar"),
  ...energy("sensor.battery_in", 310, "Battery in"), ...energy("sensor.battery_out", 280, "Battery out"), ...energy("sensor.home_energy", 4000, "Home"),
  ...energy("sensor.wallbox_energy", 150, "Wallbox"), ...energy("sensor.heat_pump_energy", 420, "Heat pump"), ...energy("sensor.dryer_energy", 12, "Dryer"), ...energy("sensor.pool_energy", 90, "Pool"),
  ...energy("sensor.wind_energy", 33, "Wind"), ...energy("sensor.low_carbon_energy", 200, "Low carbon"), ...energy("sensor.generator_energy", 8, "Generator"),
  "sensor.battery_soc": { state: "64", attributes: { friendly_name: "Battery", unit_of_measurement: "%", device_class: "battery" } },
  "sensor.fossil_percent": { state: "35", attributes: { friendly_name: "Fossil", unit_of_measurement: "%" } },
  "sensor.car_soc": { state: "55", attributes: { friendly_name: "Car", unit_of_measurement: "%" } },
  "binary_sensor.grid_down": { state: "off", attributes: { friendly_name: "Grid down" } },
  "binary_sensor.car_plugged": { state: "on", attributes: { friendly_name: "Plugged" } },
  "switch.battery_force": { state: "off", attributes: { friendly_name: "Force charge" } },
  ...mock.entities(mock.sensor("sensor.broken", "unavailable")),
});
