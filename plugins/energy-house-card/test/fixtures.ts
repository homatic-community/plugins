export const card = { type: "custom:energy-house-card" };
const w = (v: number, unit = "W") => ({ state: String(v), attributes: { unit_of_measurement: unit } });
export const house = (o: { solar?: number; grid?: number; bat?: number; car?: number; weather?: string; sun?: string } = {}) => ({
  "sensor.solar_power": w(o.solar ?? 4200),
  "sensor.home_power": w(9100),
  "sensor.grid_power": w(o.grid ?? 3500),
  "sensor.battery_power": w(o.bat ?? -1600),
  "sensor.battery_soc": w(72, "%"),
  "sensor.car_charger_power": w(o.car ?? 7000),
  "sensor.car_battery_level": w(55, "%"),
  "binary_sensor.car_plugged": { state: "on", attributes: {} },
  "sensor.solar_energy_today": w(18.4, "kWh"),
  "sensor.home_energy_today": w(22.1, "kWh"),
  "sensor.grid_import_today": w(6.2, "kWh"),
  "sensor.grid_export_today": w(2.5, "kWh"),
  "weather.home": { state: o.weather ?? "sunny", attributes: {} },
  "sun.sun": { state: o.sun ?? "above_horizon", attributes: {} },
  "sensor.living_room_temperature": { state: "21.46", attributes: { unit_of_measurement: "°C", friendly_name: "Living room" } },
});
export const entities = {
  solar_power: "sensor.solar_power", home_power: "sensor.home_power", grid_power: "sensor.grid_power", battery_power: "sensor.battery_power",
  battery_soc: "sensor.battery_soc", car_power: "sensor.car_charger_power", car_soc: "sensor.car_battery_level", car_plugged: "binary_sensor.car_plugged",
  solar_energy_today: "sensor.solar_energy_today", home_energy_today: "sensor.home_energy_today", grid_import_today: "sensor.grid_import_today", grid_export_today: "sensor.grid_export_today",
  weather: "weather.home",
};
