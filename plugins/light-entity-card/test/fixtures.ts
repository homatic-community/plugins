import { mock } from "@homatic/testing";

export const entities = {
  ...mock.entities(
    mock.light("light.rgb", { rgb: [255, 100, 0], brightness: 204, effects: ["Rainbow", "Pulse", "Strobe"], attributes: { hs_color: [24, 100], effect: "Pulse", supported_color_modes: ["color_temp", "hs"], color_temp_kelvin: 3000, min_color_temp_kelvin: 2000, max_color_temp_kelvin: 6500 } }),
    mock.light("light.ct", { color_temp_kelvin: 3500, brightness: 100 }),
    mock.light("light.old_ct", { brightness: 100, attributes: { supported_color_modes: ["color_temp"], color_temp: 300, min_mireds: 153, max_mireds: 500, color_temp_kelvin: undefined as never, min_color_temp_kelvin: undefined as never, max_color_temp_kelvin: undefined as never } }),
    mock.light("light.rgbw", { brightness: 150, attributes: { supported_color_modes: ["rgbw"], color_mode: "rgbw", rgbw_color: [10, 20, 30, 40] } }),
    mock.light("light.rgbww", { brightness: 150, attributes: { supported_color_modes: ["rgbww"], color_mode: "rgbww", rgbww_color: [10, 20, 30, 40, 50] } }),
    mock.light("light.off", { on: false, brightness: 100, effects: ["A", "B"], rgb: [255, 0, 0] }),
    mock.light("light.gone", { unavailable: true }),
    mock.switch("switch.plug", true),
  ),
  "light.dumb": { state: "on", attributes: { friendly_name: "Dumb", supported_color_modes: ["onoff"], color_mode: "onoff" } },
  "light.wled": { state: "on", attributes: { friendly_name: "WLED", brightness: 128, supported_color_modes: ["rgb"], speed: 100, intensity: 50, effect_list: ["Solid", "Blink"], effect: "Solid", rgb_color: [1, 2, 3], hs_color: [210, 66] } },
  "input_select.effects": { state: "Mood", attributes: { friendly_name: "Effects", options: ["Mood", "Party"] } },
  "sensor.temperature": { state: "21", attributes: { friendly_name: "Temp" } },
};
