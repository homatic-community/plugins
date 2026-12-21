import { mock } from "@homatic/testing";

export const entities = {
  ...mock.entities(
    mock.light("light.color1", { rgb: [255, 80, 0], brightness: 204, attributes: { hs_color: [19, 100] } }),
    mock.light("light.color2", { rgb: [0, 80, 255], brightness: 102 }),
    mock.light("light.warm", { color_temp_kelvin: 2700, brightness: 128 }),
    mock.light("light.dumb", { color_mode: "onoff" }),
    mock.light("light.off", { on: false, brightness: 100 }),
    mock.light("light.gone", { unavailable: true }),
    mock.light("light.group", { brightness: 150 }),
    mock.switch("switch.plug", true),
    mock.mediaPlayer("media_player.tv"),
  ),
  "scene.tv_citron": { state: "scening", attributes: { friendly_name: "TV citron", icon: "mdi:lemon" } },
  "scene.tv_blue": { state: "scening", attributes: { friendly_name: "TV Blue ocean" } },
  "scene.relax": { state: "scening", attributes: { friendly_name: "Relax" } },
};
