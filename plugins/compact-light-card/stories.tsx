// Storybook scenarios (`npm run storybook`): one per documented option group and error state.
import { defineStories } from "@homatic/testing";

const config = { type: "custom:compact-light-card", entity: "light.lamp" };
const on = { "light.lamp": { state: "on", attributes: { friendly_name: "Lamp", brightness: 160, rgb_color: [255, 120, 40], supported_color_modes: ["rgb"] } } };
const off = { "light.lamp": { state: "off", attributes: { friendly_name: "Lamp", supported_color_modes: ["rgb"] } } };

export default defineStories([
  { name: "On (light colour)", config, entities: on as never },
  { name: "Off", config, entities: off as never },
  { name: "Primary colour and name", config: { ...config, primary_colour: "#7c4dff", name: "Salt lamp", icon: "mdi:lamp" }, entities: on as never },
  { name: "Icon and card borders", config: { ...config, icon_border: true, card_border: true, card_border_colour: "#e0e0e0" }, entities: on as never },
  { name: "Transparent", config: { ...config, opacity: 0.5 }, entities: on as never },
  { name: "Smart font colour off", config: { ...config, smart_font_colour: false, primary_colour: "#ffee58" }, entities: on as never },
  { name: "Off colours", config: { ...config, off_colours: { background: "#e0e0e0", text: "#555555" } }, entities: off as never },
  { name: "Chevron actions", config: { ...config, chevron_action: { action: "toggle" }, chevron_hold_action: { action: "more-info" } }, entities: on as never },
  { name: "On/off light", config, entities: { "light.lamp": { state: "on", attributes: { friendly_name: "Lamp", supported_color_modes: ["onoff"] } } } as never },
  { name: "Magyar", config, entities: on as never, locale: { language: "hu", uses24h: true } },
  { name: "Unavailable", config, entities: { "light.lamp": "unavailable" } },
  { name: "No entity", config: { type: "custom:compact-light-card" }, entities: {} },
]);
