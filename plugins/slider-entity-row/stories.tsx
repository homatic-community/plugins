// Storybook scenarios (`npm run storybook`): one per documented option, domain and error state.
// CI renders every story (registry/test/stories.test.tsx).
import { defineStories } from "@homatic/testing";
import { entities } from "./test/fixtures.ts";

const row = (c: Record<string, unknown>) => ({ type: "custom:slider-entity-row", ...c });
const locale = { language: "en", uses24h: true };
const slide = (v: number) => async (r: import("@homatic/testing").Rendered) => { await r.slide(r.find("Slider"), v); };

export default defineStories([
  { name: "Light brightness", config: row({ entity: "light.bed_light" }), entities, locale },
  { name: "Hungarian", config: row({ entity: "light.ceiling_lights", name: "Mennyezet" }), entities, locale: { language: "hu", uses24h: true } },
  { name: "Dragged to 75", config: row({ entity: "light.bed_light" }), entities, locale, play: slide(75) },
  { name: "Light off", config: row({ entity: "light.ceiling_lights" }), entities, locale },
  { name: "Light: color_temp", config: row({ entity: "light.temp_lamp", attribute: "color_temp" }), entities, locale },
  { name: "Light: brightness (0-255)", config: row({ entity: "light.bed_light", attribute: "brightness" }), entities, locale },
  { name: "Light: hue and saturation", config: row({ entity: "light.color_lamp", attribute: "hue", colorize: true }), entities, locale },
  { name: "Light: red, green, blue", config: row({ entity: "light.color_lamp", attribute: "red", colorize: true }), entities, locale },
  { name: "Light: effect", config: row({ entity: "light.color_lamp", attribute: "effect" }), entities, locale },
  { name: "Media player volume", config: row({ entity: "media_player.tv", toggle: true }), entities, locale },
  { name: "Media player muted", config: row({ entity: "media_player.muted", toggle: true }), entities, locale },
  { name: "Climate", config: row({ entity: "climate.living_room" }), entities, locale },
  { name: "Cover position", config: row({ entity: "cover.blinds" }), entities, locale },
  { name: "Cover tilt with buttons", config: row({ entity: "cover.blinds", attribute: "tilt", toggle: true }), entities, locale },
  { name: "Fan", config: row({ entity: "fan.bedroom", toggle: true }), entities, locale },
  { name: "Humidifier and water heater", config: row({ entity: "humidifier.air" }), entities, locale },
  { name: "input_number (slider)", config: row({ entity: "input_number.volume" }), entities, locale },
  { name: "input_number (box): no slider", config: row({ entity: "input_number.box" }), entities, locale },
  { name: "number", config: row({ entity: "number.offset" }), entities, locale },
  { name: "input_select", config: row({ entity: "input_select.mode" }), entities, locale },
  { name: "Timer", config: row({ entity: "timer.pasta" }), entities, locale },
  { name: "min, max, step", config: row({ entity: "climate.living_room", min: 15, max: 25, step: 0.5 }), entities, locale },
  { name: "toggle", config: row({ entity: "light.bed_light", toggle: true }), entities, locale },
  { name: "hide_state", config: row({ entity: "light.bed_light", hide_state: true }), entities, locale },
  { name: "hide_when_off", config: row({ entity: "light.ceiling_lights", hide_when_off: true }), entities, locale },
  { name: "grow", config: row({ entity: "light.bed_light", grow: true }), entities, locale },
  { name: "full_row", config: row({ entity: "light.bed_light", full_row: true }), entities, locale },
  { name: "full_row with show_icon", config: row({ entity: "light.bed_light", full_row: true, show_icon: true }), entities, locale },
  { name: "name and icon", config: row({ entity: "light.bed_light", name: "Reading lamp", icon: "mdi:lamp" }), entities, locale },
  { name: "tap_action", config: row({ entity: "light.bed_light", tap_action: { action: "toggle" } }), entities, locale },
  { name: "secondary_info", config: row({ entity: "light.bed_light", secondary_info: "brightness" }), entities, locale },
  { name: "hold_action and double_tap_action", config: row({ entity: "light.bed_light", tap_action: { action: "more-info" }, hold_action: { action: "toggle" }, double_tap_action: { action: "none" } }), entities, locale },
  { name: "state_color", config: row({ entity: "light.bed_light", state_color: true }), entities, locale },
  { name: "Narrow row hides the state", config: row({ entity: "light.bed_light" }), entities, locale, layout: { width: 300 } },
  { name: "Narrow row, hide_state: false", config: row({ entity: "light.bed_light", hide_state: false }), entities, locale, layout: { width: 300 } },
  { name: "dir (no effect)", config: row({ entity: "light.bed_light", dir: "rtl" }), entities, locale },
  { name: "Unavailable entity", config: row({ entity: "light.bed_light" }), entities: { ...entities, "light.bed_light": { state: "unavailable", attributes: { friendly_name: "Bed light" } } }, locale },
  { name: "Service error", config: row({ entity: "light.bed_light" }), entities, locale, serviceError: "EFAILED", play: slide(20) },
  { name: "Unsupported domain", config: row({ entity: "sensor.temperature" }), entities, locale },
  { name: "Entity not found", config: row({ entity: "light.gone" }), entities, locale },
  { name: "Removed attribute", config: row({ entity: "light.bed_light", attribute: "color_temp_mired" }), entities, locale },
  { name: "No entity", config: row({}), entities, locale },
]);
