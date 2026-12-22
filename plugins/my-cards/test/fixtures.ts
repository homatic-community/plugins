import { mock } from "@homatic/testing";

export const entities = {
  ...mock.entities(
    mock.light("light.bar", { brightness: 128, rgb: [255, 100, 0], attributes: { hs_color: [24, 100], color_temp_kelvin: 3000, min_color_temp_kelvin: 2000, max_color_temp_kelvin: 6500, supported_color_modes: ["color_temp", "hs"] } }),
    mock.light("light.dumb", { color_mode: "onoff" }),
    mock.light("light.off", { on: false, brightness: 100 }),
    mock.light("light.gone", { unavailable: true }),
    mock.cover("cover.blind", { position: 40, tilt: 20 }),
    mock.cover("cover.garage", { position: 100, device_class: "garage" }),
    mock.mediaPlayer("media_player.office", { volume: 0.3, position: 60, duration: 200 }),
    mock.switch("switch.pc", false),
  ),
  "input_number.eq": { state: "-3", attributes: { friendly_name: "EQ", min: -12, max: 12, step: 1 } },
  "input_number.temp": { state: "85", attributes: { friendly_name: "Test", min: 80, max: 120, step: 5 } },
  "number.offset": { state: "2.5", attributes: { friendly_name: "Offset", min: -5, max: 5, step: 0.5 } },
  "fan.purifier": { state: "on", attributes: { friendly_name: "Purifier", percentage: 40, percentage_step: 1, preset_modes: ["Auto", "Favorite"], preset_mode: "Auto" } },
  "humidifier.bedroom": { state: "on", attributes: { friendly_name: "Bedroom humidifier", humidity: 45, min_humidity: 30, max_humidity: 70 } },
  "script.all_off": { state: "off", attributes: { friendly_name: "All off" } },
  "input_boolean.guest": { state: "on", attributes: { friendly_name: "Guest" } },
  "lock.front": { state: "locked", attributes: { friendly_name: "Front door" } },
  "sensor.temperature": { state: "21", attributes: { friendly_name: "Temp" } },
};
