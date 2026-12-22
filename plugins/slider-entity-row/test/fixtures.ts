import { mock } from "@homatic/testing";

const at = (ms: number) => new Date(mock.NOW + ms).toISOString();

export const entities = {
  ...mock.entities(
    mock.light("light.bed_light", { brightness: 128 }),
    mock.light("light.ceiling_lights", { on: false }),
    mock.light("light.color_lamp", { rgb: [255, 100, 0], color_temp_kelvin: 3000, effects: ["Rainbow", "Pulse", "Strobe"], attributes: { hs_color: [24, 100], effect: "Pulse" } }),
    mock.light("light.temp_lamp", { color_temp_kelvin: 3500, brightness: 200 }),
    mock.mediaPlayer("media_player.tv", { volume: 0.3 }),
    mock.mediaPlayer("media_player.muted", { volume: 0.3, muted: true }),
    mock.mediaPlayer("media_player.off", { playback: "off" }),
    mock.climate("climate.living_room", { temperature: 21 }),
    mock.cover("cover.blinds", { position: 40, tilt: 20 }),
    mock.cover("cover.simple", {}),
    mock.cover("cover.closed", { position: 0 }),
  ),
  "fan.bedroom": { state: "on", attributes: { friendly_name: "Bedroom fan", percentage: 50, percentage_step: 25 } },
  "fan.off": { state: "off", attributes: { friendly_name: "Off fan", percentage: 0, percentage_step: 25 } },
  "fan.nospeed": { state: "on", attributes: { friendly_name: "On/off fan" } },
  "humidifier.air": { state: "on", attributes: { friendly_name: "Air", humidity: 45, min_humidity: 30, max_humidity: 80 } },
  "water_heater.boiler": { state: "heat", attributes: { friendly_name: "Boiler", temperature: 55, min_temp: 30, max_temp: 70, temperature_unit: "°C" } },
  "input_number.volume": { state: "30", attributes: { friendly_name: "Volume", min: 0, max: 100, step: 5, mode: "slider", unit_of_measurement: "%" } },
  "input_number.box": { state: "12", attributes: { friendly_name: "Box", min: 0, max: 100, step: 1, mode: "box" } },
  "number.offset": { state: "2.5", attributes: { friendly_name: "Offset", min: -5, max: 5, step: 0.5, unit_of_measurement: "K" } },
  "input_select.mode": { state: "Eco", attributes: { friendly_name: "Mode", options: ["Off", "Eco", "Comfort"] } },
  "timer.pasta": { state: "active", last_changed: at(-30_000), attributes: { friendly_name: "Pasta", remaining: "0:02:00", duration: "0:05:00" } },
  "timer.idle": { state: "idle", attributes: { friendly_name: "Idle timer", duration: "0:05:00" } },
  "sensor.temperature": { state: "21", attributes: { friendly_name: "Temperature" } },
};
