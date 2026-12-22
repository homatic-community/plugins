// The original's "home" example, with a PNG export of the SVG and positions for its elements.
import { mock } from "@homatic/testing";

export const floorplan = {
  image: "/local/floorplan/examples/home/home.svg",
  stylesheet: "/local/floorplan/examples/home/home.css",
  defaults: { hover_action: "hover-info", tap_action: "more-info" },
  homatic: {
    image: "/local/floorplan/examples/home/home.png",
    aspect_ratio: 1.6,
    positions: {
      "light.garage": [18, 30], "light.main_bedroom": [72, 28], "switch.living_area_fan": [45, 62],
      "sensor.living_temperature": [60, 40], "binary_sensor.front_door": [30, 92], "media_player.tv": [80, 70],
    },
  },
  rules: [
    { entity: "light.garage", element: "light.garage", tap_action: "toggle", state_action: [{ action: "call-service", service: "floorplan.image_set", service_data: { image: "/local/floorplan/examples/home/light_${entity.state}.svg" } }] },
    { entity: "light.main_bedroom", element: "light.main_bedroom", tap_action: { action: "call-service", service: "homeassistant.toggle" } },
    { entity: "switch.living_area_fan", tap_action: "switch.toggle", hold_action: "more-info" },
    { entities: ["sensor.living_temperature", "binary_sensor.front_door"], tap_action: false, state_action: { action: "call-service", service: "floorplan.class_set", service_data: "${entity.state}" } },
    { element: "media_player.tv", entity: "media_player.tv", tap_action: { action: "call-service", service: "media_player.media_play_pause" }, double_tap_action: { action: "call-service", service: "floorplan.class_toggle", service_data: { class: "on" } } },
  ],
};

export const config = { type: "custom:floorplan-card", title: "Home", config: floorplan };

export function entities(o: { garage?: boolean } = {}) {
  return mock.entities(
    mock.light("light.garage", { name: "Garage light", on: o.garage !== false }),
    mock.light("light.main_bedroom", { name: "Bedroom light", on: false }),
    mock.switch("switch.living_area_fan", true, { name: "Living fan" }),
    mock.sensor("sensor.living_temperature", 21.7, { unit: "°C", device_class: "temperature" }),
    mock.binarySensor("binary_sensor.front_door", false, { name: "Front door", device_class: "door" }),
    mock.mediaPlayer("media_player.tv", { name: "TV", playback: "playing" }),
  );
}

/** A rule whose element has no position: the card warns about it. */
export const unplacedRule = { entity: "sensor.not_placed", element: "sensor.not_placed" };
