// Storybook scenarios (`npm run storybook`): one per documented option and error state.
// CI renders every story (registry/test/stories.test.tsx).
import { defineStories } from "@homatic/testing";
import { entities } from "./test/fixtures.ts";

const row = (c: Record<string, unknown>) => ({ type: "custom:paper-buttons-row", ...c });
const locale = { language: "en", uses24h: true };

export default defineStories([
  { name: "Minimal", config: row({ buttons: ["scene.daylight", { entity: "script.light_colour_flow", icon: "mdi:all-inclusive" }, { entity: "light.bedroom_light", name: false }] }), entities, locale },
  { name: "Hungarian", config: row({ buttons: ["light.bedroom_light", "light.kitchen_light"] }), entities, locale: { language: "hu", uses24h: true } },
  { name: "Active and inactive", config: row({ buttons: ["light.bedroom_light", "light.kitchen_light", "switch.fan"] }), entities, locale },
  { name: "name, icon, image", config: row({ buttons: [{ entity: "light.bedroom_light", name: "Lamp", icon: "mdi:lamp" }, { image: "/local/custom.png", name: "Photo" }, { icon: "mdi:power", name: false }] }), entities, locale },
  { name: "state and state_text", config: row({ buttons: [{ entity: "fan.bedroom", layout: "icon|state", state: { attribute: "speed" }, state_text: { high: "III", medium: "II", low: "I" } }, { entity: "switch.fan", layout: "icon|name|state", state: true }] }), entities, locale },
  { name: "state_icons and active", config: row({ buttons: [{ entity: "fan.bedroom", state: { attribute: "speed" }, state_icons: { high: "mdi:fan-speed-3" }, active: ["high", "medium"] }] }), entities, locale },
  { name: "Template object (prefix, postfix, case)", config: row({ buttons: [{ entity: "sensor.temperature", layout: "icon|name|state", name: { attribute: "friendly_name", postfix: ": " }, state: { case: "first", postfix: " °C" }, tap_action: { action: "more-info" } }] }), entities, locale },
  { name: "layout: columns", config: row({ buttons: [{ entity: "light.bedroom_light", layout: "icon_name|state" }, { entity: "light.bedroom_light", layout: "name_icon" }, { entity: "light.bedroom_light", layout: "name|icon" }] }), entities, locale },
  { name: "base_config", config: row({ base_config: { layout: "icon", state_styles: { on: { icon: { color: "#ffcc00" } } } }, buttons: ["light.bedroom_light", "light.kitchen_light"] }), entities, locale },
  { name: "preset: mushroom", config: row({ preset: "mushroom", buttons: ["light.bedroom_light", "light.kitchen_light", { icon: "mdi:power" }] }), entities, locale },
  { name: "styles and state_styles", config: row({ buttons: [{ entity: "fan.bedroom", state: { attribute: "speed" }, styles: { button: { "border-radius": "20px", "background-color": "#1b2a3a" }, name: { color: "#ff6600" } }, state_styles: { high: { icon: { color: "#00cc66" } } } }] }), entities, locale },
  { name: "tap, hold and double tap", config: row({ buttons: [{ entity: "light.bedroom_light", tap_action: { action: "toggle" }, hold_action: { action: "more-info" }, double_tap_action: { action: "navigate", navigation_path: "/lovelace/1" } }] }), entities, locale },
  { name: "tooltip and ripple", config: row({ buttons: [{ entity: "light.bedroom_light", tooltip: "Bedroom!", ripple: "circle" }] }), entities, locale },
  { name: "Unavailable entity", config: row({ buttons: ["light.bedroom_light"] }), entities: { ...entities, "light.bedroom_light": { state: "unavailable", attributes: { friendly_name: "Bedroom light" } } }, locale },
  { name: "Service error", config: row({ buttons: ["light.bedroom_light"] }), entities, locale, serviceError: "EFAILED", play: async (r) => { await r.press(r.find("Pressable")); } },
  { name: "Sensitive entity (lock) is not granted", config: row({ buttons: ["lock.front_door", "switch.fan"] }), entities, locale },
  { name: "Jinja templates", config: row({ buttons: [{ entity: "light.bedroom_light", layout: "icon|name|state", name: "{{ state_attr(config.entity, 'friendly_name') }}: ", state: "{{ states(config.entity) | title }}", icon: "{{ 'mdi:fire' if is_state(entity, 'on') else 'mdi:snowflake' }}" }] }), entities, locale },
  { name: "Template that fails", config: row({ buttons: [{ entity: "light.bedroom_light", name: "{% for x in y %}a{% endfor %}" }] }), entities, locale },
  { name: "Rows of buttons (unsupported)", config: row({ buttons: [["light.bedroom_light"], ["switch.fan"]] }), entities, locale },
  { name: "No buttons", config: row({}), entities, locale },
]);
