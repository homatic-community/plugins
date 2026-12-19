// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories, type Rendered } from "@homatic/testing";
import { card, entities } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const s = (name: string, config: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({ name, config, entities: entities() as never, locale: en, ...extra });

export default defineStories([
  s("Whole home", card),
  s("Hungarian", card, { locale: { language: "hu", uses24h: true } }),
  s("Title and collapse", { ...card, title: "Batteries", collapse: 2 }),
  s("Expanded", { ...card, title: "Batteries", collapse: 2 }, { play: async (r: Rendered) => { await r.press(r.find("Pressable", (p) => p.props.accessibilityLabel === "Show all")); } }),
  s("Listed entities and options", { ...card, filter: {}, sort: { by: "name" }, entities: [
    "sensor.phone_battery",
    { entity: "sensor.door_lock_battery", name: "Front door", icon: "mdi:lock", secondary_info: "Changed {last_changed}" },
    { entity: "sensor.tablet", name: [{ type: "text", text: "Kitchen" }, { type: "entity" }], round: 0, unit: "pct" },
  ] }),
  s("Custom colors", { ...card, colors: { steps: [{ value: 20, color: "#d81b60" }, { value: 60, color: "#ffa000" }, { value: 100, color: "#43a047" }] } }),
  s("Gradient", { ...card, colors: { steps: ["#ff0000", "#0000ff"], gradient: true } }),
  s("No colors", { ...card, colors: {} }),
  s("Sorted by name, descending", { ...card, sort: [{ by: "name", desc: true }] }),
  s("Filters", { ...card, filter: { include: [{ and: [{ name: "attributes.device_class", value: "battery" }, { not: { name: "entity_id", value: "*lock*" } }] }] } }),
  s("Binary battery sensors", { ...card, filter: { include: [{ name: "attributes.device_class", value: "battery" }] } }),
  s("Groups", { ...card, group: [{ name: "Low ({count})", max: 50, icon: "first", icon_color: "first", secondary_info: "{min}-{max}, avg {avg|round(0)}%" }, { name: "Good", min: 51, secondary_info: "{range}%" }] }, { play: async (r: Rendered) => { await r.press(r.find("Pressable", (p) => String(p.props.accessibilityLabel).startsWith("Low"))); } }),
  s("Charging and non-numeric state", { ...card, filter: {}, entities: [
    { entity: "sensor.vacuum_state", non_battery_entity: true, state_map: [{ from: "charging", to: 100, display: "Charging" }], charging_state: { state: ["charging"], icon: "mdi:flash", secondary_info_text: "On the dock" }, secondary_info: "{charging.text}" },
    { entity: "sensor.phone_battery", charging_state: { state: ["on"], entity_id: "binary_sensor.window_battery" } },
  ] }),
  s("Value override and multiplier", { ...card, filter: {}, entities: [{ entity: "sensor.phone_battery", value_override: "{state|multiply(0.5)}" }, { entity: "sensor.remote_battery", multiplier: 2, round: 0 }] }),
  s("Bulk rename", { ...card, bulk_rename: { rules: [{ from: " Battery" }, { from: "/ level$/i", to: "" }], capitalize_first: false } }),
  s("Entity row", { type: "custom:battery-state-entity", entity: "sensor.phone_battery", name: "My phone" }),
  s("Debug", { ...card, filter: {}, debug: true, entities: ["sensor.phone_battery"] }),
  s("Tap action", { ...card, filter: {}, tap_action: { action: "call-service", service: "script.report", service_data: { text: "Level {state}", entity_id: "sensor.phone_battery" } }, entities: ["sensor.phone_battery"] }),
  s("Action error", { ...card, filter: {}, tap_action: { action: "toggle" }, entities: ["sensor.phone_battery"] }, { serviceError: "EFAILED", play: async (r: Rendered) => { await r.press(r.find("Pressable")); } }),
  s("Unavailable entity", { ...card, filter: {}, entities: ["sensor.unavailable_battery"] }),
  s("Empty with a message", { ...card, filter: { include: [{ name: "entity_id", value: "nothing.*" }] }, empty_message: "All batteries are fine" }),
]);
