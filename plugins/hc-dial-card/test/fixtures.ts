import { mock } from "@homatic/testing";

export const ents = (o: { off?: boolean; range?: boolean; unavailable?: boolean } = {}) => ({
  ...mock.entities(
    mock.climate("climate.living", o.unavailable ? { unavailable: true } : {
      hvac_modes: ["off", "heat", "cool"], hvac_mode: o.off ? "off" : "heat", current_temperature: 20.5, temperature: 22,
      preset_modes: ["none", "eco", "away"], preset_mode: "eco", current_humidity: 48,
      attributes: o.range ? { temperature: null, target_temp_low: 19, target_temp_high: 24, supported_features: 2 | 128 | 256 | 16 } : {},
    }),
    mock.climate("climate.terrace", { hvac_mode: "cool", current_temperature: 25, temperature: 24, hvac_action: "cooling" }),
    mock.climate("climate.bed_trv", { hvac_mode: "heat", current_temperature: 19, temperature: 20 }),
    mock.climate("climate.bed_ac", { hvac_mode: "off", current_temperature: 19, temperature: 20 }),
    mock.weather("weather.home", { condition: "sunny" }),
    mock.sensor("sensor.outdoor", 12.3, { unit: "°C" }),
    mock.sensor("sensor.humidity", 51, { unit: "%" }),
    mock.sensor("sensor.power", 840, { unit: "W" }),
    mock.binarySensor("binary_sensor.burner", true),
    mock.binarySensor("binary_sensor.window", true, { device_class: "window" }),
    mock.sensor("sensor.anna_area", "Terrace"),
  ),
});
export const minimal = { type: "custom:hc-dial-card", entity: "climate.living" };
