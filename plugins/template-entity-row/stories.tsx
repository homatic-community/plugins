// Storybook scenarios (`npm run storybook`): one per documented config option and error state.
// CI renders every story (registry/test/stories.test.tsx).
import { defineStories } from "@homatic/testing";
import { entities, readme, type } from "./test/fixtures.ts";

const hu = { language: "hu", uses24h: true };

export default defineStories([
  { name: "README example", config: readme, entities },
  { name: "Car row with condition", config: { type, icon: "mdi:car", name: "Hi there", condition: "{{ is_state('input_boolean.car_home', 'on') }}" }, entities },
  { name: "Entity defaults", config: { type, entity: "sensor.temp" }, entities },
  { name: "Entity with templated secondary", config: { type, entity: "light.bed_light", secondary: "{{ (state_attr('light.bed_light', 'brightness') / 2.55) | round }}% brightness" }, entities },
  { name: "Toggle", config: { type, entity: "light.bed_light", toggle: "{{ true }}", secondary: "Bedroom" }, entities },
  { name: "Active forced off", config: { type, entity: "light.bed_light", active: false }, entities },
  { name: "Icon colour", config: { type, icon: "mdi:fire", name: "Boiler", state: "{{ states('sensor.temp') }} °C", color: "{{ 'orange' if states('sensor.temp') | float > 20 else 'dodgerblue' }}" }, entities },
  { name: "Entity picture", config: { type, entity: "sensor.camera_snapshot" }, entities },
  { name: "Local image", config: { type, name: "Our cat", image: "/local/cat.png", secondary: "Sleeping" }, entities },
  { name: "Hold and double tap", config: { type, entity: "light.bed_light", hold_action: { action: "toggle" }, double_tap_action: { action: "navigate", navigation_path: "/lovelace/1" } }, entities },
  {
    name: "Templated tap action",
    config: { type, entity: "light.bed_light", tap_action: `{ "action": "toggle", "confirmation": { "text": "Turn {{ state_attr(config.entity, 'friendly_name') }} {% if is_state(config.entity, 'on') %}off{% else %}on{% endif %}?" } }` },
    entities,
  },
  { name: "Hungarian", config: { type, entity: "light.bed_light", secondary: "Hálószoba" }, entities, locale: hu },
  { name: "Template error", config: { type, entity: "sensor.temp", secondary: "{{ states( }}" }, entities },
  { name: "Unavailable entity", config: { type, entity: "light.missing" }, entities },
  {
    name: "Toggle fails",
    config: { type, entity: "light.bed_light", toggle: true },
    entities, serviceError: "EFAILED",
    play: async (r) => { await r.toggle(r.find("Toggle"), false); },
  },
  { name: "Missing config", config: { type }, entities },
]);
