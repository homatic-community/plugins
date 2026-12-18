// Storybook scenarios (`npm run storybook`): one per option, kind of colour and error state.
import { defineStories } from "@homatic/testing";
import { colors, entities } from "./test/fixtures.ts";

const card = (c: Record<string, unknown>) => ({ type: "custom:rgb-light-card", entity: "light.example", colors, ...c });
const locale = { language: "en", uses24h: true };
const base = { entities, locale };

export default defineStories([
  { name: "Colours with labels", config: card({}), ...base },
  { name: "Tapped colour", config: card({}), ...base, play: async (r) => { await r.press(r.findAll("Pressable")[0]!); } },
  { name: "Tile feature", config: { type: "custom:rgb-light-card-feature", entity: "light.example", colors }, ...base },
  { name: "Without card entity", config: { type: "custom:rgb-light-card", colors: [{ entity_id: "light.other", rgb_color: [234, 136, 140] }, { entity_id: "light.example", rgb_color: [136, 198, 237] }] }, ...base },
  { name: "Every kind of colour", config: card({ colors: [
    { rgb_color: [255, 0, 0] }, { rgbw_color: [0, 255, 0, 10] }, { rgbww_color: [0, 0, 255, 10, 10] }, { hs_color: [40, 90] }, { xy_color: [0.3, 0.3] },
    { color_temp_kelvin: 2200 }, { color_temp_kelvin: 6500 }, { color_name: "tomato" }, { brightness: 120 }, { brightness_pct: 60 }, {},
  ] }), ...base },
  { name: "icon_color: CSS values", config: card({ colors: [{ icon_color: "gold" }, { icon_color: "#FBB48C" }, { icon_color: "rgba(42, 204, 77, 0.5)" }, { icon_color: "linear-gradient(15deg, #0250c5, #d43f8d)" }, { icon_color: "center/120% url('x.png')" }] }), ...base },
  { name: "Actions: scene, script and notification", config: { type: "custom:rgb-light-card", colors: [
    { type: "action", action: "scene.turn_on", data: { entity_id: "scene.romantic" }, icon_color: "#f1a5cb", label: "Scene" },
    { type: "action", action: "script.turn_on", data: { entity_id: "script.night_mode" }, icon_color: "#90b2ec", label: "Script" },
    { type: "action", action: "notify.mobile_app_pixel_8", data: { title: "Hey", message: "Hi" }, icon_color: "#77e28a", label: "Notify" },
  ] }, ...base },
  { name: "Old config keys", config: { type: "custom:rgb-light-card", colors: [{ type: "call-service", service: "scene.turn_on", service_data: { entity_id: "scene.romantic" }, icon_color: "#f1a5cb" }] }, ...base },
  { name: "size and label_size", config: card({ size: 44, label_size: 16 }), ...base },
  { name: "justify: right", config: card({ justify: "right" }), ...base },
  { name: "justify: center", config: card({ justify: "center" }), ...base },
  { name: "justify: between", config: card({ justify: "between" }), ...base },
  { name: "justify: around", config: card({ justify: "around" }), ...base },
  { name: "Wrapping rows", config: card({ colors: Array.from({ length: 14 }, (_, i) => ({ hs_color: [i * 25, 80], label: `C${i + 1}` })) }), ...base },
  { name: "Narrow card", config: card({ justify: "between" }), ...base, layout: { width: 200 } },
  { name: "hide_when_off: on", config: card({ hide_when_off: true }), ...base },
  { name: "hide_when_off: off", config: card({ hide_when_off: true, entity: "light.off" }), ...base },
  { name: "Hungarian error", config: { type: "custom:rgb-light-card", entity: "light.example" }, ...base, locale: { language: "hu", uses24h: true } },
  { name: "Service error", config: card({}), ...base, serviceError: "EFAILED", play: async (r) => { await r.press(r.findAll("Pressable")[0]!); } },
  { name: "Unavailable light", config: card({ entity: "light.gone" }), ...base },
  { name: "Not a light", config: card({ entity: "switch.plug" }), ...base },
  { name: "No colors", config: { type: "custom:rgb-light-card", entity: "light.example" }, ...base },
  { name: "Invalid colour type", config: card({ colors: [{ type: "weird" }] }), ...base },
]);
