// Storybook scenarios (`npm run storybook`): one per documented option and error state.
// CI renders every story (registry/test/stories.test.tsx).
import { defineStories, type Rendered } from "@homatic/testing";
import { entities } from "./test/fixtures.ts";

const config = {
  type: "custom:fold-entity-row",
  head: "light.bed_light",
  entities: ["light.bed_light", "light.ceiling_lights", { entity: "sensor.temp", name: "Temperature" }],
};
const locale = { language: "en", uses24h: true };
const unfold = async (r: Rendered) => { await r.press(r.find("Pressable", (n) => n.props.accessibilityLabel === "Unfold")); };

export default defineStories([
  { name: "Folded", config, entities, locale },
  { name: "Unfolded", config, entities, locale, play: unfold },
  { name: "Hungarian", config: { ...config, open: true }, entities, locale: { language: "hu", uses24h: true } },
  { name: "open", config: { ...config, open: true }, entities, locale },
  { name: "head: section", config: { ...config, head: { type: "section", label: "Customizations" } }, entities, locale, play: unfold },
  { name: "head: customised entity", config: { ...config, head: { entity: "light.bed_light", name: "Lamp", icon: "mdi:lamp" }, open: true }, entities, locale },
  { name: "entity (alias of head)", config: { ...config, head: undefined as never, entity: "light.bed_light" }, entities, locale },
  { name: "group_config", config: { ...config, open: true, group_config: { icon: "mdi:desk-lamp", secondary_info: "entity-id" } }, entities, locale },
  { name: "padding", config: { ...config, open: true, padding: 5 }, entities, locale },
  { name: "clickable: true", config: { ...config, clickable: true }, entities, locale, play: unfold },
  { name: "clickable: false", config: { ...config, head: { type: "section", label: "Only the arrow folds" }, clickable: false }, entities, locale },
  { name: "fire-dom-event fold_row", config: { ...config, head: { entity: "sensor.temp", tap_action: { action: "fire-dom-event", fold_row: true } } }, entities, locale },
  { name: "group_config and a fold_row action on a row", config: { ...config, open: true, group_config: { icon: "mdi:desk-lamp" }, entities: ["light.bed_light", { entity: "sensor.temp", tap_action: { action: "fire-dom-event", fold_row: true } }] }, entities, locale },
  { name: "state_color", config: { ...config, open: true, state_color: true }, entities, locale },
  { name: "Rows: section, divider, other row", config: { ...config, open: true, entities: [{ type: "section", label: "Group" }, "sensor.temp", { type: "divider" }, { type: "custom:slider-entity-row", entity: "light.bed_light" }] }, entities, locale },
  {
    name: "Nested folds",
    config: { ...config, open: true, entities: [{ type: "custom:fold-entity-row", head: "light.ceiling_lights", open: true, entities: ["sensor.temp"] }, "light.bed_light"] },
    entities, locale,
  },
  { name: "Unavailable entity", config: { ...config, open: true, group_config: { icon: "mdi:desk-lamp" } }, entities: { ...entities, "light.ceiling_lights": "unavailable" }, locale },
  { name: "Service error (rows drawn by the plugin)", config: { ...config, open: true, group_config: { icon: "mdi:desk-lamp" } }, entities, locale, serviceError: "EFAILED", play: async (r) => { await r.toggle(r.findAll("Toggle")[1]!, true); } },
  { name: "Group head (members not readable)", config: { type: "custom:fold-entity-row", head: "group.all_lights", open: true }, entities: { "group.all_lights": { state: "on", attributes: { entity_id: ["light.bed_light"] } } }, locale },
  { name: "No entities", config: { type: "custom:fold-entity-row", head: "light.bed_light", open: true }, entities, locale },
  { name: "No head", config: { type: "custom:fold-entity-row", entities: ["light.bed_light"] }, entities, locale },
]);
