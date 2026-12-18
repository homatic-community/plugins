// Storybook scenarios (`npm run storybook`): the three cards, one per option and error state.
import { defineStories } from "@homatic/testing";
import { entities } from "./test/fixtures.ts";

const v2 = (c: Record<string, unknown>) => ({ type: "custom:my-slider-v2", entity: "light.bar", ...c });
const v1 = (c: Record<string, unknown>) => ({ type: "custom:my-slider", entity: "light.bar", ...c });
const button = (c: Record<string, unknown>) => ({ type: "custom:my-button", entity: "light.bar", ...c });
const locale = { language: "en", uses24h: true };
const base = { entities, locale };
const drag = (v: number) => async (r: import("@homatic/testing").Rendered) => { await r.slide(r.find("Slider"), v); };

export default defineStories([
  { name: "my-slider-v2: light brightness", config: v2({}), ...base },
  { name: "my-slider-v2: dragged", config: v2({ showValue: true, label: true }), ...base, play: async (r) => { await r.slide(r.find("Slider"), 70, { end: false }); } },
  { name: "my-slider-v2: temperature, hue, saturation, rgb", config: v2({ mode: "temperature", colorTrack: true }), ...base },
  { name: "my-slider-v2: hue picker", config: v2({ mode: "hue", colorTrack: true }), ...base },
  { name: "my-slider-v2: saturation picker", config: v2({ mode: "saturation", colorTrack: true }), ...base },
  { name: "my-slider-v2: rgb picker", config: v2({ mode: "rgb" }), ...base },
  { name: "my-slider-v2: colorFromEntity", config: v2({ colorFromEntity: true }), ...base },
  { name: "my-slider-v2: vertical, flipped, inverse", config: v2({ vertical: true, flipped: true }), ...base },
  { name: "my-slider-v2: inverse", config: v2({ inverse: true, styles: { card: [{ height: "50px" }] } }), ...base },
  { name: "my-slider-v2: cover", config: v2({ entity: "cover.blind" }), ...base },
  { name: "my-slider-v2: cover tilt", config: v2({ entity: "cover.blind", mode: "tilt" }), ...base },
  { name: "my-slider-v2: input_number with markers", config: v2({ entity: "input_number.eq", markers: [{ value: -6 }, { value: 0 }, { value: 6 }], label: true }), ...base },
  { name: "my-slider-v2: showMin", config: v2({ entity: "input_number.temp", showMin: true }), ...base },
  { name: "my-slider-v2: sliderMin, min, max, step", config: v2({ entity: "number.offset", sliderMin: 20, min: -2, max: 4, step: 0.5 }), ...base },
  { name: "my-slider-v2: media player volume", config: v2({ entity: "media_player.office" }), ...base },
  { name: "my-slider-v2: seekbar", config: v2({ entity: "media_player.office", mode: "seekbar" }), ...base },
  { name: "my-slider-v2: fan with presetMode", config: v2({ entity: "fan.purifier", presetMode: "Favorite" }), ...base },
  { name: "my-slider-v2: humidifier attribute", config: v2({ entity: "humidifier.bedroom", attribute: "humidity" }), ...base },
  { name: "my-slider-v2: switch (slide to toggle)", config: v2({ entity: "switch.pc", allowTapping: false }), ...base },
  { name: "my-slider-v2: script (slide to run)", config: v2({ entity: "script.all_off", maxThreshold: 95 }), ...base },
  { name: "my-slider-v2: intermediate", config: v2({ intermediate: true, intermediateInterval: 200 }), ...base },
  { name: "my-slider-v2: label with a JavaScript template (not run)", config: v2({ label: '[[[ return entity.state + " %" ]]]' }), ...base },
  { name: "my-slider-v2: unavailable", config: v2({ entity: "light.gone" }), ...base },
  { name: "my-slider-v2: service error", config: v2({}), ...base, serviceError: "EFAILED", play: drag(20) },
  { name: "my-slider-v2: mode not available", config: v2({ entity: "light.dumb", mode: "hue" }), ...base },
  { name: "my-slider-v2: unsupported attribute", config: v2({ attribute: "effect_speed" }), ...base },
  { name: "my-slider-v2: lock", config: v2({ entity: "lock.front" }), ...base },
  { name: "my-slider-v2: unsupported domain", config: v2({ entity: "sensor.temperature" }), ...base },
  { name: "my-slider-v2: entity not found", config: v2({ entity: "light.nope" }), ...base },
  { name: "my-slider-v2: no entity", config: { type: "custom:my-slider-v2" }, ...base },
  { name: "my-slider-v2: Hungarian", config: v2({ entity: "lock.front" }), ...base, locale: { language: "hu", uses24h: true } },
  { name: "my-slider: brightness", config: v1({}), ...base },
  { name: "my-slider: warmth, colours, height", config: v1({ function: "Warmth", height: "30px", mainSliderColor: "green", secondarySliderColor: "red", thumbColor: "black" }), ...base },
  { name: "my-slider: input_number with step", config: v1({ entity: "input_number.eq", step: "3", minSet: -6, maxSet: 6 }), ...base },
  { name: "my-slider: cover and media player", config: v1({ entity: "cover.blind", minBar: 10, maxBar: 90 }), ...base },
  { name: "my-button: light", config: button({ label: "Room", icon: "mdi:wall-sconce-flat" }), ...base },
  { name: "my-button: label, stats and buttons", config: button({ label: { text: "Front", extra: "Smaller label under" }, stats: { text: "custom text" }, buttons: { show: true, button0: { text: "B1", icon: "mdi:power", tap_action: { action: "toggle" } }, button1: { text: "B2", icon: "mdi:information", tap_action: { action: "more-info" } } } }), ...base },
  { name: "my-button: vertical buttons", config: button({ buttons: { show: true, vertical: true, button0: { text: "On", icon: "mdi:power" }, button1: { text: "Info", icon: "mdi:information", tap_action: { action: "more-info" } } } }), ...base },
  { name: "my-button: switch with a slider", config: button({ entity: "switch.pc", label: "PC", slider: { show: true }, tap_action: { action: "more-info" } }), ...base },
  { name: "my-button: media player with seekbar", config: button({ entity: "media_player.office", label: "Speaker", seekbar: { show: true } }), ...base },
  { name: "my-button: cover", config: button({ entity: "cover.blind", label: "Blind", slider: { show: true, vertical: false } }), ...base },
  { name: "my-button: icon hidden, actions", config: button({ icon: { show: false }, tap_action: { action: "navigate", navigation_path: "/lovelace/0" }, hold_action: { action: "toggle" } }), ...base },
  { name: "my-button: lock and camera (sensitive)", config: button({ entity: "lock.front", camera: "camera.front_door_cam" }), ...base },
  { name: "my-button: unavailable", config: button({ entity: "light.gone" }), ...base },
  { name: "my-button: narrow", config: button({ label: "A long button label for a narrow card", stats: { text: "50%" } }), ...base, layout: { width: 180 } },
]);
