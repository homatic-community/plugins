// Storybook scenarios (`npm run storybook`): one per documented option group and error state.
import { defineStories } from "@homatic/testing";

const entities = {
  "light.ceiling": { state: "on", attributes: { rgb_color: [255, 160, 40] } },
  "sensor.temperature": { state: "21.5", attributes: {} },
  "vacuum.robot": { state: "cleaning", attributes: {} },
  "binary_sensor.motion": { state: "off", attributes: {} },
};
const templates = { "{{ states('sensor.temperature') }}°C": "21.5°C", "{{ states('sensor.humidity') }}%": "48%" };
const config = { type: "custom:room-card-minimalist", name: "Living Room", icon: "mdi:sofa", card_template: "blue" };
const ind = [
  { type: "entity", entity: "light.ceiling", icon: "mdi:ceiling-light", icon_off: "mdi:ceiling-light-outline", on_state: "on", use_light_color: true },
  { type: "entity", entity: "sensor.temperature", icon: "mdi:thermometer", on_state: "21.5", show_value: true, value_template: "{{ states('sensor.temperature') }}°C", template_on: "orange" },
  { type: "entity", entity: "vacuum.robot", icon: "mdi:robot-vacuum", use_multi_state: true, template_cleaning: "green", template_error: "red" },
  { type: "entity", entity: "binary_sensor.motion", icon: "mdi:motion-sensor", icon_off: "mdi:motion-sensor-off", on_state: "on" },
];
const base = { entities: entities as never, templates };

export default defineStories([
  { name: "Minimal", config, ...base },
  { name: "Secondary and tertiary lines", config: { ...config, secondary: "{{ states('sensor.temperature') }}°C", tertiary: "{{ states('sensor.humidity') }}%", use_template_color_for_title: true }, ...base },
  { name: "Four indicators", config: { ...config, entities: ind }, ...base },
  { name: "Reverse order and compact", config: { ...config, compact: true, entities_reverse_order: true, entities: ind.slice(0, 2) }, ...base },
  { name: "Two columns", config: { ...config, entities_two_columns: true, entities: ind.slice(0, 2), entities_inner: ind.slice(2) }, ...base },
  { name: "Glow", config: { ...config, show_glow: true, glow_color: "#ffd600", glow_intensity: 4 }, ...base },
  { name: "Background none, icon colour", config: { ...config, background_type: "none", icon_color: "#e91e63" }, ...base },
  { name: "Circle colour", config: { ...config, background_circle_color: "#ff5722", card_template: "orange" }, ...base },
  { name: "Entity missing", config: { ...config, entities: [{ type: "entity", entity: "light.ghost", icon: "mdi:lamp", on_state: "on" }] }, ...base },
]);
