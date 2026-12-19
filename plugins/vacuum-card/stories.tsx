// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories, type Rendered } from "@homatic/testing";
import { config, entities, templates } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const press = (label: string) => async (r: Rendered) => { await r.press(r.find("Pressable", (b) => b.props.accessibilityLabel === label)); };
const stats = {
  default: [{ attribute: "filter_left", unit: "hours", subtitle: "Filter" }, { attribute: "cleaning_time", unit: "min", subtitle: "Last run" }],
  cleaning: [{ attribute: "cleaned_area", unit: "m²", subtitle: "Area" }, { attribute: "cleaning_time", unit: "min", subtitle: "Time" }, { entity_id: "sensor.main_brush", value_template: "{{ (value | float(0) / 3600) | round(1) }}", unit: "h", subtitle: "Main brush" }],
};

export default defineStories([
  { name: "Docked", config, entities: entities({ activity: "docked" }), locale: en },
  { name: "Cleaning", config, entities: entities({ activity: "cleaning" }), locale: en },
  { name: "Paused", config, entities: entities({ activity: "paused" }), locale: en },
  { name: "Returning", config, entities: entities({ activity: "returning" }), locale: en },
  { name: "Error", config, entities: entities({ activity: "error" }), locale: en },
  { name: "Hungarian", config, entities: entities({ activity: "cleaning" }), locale: { language: "hu", uses24h: true } },
  { name: "Stats per state with a template", config: { ...config, stats }, entities: entities({ activity: "cleaning" }), templates, locale: en },
  { name: "Stats default", config: { ...config, stats }, entities: entities({ activity: "docked" }), locale: en },
  { name: "Compact view", config: { ...config, compact_view: true }, entities: entities({ activity: "cleaning" }), locale: en },
  { name: "Image", config: { ...config, image: "/local/vacuum.png" }, entities: entities({ activity: "docked" }), locale: en },
  { name: "Hidden name, status and toolbar", config: { ...config, show_name: false, show_status: false, show_toolbar: false }, entities: entities({ activity: "docked" }), locale: en },
  {
    name: "Shortcuts and actions",
    config: { ...config, actions: { start: { service: "xiaomi_miio.vacuum_clean_segment", service_data: { entity_id: "vacuum.robot", segments: [16, 20] } } },
      shortcuts: [{ name: "Living room", service: "script.clean_living_room", icon: "mdi:sofa" }, { name: "Bedroom", service: "script.clean_bedroom", icon: "mdi:bed-empty" }, { name: "Kitchen", service: "script.clean_kitchen", icon: "mdi:silverware-fork-knife" }] },
    entities: entities({ activity: "docked" }), locale: en,
  },
  { name: "Battery from the vacuum", config: { type: "custom:vacuum-card", entity: "vacuum.robot" }, entities: entities({ activity: "docked", battery: 42 }), locale: en },
  { name: "Unavailable", config, entities: entities({ unavailable: true }), locale: en },
  { name: "Service error", config, entities: entities({ activity: "docked" }), serviceError: "EFAILED", locale: en, play: press("Start") },
  { name: "Missing entity option", config: { type: "custom:vacuum-card" }, entities: {}, locale: en },
  { name: "Wrong domain", config: { type: "custom:vacuum-card", entity: "switch.other" }, entities: entities(), locale: en },
  { name: "Entity not found", config: { type: "custom:vacuum-card", entity: "vacuum.none" }, entities: {}, locale: en },
]);
