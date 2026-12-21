import { mock } from "@homatic/testing";

export const entities = {
  ...mock.entities(
    mock.light("light.ceiling", { brightness: 128 }),
    mock.light("light.color", { rgb: [255, 100, 0], color_temp_kelvin: 3000, effects: ["Rainbow", "Pulse"] }),
    mock.climate("climate.hall", { temperature: 21, preset_modes: ["eco", "comfort"], preset_mode: "eco", hvac_modes: ["off", "heat", "cool"] }),
    mock.switch("switch.fan", true),
    mock.switch("switch.lamp", false),
    mock.mediaPlayer("media_player.tv", { volume: 0.4, source_list: ["HDMI 1", "HDMI 2"], source: "HDMI 1" }),
    mock.cover("cover.blind", { position: 30 }),
  ),
  "input_select.mode": { state: "Eco", attributes: { friendly_name: "Mode", options: ["Off", "Eco", "Comfort"] } },
  "input_number.target": { state: "21.5", attributes: { friendly_name: "Target", min: 10, max: 30, step: 0.5, unit_of_measurement: "°C" } },
  "input_text.note": { state: "hello", attributes: { friendly_name: "Note" } },
  "input_datetime.alarm": { state: "07:30:00", attributes: { friendly_name: "Alarm" } },
  "lock.front": { state: "locked", attributes: { friendly_name: "Front door" } },
  "scene.movie": { state: "scening", attributes: { friendly_name: "Movie" } },
  "timer.pasta": { state: "active", attributes: { friendly_name: "Pasta", duration: "0:10:00", finishes_at: new Date(mock.NOW + 240_000).toISOString(), remaining: "0:04:00" } },
};
