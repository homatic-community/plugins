// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories, type Rendered } from "@homatic/testing";
import { KITCHEN, MA, OFFICE, TV, config, entities, serviceResponses } from "./test/fixtures.ts";

const base = { entities: entities(), serviceResponses, locale: { language: "en", uses24h: true } };
const tap = (...labels: string[]) => async (r: Rendered) => {
  for (const l of labels) await r.press(r.findAll("Pressable").filter((b) => b.props.accessibilityLabel === l).at(0)!);
};

export default defineStories([
  { name: "Default", config, ...base },
  { name: "Single player", config: { ...config, entities: [KITCHEN], display_timestamps: true }, ...base },
  { name: "Idle player", config: { ...config, entities: [TV], idle_image: "/local/idle.png" }, ...base },
  { name: "Modern controls", config: { ...config, entities: [KITCHEN], control_layout: "modern", swap_pause_for_stop: true, details_alignment: "center" }, ...base },
  { name: "Stepper volume", config: { ...config, entities: [{ entity_id: KITCHEN, entity_volume_mode: "stepper", entity_volume_step: 0.1 }] }, ...base },
  { name: "Hidden volume and controls", config: { ...config, entities: [{ entity_id: KITCHEN, hidden_controls: ["shuffle", "repeat", "power"] }], volume_mode: "hidden" }, ...base },
  { name: "Grouped players", config: { ...config, always_show_quick_group: true }, ...base, entities: entities({ grouped: true }) },
  { name: "Group menu", config, ...base, entities: entities({ grouped: true }), play: async (r: Rendered) => { await r.press(r.find("Pressable", (b) => b.props.accessibilityLabel === "Menu")); await r.press(r.find("Pressable", (b) => b.props.accessibilityLabel === "Group players")); } },
  { name: "Source menu", config: { ...config, entities: [KITCHEN] }, ...base, play: async (r: Rendered) => { await r.press(r.find("Pressable", (b) => b.props.accessibilityLabel === "Menu")); await r.press(r.find("Pressable", (b) => b.props.accessibilityLabel === "Source")); } },
  { name: "Custom actions", config: { ...config, actions: [{ name: "Lamp", icon: "mdi:lamp", service: "light.toggle", service_data: { entity_id: "light.lamp" } }, { name: "Next player", icon: "mdi:skip-next", action: "next_entity" }, { icon: "mdi:skip-next", service: "media_player.media_next_track", placement: "hidden", card_trigger: "double_tap" }] }, ...base },
  { name: "Chips in the menu", config: { ...config, show_chip_row: "in_menu" }, ...base },
  { name: "Mini card", config: { ...config, always_collapsed: "mini", volume_mode: "stepper" }, ...base },
  { name: "Collapse on idle", config: { ...config, entities: [TV], collapse_on_idle: true }, ...base },
  { name: "Tiny", config: { ...config, card_type: "tiny" }, ...base },
  { name: "Tiny with player chips", config: { ...config, card_type: "tiny" }, ...base, play: tap("Players") },
  { name: "Players card", config: { ...config, card_type: "players" }, ...base, entities: entities({ grouped: true }) },
  { name: "Remote card", config: { type: "custom:yet-another-media-player", card_type: "remote", entities: [{ entity_id: TV, remote_entity: "remote.living_room_tv", remote_platform: "androidtv_remote", hidden_remote_buttons: ["menu"] }] }, ...base },
  { name: "Look options", config: { ...config, entities: [KITCHEN], font_color: "#ff9500", details_alignment: "right", alternate_progress_bar: true, background_image: "/local/bg.png", artwork_object_fit: "contain" }, ...base },
  { name: "Templates tiny and crisp_clean", config: { ...config, template: "crisp_clean" }, ...base },
  { name: "Search card", config: { ...config, entities: [{ entity_id: KITCHEN, music_assistant_entity: MA }], card_type: "search" }, ...base, play: async (r: Rendered) => { await r.type(r.find("TextField"), "dusk", { submit: true }); } },
  { name: "Search cards view", config: { ...config, entities: [{ entity_id: KITCHEN, music_assistant_entity: MA, hidden_filter_chips: ["radio", "audiobook"] }], card_type: "search", search_view: "card", search_card_columns: 3, default_search_filter: "all" }, ...base, play: async (r: Rendered) => { await r.type(r.find("TextField"), "dusk", { submit: true }); } },
  { name: "Search in the menu", config: { ...config, entities: [{ entity_id: KITCHEN, music_assistant_entity: MA }] }, ...base, play: async (r: Rendered) => { await r.press(r.find("Pressable", (b) => b.props.accessibilityLabel === "Menu")); await r.press(r.find("Pressable", (b) => b.props.accessibilityLabel === "Search")); await r.type(r.find("TextField"), "dusk", { submit: true }); } },
  { name: "Search failed", config: { ...config, entities: [{ entity_id: KITCHEN, music_assistant_entity: MA }], card_type: "search" }, ...base, serviceResponses: undefined, play: async (r: Rendered) => { await r.type(r.find("TextField"), "dusk", { submit: true }); } },
  { name: "Up next card (not available)", config: { ...config, card_type: "up_next" }, ...base },
  { name: "Hungarian", config, ...base, locale: { language: "hu", uses24h: true } },
  { name: "Service error", config, ...base, serviceError: "EFAILED", play: tap("Pause") },
  { name: "Player unavailable", config: { ...config, entities: [KITCHEN] }, ...base, entities: entities({ unavailable: true }) },
  { name: "Missing entities option", config: { type: "custom:yet-another-media-player" }, ...base },
  { name: "Unknown player", config: { ...config, entities: ["media_player.nope"] }, ...base },
  { name: "Other player", config: { ...config, entities: [OFFICE] }, ...base },
]);
