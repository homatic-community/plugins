import { mock } from "@homatic/testing";

const ac = (e: Record<string, unknown>) => ({ ...e, attributes: { ...(e.attributes as object), swing_modes: ["off", "vertical", "both"], swing_mode: "off" } });
export const entities = () => {
  const base = mock.entities(
    mock.sensor("sensor.temp", 21.5, { unit: "°C", device_class: "temperature" }),
    mock.sensor("sensor.target", 60, { unit: "%" }),
    mock.sensor("sensor.min_today", 12, { unit: "°C" }),
    mock.sensor("sensor.max_today", 27, { unit: "°C" }),
    mock.sensor("sensor.max_limit", 40),
    mock.battery("sensor.phone_battery", 18),
    mock.light("light.kitchen", { brightness: 200 }),
    mock.climate("climate.ac", { hvac_mode: "cool", hvac_modes: ["off", "cool", "heat", "dry", "fan_only"], fan_modes: ["auto", "low", "high"], preset_modes: ["eco", "boost"], current_temperature: 24, temperature: 22 }),
    );
  return {
  ...base,
  "climate.ac": ac(base["climate.ac"] as never),
  "sensor.attr": { state: "on", attributes: { friendly_name: "Attr", level: 65, unit_of_measurement: "kW", min_temp: 3 } },
  "binary_sensor.charging": { state: "on", attributes: { friendly_name: "Charging" } },
  };
};
export const simple = { type: "custom:gauge-card-pro", entity: "sensor.temp", min: 0, max: 40 };
export const segs = [{ from: 0, color: "#4caf50" }, { from: 20, color: "orange" }, { from: 30, color: "var(--red-color)" }];
