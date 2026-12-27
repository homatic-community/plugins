// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories } from "@homatic/testing";
import { card, gates } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const s = (name: string, config: Record<string, unknown>, entities: Record<string, unknown>, extra: Record<string, unknown> = {}) =>
  ({ name, config: { ...card, ...config }, entities: entities as never, locale: en, ...extra });

export default defineStories([
  s("Sliding, closed", { entity: "cover.portail", battery_entity: "sensor.gate_battery" }, gates()),
  s("Sliding, opening at 40% (draw_position, show_stop)", { entity: "cover.portail", draw_position: true, show_position: true, show_stop: true }, gates("opening", 40)),
  s("Sliding, open, bars, anthracite", { entity: "cover.portail", gate_style: "bars", gate_color: "anthracite" }, gates("open", 100)),
  s("Swing, closed, bell, Hungarian", { entity: "switch.gate_relay", state_entity: "input_select.portail_etat", gate_type: "swing", name: "Portail", pedestrian_entity: "button.gate_pedestrian" }, gates(), { locale: { language: "hu", uses24h: true } }),
  s("Swing, open, single leaf, solid wood", { entity: "cover.portail", gate_type: "swing", single_leaf: "left", gate_style: "solid", gate_color: "wood" }, gates("open", 100)),
  s("Garage, open, with light", { entity: "cover.garage", gate_type: "garage", light_entity: "light.gate_spot" }, gates("open", 100)),
  s("Garage, half open (draw_position), windows", { entity: "cover.garage", gate_type: "garage", garage_fill: "windows", draw_position: true }, gates("partial", 50)),
  s("Front door lock, closed", { entity: "lock.front_door", gate_type: "door", gate_style: "glazed", contact_entity: "binary_sensor.front_door_contact" }, gates()),
  s("Door contact only", { state_entity: "binary_sensor.gate_contact", gate_type: "door", gate_style: "mouldings" }, gates("open")),
  s("Compact", { entity: "cover.portail", compact: true }, gates("open", 100)),
  s("Single line, card tap", { entity: "cover.portail", single_line: true, card_tap: true, show_tap_button: false }, gates()),
  s("Unavailable", { entity: "cover.portail" }, {}),
  s("Missing entity", {}, {}),
]);
