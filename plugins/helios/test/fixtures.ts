import { mock } from "@homatic/testing";

const kwh = (id: string, v: number, name: string) => ({ [id]: { state: String(v), attributes: { friendly_name: name, unit_of_measurement: "kWh", device_class: "energy", state_class: "total_increasing" } } });
export const ents = (o: { sun?: "above_horizon" | "below_horizon"; el?: number; az?: number; weather?: string; solar?: number } = {}) => ({
  ...mock.entities(
    mock.sensor("sensor.solar_power", o.solar ?? 3200, { unit: "W", device_class: "power", name: "Solar power" }),
    mock.sensor("sensor.grid_power", -800, { unit: "W", device_class: "power", name: "Grid power" }),
    mock.sensor("sensor.battery_power", 450, { unit: "W", device_class: "power", name: "Battery power" }),
    mock.sensor("sensor.battery_soc", 72, { unit: "%", device_class: "battery", name: "Battery" }),
    mock.sensor("sensor.irradiance", 640, { unit: "W/m²", name: "Irradiance" }),
    mock.sensor("sensor.outdoor_temp", 21.4, { unit: "°C", device_class: "temperature", name: "Outdoor" }),
    mock.sensor("sensor.outdoor_temp_f", 70.5, { unit: "°F", device_class: "temperature", name: "Outdoor F" }),
    mock.sensor("sensor.outdoor_humidity", 48, { unit: "%", device_class: "humidity", name: "Humidity" }),
    mock.sensor("sensor.cloud_cover", 70, { unit: "%", name: "Cloud cover" }),
    mock.sensor("sensor.rain", 3, { unit: "mm", name: "Rain" }),
    mock.sensor("sensor.snow", 1, { unit: "cm", name: "Snow" }),
    mock.sensor("sensor.price", 0.28, { unit: "€/kWh", name: "Price" }),
    mock.sensor("sensor.heat_pump", 900, { unit: "W", device_class: "power", name: "Heat pump" }),
    mock.sensor("sensor.washer", 250, { unit: "W", device_class: "power", name: "Washer" }),
    mock.sensor("sensor.ev", 7000, { unit: "W", device_class: "power", name: "EV" }),
    mock.sensor("sensor.broken", "unavailable"),
  ),
  ...kwh("sensor.solar_energy", 4210, "Solar energy"), ...kwh("sensor.grid_import_energy", 1820, "Grid import"), ...kwh("sensor.grid_export_energy", 960, "Grid export"),
  ...kwh("sensor.battery_in_energy", 310, "Battery in"), ...kwh("sensor.battery_out_energy", 280, "Battery out"),
  ...kwh("sensor.heat_pump_energy", 520, "Heat pump energy"), ...kwh("sensor.washer_energy", 80, "Washer energy"), ...kwh("sensor.ev_energy", 210, "EV energy"),
  "sun.sun": { state: o.sun ?? "above_horizon", attributes: { friendly_name: "Sun", elevation: o.el ?? 42, azimuth: o.az ?? 195, next_rising: "2026-06-16T03:20:00+00:00", next_setting: "2026-06-15T19:10:00+00:00" } },
  "weather.home": { state: o.weather ?? "partlycloudy", attributes: { friendly_name: "Home weather", temperature: 19.5, humidity: 55, temperature_unit: "°C" } },
});
