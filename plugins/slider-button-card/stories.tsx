// Storybook scenarios (`npm run storybook`): one per documented option, domain and error state.
import { defineStories } from "@homatic/testing";
import type { Rendered } from "@homatic/testing";
import { areas, entities, floors } from "./test/fixtures.ts";

const card = (c: Record<string, unknown>) => ({ type: "custom:slider-button-card", ...c });
const locale = { language: "en", uses24h: true };
const base = { entities, areas, floors, locale };
const slide = (v: number) => async (r: Rendered) => { await r.slide(r.find("Slider"), v); };

export default defineStories([
  { name: "Light", config: card({ entity: "light.couch" }), ...base },
  { name: "Hungarian", config: card({ entity: "climate.airco", name: "Légkondi" }), ...base, locale: { language: "hu", uses24h: true } },
  { name: "Dragged to 80", config: card({ entity: "light.dimmer" }), ...base, play: slide(80) },
  { name: "Light off", config: card({ entity: "light.off" }), ...base },
  { name: "Light: color_temp", config: card({ entity: "light.couch", slider: { attribute: "color_temp" } }), ...base },
  { name: "Light: hue", config: card({ entity: "light.couch", slider: { attribute: "hue" } }), ...base },
  { name: "Light: saturation", config: card({ entity: "light.couch", slider: { attribute: "saturation" } }), ...base },
  { name: "Light: brightness (0-255)", config: card({ entity: "light.dimmer", slider: { attribute: "brightness" } }), ...base },
  { name: "Light: on/off only", config: card({ entity: "light.plain" }), ...base },
  { name: "Switch (toggle on click)", config: card({ entity: "switch.socket" }), ...base },
  { name: "Switch off", config: card({ entity: "switch.off" }), ...base },
  { name: "Switch with a slider", config: card({ entity: "switch.socket", slider: { toggle_on_click: false } }), ...base },
  { name: "Fan", config: card({ entity: "fan.living", name: "Fan" }), ...base },
  { name: "Fan without speeds", config: card({ entity: "fan.plain" }), ...base },
  { name: "Cover", config: card({ entity: "cover.living", name: "Cover", action_button: { mode: "custom", icon: "mdi:swap-vertical" } }), ...base },
  { name: "Cover: tilt", config: card({ entity: "cover.living", slider: { attribute: "tilt" } }), ...base },
  { name: "Cover: left to right", config: card({ entity: "cover.living", slider: { direction: "left-right", invert: false } }), ...base },
  { name: "Cover without position", config: card({ entity: "cover.simple" }), ...base },
  { name: "Media player", config: card({ entity: "media_player.spotify", action_button: { mode: "custom", icon: "mdi:play-pause", tap_action: { action: "call-service", service: "media_player.toggle", service_data: { entity_id: "media_player.spotify" } } } }), ...base },
  { name: "Media player muted", config: card({ entity: "media_player.muted" }), ...base },
  { name: "Climate", config: card({ entity: "climate.airco", name: "Airco" }), ...base },
  { name: "input_boolean and automation", config: card({ entity: "automation.night" }), ...base },
  { name: "input_number", config: card({ entity: "input_number.volume" }), ...base },
  { name: "number", config: card({ entity: "number.offset" }), ...base },
  { name: "slider.min, max, step", config: card({ entity: "input_number.volume", slider: { min: 10, max: 60, step: 10 } }), ...base },
  { name: "slider.direction right-left", config: card({ entity: "light.dimmer", slider: { direction: "right-left" } }), ...base },
  { name: "slider.direction bottom-top", config: card({ entity: "light.dimmer", slider: { direction: "bottom-top" } }), ...base },
  { name: "slider.background solid", config: card({ entity: "light.couch", slider: { background: "solid" } }), ...base },
  { name: "slider.use_state_color off", config: card({ entity: "light.couch", slider: { use_state_color: false } }), ...base },
  { name: "slider.invert", config: card({ entity: "light.dimmer", slider: { invert: true } }), ...base },
  { name: "slider.show_track, use_percentage_bg_opacity (no effect)", config: card({ entity: "light.dimmer", slider: { show_track: true, use_percentage_bg_opacity: true } }), ...base },
  { name: "slider.force_square", config: card({ entity: "light.dimmer", slider: { force_square: true } }), ...base },
  { name: "slider.force_square, vertical", config: card({ entity: "cover.living", slider: { force_square: true } }), ...base },
  { name: "name as parts", config: card({ entity: "light.couch", name: [{ type: "area" }, { type: "text", text: "ceiling" }] }), ...base },
  { name: "show_name off", config: card({ entity: "light.dimmer", show_name: false }), ...base },
  { name: "show_state off", config: card({ entity: "light.dimmer", show_state: false }), ...base },
  { name: "show_attribute", config: card({ entity: "light.dimmer", show_attribute: true, attribute: "color_mode" }), ...base },
  { name: "compact", config: card({ entity: "light.couch", compact: true }), ...base },
  { name: "compact, no icon, no action", config: card({ entity: "light.couch", compact: true, icon: { show: false }, action_button: { show: false } }), ...base },
  { name: "icon override and tap action", config: card({ entity: "light.dimmer", icon: { icon: "mdi:lamp", use_state_color: false, tap_action: { action: "toggle" } } }), ...base },
  { name: "action_button custom: scene", config: card({ entity: "light.dimmer", action_button: { mode: "custom", icon: "mdi:palette", tap_action: { action: "call-service", service: "scene.turn_on", service_data: { entity_id: "scene.test" } } } }), ...base },
  { name: "Narrow card", config: card({ entity: "media_player.spotify", name: "A very long media player name" }), ...base, layout: { width: 170 } },
  { name: "Unavailable", config: card({ entity: "light.gone" }), ...base },
  { name: "Service error", config: card({ entity: "light.dimmer" }), ...base, serviceError: "EFAILED", play: slide(20) },
  { name: "Unsupported domain", config: card({ entity: "sensor.temperature" }), ...base },
  { name: "Lock", config: card({ entity: "lock.front" }), ...base },
  { name: "Entity not found", config: card({ entity: "light.nope" }), ...base },
  { name: "No entity", config: card({}), ...base },
]);
