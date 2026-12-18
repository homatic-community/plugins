import { mock } from "@homatic/testing";

export const entities = {
  ...mock.entities(
    mock.light("light.bedroom_light", { brightness: 150 }),
    mock.light("light.kitchen_light", { on: false }),
    mock.switch("switch.fan", true),
    mock.sensor("sensor.temperature", 21.5, { unit: "°C" }),
  ),
  "scene.daylight": { state: "2026-12-01T10:00:00+00:00", attributes: { friendly_name: "Daylight" } },
  "script.light_colour_flow": { state: "off", attributes: { friendly_name: "Colour flow" } },
  "valve.garden": { state: "open", attributes: { friendly_name: "Garden valve" } },
  "lock.front_door": { state: "unlocked", attributes: { friendly_name: "Front door" } },
  "fan.bedroom": { state: "on", attributes: { friendly_name: "Bedroom fan", speed: "high" } },
  "media_player.tv": { state: "playing", attributes: { friendly_name: "TV" } },
};
