import { mock } from "@homatic/testing";

export const entities = {
  ...mock.entities(
    mock.light("light.example", { rgb: [255, 127, 255], brightness: 200 }),
    mock.light("light.other", { brightness: 100 }),
    mock.light("light.off", { on: false }),
    mock.light("light.gone", { unavailable: true }),
  ),
  "scene.romantic": { state: "scening", attributes: { friendly_name: "Romantic" } },
  "script.night_mode": { state: "off", attributes: { friendly_name: "Night mode" } },
  "switch.plug": { state: "on", attributes: { friendly_name: "Plug" } },
};

export const colors = [
  { rgb_color: [255, 127, 255], brightness: 220, transition: 1, label: "Pink" },
  { hs_color: [60, 30], icon_color: "#fff8b0", label: "<b>Cream</b>" },
  { color_temp_kelvin: 2700, label: "Warm" },
  { xy_color: [0.15, 0.06], label: "Blue" },
];
