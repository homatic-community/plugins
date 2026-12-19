// Storybook scenarios (`npm run storybook`): one per documented option group and error state.
import { defineStories } from "@homatic/testing";
import { areas, card, entities } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const s = (name: string, config: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({ name, config: { ...card, ...config }, entities: entities() as never, areas: areas as never, locale: en, ...extra });

export default defineStories([
  s("Discovered room", {}),
  s("Hungarian", {}, { locale: { language: "hu", uses24h: true } }),
  s("Custom entities with labels", { features: ["show_entity_labels"], entities: [{ entity_id: "light.living_room_light", icon: "mdi:ceiling-light", on_color: "yellow", features: ["show_state"], attribute: "brightness" }, "switch.living_room_fan", { entity_id: "media_player.tv", features: ["use_entity_icon"] }, { entity_id: "binary_sensor.living_door", states: [{ state: "on", icon: "mdi:door-open", icon_color: "orange", label: "Open" }] }] }),
  s("Sensors and thresholds", { sensors: [{ entity_id: "sensor.living_temp", thresholds: [{ threshold: 20, icon_color: "red", icon: "mdi:thermometer-alert" }] }, "sensor.living_hum"], sensor_classes: ["temperature", "power"] }),
  s("Stacked sensors", { sensor_layout: "stacked" }),
  s("Climate threshold border", { thresholds: { temperature: { value: 20, operator: "gt", color: "red" } } }),
  s("Door alarm", { alarms: [{ entities: ["binary_sensor.living_door"], type: "opening", icon: "mdi:door-open" }] }),
  s("Full-card alarm", { alarms: [{ entities: ["binary_sensor.living_door"], type: "opening", full_card: true, icon: "mdi:door-open" }] }),
  s("Light-driven background", { features: ["multi_light_background"] }),
  s("Background image", { background: { image_entity: "image.room", opacity: 40 } }),
  s("Brightness slider", { features: ["slider"], entities: ["light.living_room_light", "switch.living_room_fan"] }),
  s("Minimal flags", { features: ["hide_area_stats", "hide_sensor_icons", "exclude_default_entities"] }),
  s("No area configured", { area: undefined }),
  s("Unknown area", { area: "garage" }),
  s("Entities not readable", {}, { entities: {} as never }),
  s("Failed action", { entities: ["switch.living_room_fan"] }, { serviceError: "EFAILED", play: async (r: { press: (n: unknown) => Promise<void>; find: (t: string, p: (n: { props: Record<string, unknown> }) => boolean) => unknown }) => { await r.press(r.find("Pressable", (p) => p.props.accessibilityLabel === "Fan")); } }),
]);
