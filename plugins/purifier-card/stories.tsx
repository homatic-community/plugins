// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories, type Rendered } from "@homatic/testing";
import { config, entities, templates } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const shortcuts = [
  { name: "Silent", icon: "mdi:weather-night", preset_mode: "Silent" },
  { name: "25%", icon: "mdi:circle-slice-2", percentage: 25 },
  { name: "50%", icon: "mdi:circle-slice-4", percentage: 50 },
  { name: "75%", icon: "mdi:circle-slice-6", percentage: 75 },
  { name: "100%", icon: "mdi:circle-slice-8", percentage: 100 },
  { name: "Auto", icon: "mdi:brightness-auto", preset_mode: "Auto" },
];
const stats = [
  { attribute: "filter_life_remaining", unit: "%", subtitle: "Filter" },
  { attribute: "motor_speed", unit: "RPM", subtitle: "Motor" },
  { entity_id: "sensor.filter_life", value_template: "{{ (value | float(0) / 3600) | round(1) }}", unit: "h", subtitle: "Life left" },
];

export default defineStories([
  { name: "Default", config, entities: entities(), locale: en },
  { name: "Shortcuts and stats", config: { ...config, shortcuts, stats }, entities: entities(), templates, locale: en },
  { name: "Hungarian", config: { ...config, shortcuts, stats }, entities: entities(), templates, locale: { language: "hu", uses24h: true } },
  { name: "AQI from an entity", config: { ...config, aqi: { entity_id: "sensor.purifier_aqi", unit: "µg/m³" } }, entities: entities(), locale: en },
  { name: "Off", config: { ...config, shortcuts }, entities: entities({ state: "off", attributes: { percentage: 0, preset_mode: null as never } }), locale: en },
  { name: "Compact view", config: { ...config, compact_view: true, shortcuts }, entities: entities(), locale: en },
  { name: "Hidden name, state and toolbar", config: { ...config, show_name: false, show_state: false, show_toolbar: false }, entities: entities(), locale: en },
  { name: "Preset hidden", config: { ...config, show_preset_mode: false }, entities: entities(), locale: en },
  { name: "Unavailable", config: { ...config, shortcuts }, entities: { ...entities(), "fan.purifier": { state: "unavailable", attributes: { friendly_name: "Purifier" } } } as never, locale: en },
  {
    name: "Service error", config, entities: entities(), serviceError: "EFAILED", locale: en,
    play: async (r: Rendered) => { await r.press(r.find("Pressable", (b) => b.props.accessibilityLabel === "Turn off")); },
  },
  { name: "Missing entity option", config: { type: "custom:purifier-card" }, entities: {}, locale: en },
  { name: "Wrong domain", config: { type: "custom:purifier-card", entity: "switch.other" }, entities: entities(), locale: en },
  { name: "Entity not found", config: { type: "custom:purifier-card", entity: "fan.none" }, entities: {}, locale: en },
]);
