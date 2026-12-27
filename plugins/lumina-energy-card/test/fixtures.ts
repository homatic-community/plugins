export const card = { type: "custom:lumina-energy-card" };
const w = (v: number, unit = "W") => ({ state: String(v), attributes: { unit_of_measurement: unit } });
export const home = (o: { pv?: number; bat?: number; grid?: number } = {}) => ({
  "sensor.solar_production": w(o.pv ?? 3200),
  "sensor.daily_production": w(14.6, "kWh"),
  "sensor.battery_soc": w(64, "%"),
  "sensor.battery_power": w(o.bat ?? 900),
  "sensor.home_consumption": w(1650),
  "sensor.grid_power": w(o.grid ?? -650),
  "sensor.grid_import_today": w(3.2, "kWh"),
  "sensor.grid_export_today": w(6.8, "kWh"),
  "sensor.car_power": w(7.2, "kW"),
  "sensor.car_soc": w(48, "%"),
  "sensor.house_temperature": w(21.3, "°C"),
  "sensor.pv_string_1": w(1500),
  "sensor.pv_string_2": w(1100),
});
export const cfg = {
  sensor_pv1: "sensor.solar_production",
  sensor_daily: "sensor.daily_production",
  sensor_bat1_soc: "sensor.battery_soc",
  sensor_bat1_power: "sensor.battery_power",
  sensor_home_load: "sensor.home_consumption",
  sensor_grid_power: "sensor.grid_power",
  background_image: "/local/community/lumina-energy-card/lumina_background.png",
};
