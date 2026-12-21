import { mock } from "@homatic/testing";

export const entities = {
  ...mock.entities(
    mock.light("light.couch", { brightness: 128, rgb: [255, 120, 0], attributes: { hs_color: [28, 100], supported_color_modes: ["color_temp", "hs"], color_temp_kelvin: 3000 } }),
    mock.light("light.dimmer", { brightness: 128 }),
    mock.light("light.off", { on: false, brightness: 128 }),
    mock.light("light.temp", { color_temp_kelvin: 3500, brightness: 200 }),
    mock.light("light.plain", { color_mode: "onoff" }),
    mock.light("light.gone", { unavailable: true }),
    mock.switch("switch.socket", true),
    mock.switch("switch.off", false),
    mock.cover("cover.living", { position: 40, tilt: 20 }),
    mock.cover("cover.simple", {}),
    mock.cover("cover.closed", { position: 0 }),
    mock.cover("cover.garage", { position: 100, device_class: "garage" }),
    mock.mediaPlayer("media_player.spotify", { volume: 0.3, title: "Blue Monday" }),
    mock.mediaPlayer("media_player.muted", { volume: 0.3, muted: true }),
    mock.mediaPlayer("media_player.off", { playback: "off" }),
    mock.climate("climate.airco", { temperature: 21, hvac_mode: "cool" }),
  ),
  "fan.living": { state: "on", attributes: { friendly_name: "Living fan", percentage: 50, percentage_step: 25 } },
  "fan.plain": { state: "on", attributes: { friendly_name: "Plain fan" } },
  "input_boolean.guest": { state: "on", attributes: { friendly_name: "Guest mode" } },
  "input_number.volume": { state: "30", attributes: { friendly_name: "Volume", min: 0, max: 100, step: 5, unit_of_measurement: "%" } },
  "number.offset": { state: "2.5", attributes: { friendly_name: "Offset", min: -5, max: 5, step: 0.5 } },
  "automation.night": { state: "on", attributes: { friendly_name: "Night mode" } },
  "lock.front": { state: "locked", attributes: { friendly_name: "Front door" } },
  "sensor.temperature": { state: "21", attributes: { friendly_name: "Temperature" } },
  "scene.test": { state: "scening", attributes: { friendly_name: "Test scene" } },
};

export const areas = [{ area_id: "living", name: "Living room", floor_id: "ground", icon: null, entities: ["light.couch"] }];
export const floors = [{ floor_id: "ground", name: "Ground floor", level: 0, icon: null }];
