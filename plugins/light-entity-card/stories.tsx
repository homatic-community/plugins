// Storybook scenarios (`npm run storybook`): one per option, kind of light and error state.
import { defineStories } from "@homatic/testing";
import { entities } from "./test/fixtures.ts";

const card = (c: Record<string, unknown>) => ({ type: "custom:light-entity-card", entity: "light.rgb", ...c });
const locale = { language: "en", uses24h: true };
const areas = [{ area_id: "living", name: "Living room", floor_id: "ground", icon: null, entities: ["light.rgb"] }];
const floors = [{ floor_id: "ground", name: "Ground floor", level: 0, icon: null }];
const base = { entities, locale, areas, floors };

export default defineStories([
  { name: "RGB light", config: card({}), ...base },
  { name: "Brightness dragged", config: card({}), ...base, play: async (r) => { await r.slide(r.find("Slider", (n) => n.props.accessibilityLabel === "Brightness"), 60); } },
  { name: "Colour temperature light", config: card({ entity: "light.ct" }), ...base },
  { name: "Colour temperature in kelvin", config: card({ color_temp_in_kelvin: true }), ...base },
  { name: "Old mired attributes", config: card({ entity: "light.old_ct", show_slider_percent: true }), ...base },
  { name: "RGBW light", config: card({ entity: "light.rgbw" }), ...base },
  { name: "RGBWW light", config: card({ entity: "light.rgbww" }), ...base },
  { name: "WLED: speed and intensity", config: card({ entity: "light.wled" }), ...base },
  { name: "On/off light", config: card({ entity: "light.dumb" }), ...base },
  { name: "Switch", config: card({ entity: "switch.plug" }), ...base },
  { name: "Light off", config: card({ entity: "light.off" }), ...base },
  { name: "persist_features", config: card({ entity: "light.off", persist_features: true }), ...base },
  { name: "force_features", config: card({ entity: "light.dumb", force_features: true }), ...base },
  { name: "Custom effect list", config: card({ effects_list: ["effect1", "effect2", "Pulse"] }), ...base },
  { name: "Effect list from an input_select", config: card({ entity: "light.dumb", effects_list: "input_select.effects" }), ...base },
  { name: "Effects hidden", config: card({ effects_list: false }), ...base },
  { name: "Hidden sliders", config: card({ brightness: false, color_temp: false, white_value: false, warm_white_value: false, speed: false, intensity: false, color_picker: false }), ...base },
  { name: "Percent labels", config: card({ show_slider_percent: true, show_brightness_percent: false }), ...base },
  { name: "Custom icons", config: card({ entity: "light.rgbww", brightness_icon: "lamp", white_icon: "star", warm_white_icon: "fire", temperature_icon: "snowflake" }), ...base },
  { name: "Header: text and icon", config: card({ header: "Desk lamp", show_header_icon: true }), ...base },
  { name: "Header: structured name", config: card({ header: [{ type: "area" }, { type: "text", text: "ceiling" }] }), ...base },
  { name: "hide_header", config: card({ hide_header: true }), ...base },
  { name: "shorten_cards, full_width_sliders, child_card", config: card({ shorten_cards: true, full_width_sliders: true, child_card: true, consolidate_entities: true, group: true }), ...base },
  { name: "transition", config: card({ transition: 2 }), ...base, play: async (r) => { await r.toggle(r.find("Toggle"), false); } },
  { name: "Narrow card", config: card({ show_slider_percent: true, header: "A very long light name for a narrow card" }), ...base, layout: { width: 200 } },
  { name: "Hungarian", config: card({}), ...base, locale: { language: "hu", uses24h: true } },
  { name: "Unavailable", config: card({ entity: "light.gone" }), ...base },
  { name: "Service error", config: card({}), ...base, serviceError: "EFAILED", play: async (r) => { await r.toggle(r.find("Toggle"), false); } },
  { name: "Wrong domain", config: card({ entity: "sensor.temperature" }), ...base },
  { name: "Entity not found", config: card({ entity: "light.nope" }), ...base },
  { name: "No entity", config: { type: "custom:light-entity-card" }, ...base },
]);
