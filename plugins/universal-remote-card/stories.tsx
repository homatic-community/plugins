// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories, type Rendered } from "@homatic/testing";
import { androidtv, entities, roku, templates, webos } from "./test/fixtures.ts";

const base = { entities: entities(), templates, locale: { language: "en", uses24h: true } };
const tap = (label: string) => async (r: Rendered) => { await r.press(r.find("Pressable", (b) => b.props.accessibilityLabel === label)); };

export default defineStories([
  { name: "Android TV default layout", config: androidtv, ...base },
  { name: "Roku", config: { ...roku, rows: [["power", "home", "back"], ["circlepad"], ["rewind", "play", "fast_forward"], ["netflix", "youtube", "disney"], ["volume_buttons", "slider"]] }, ...base },
  { name: "LG webOS", config: { ...webos, rows: [["power", "input", "menu"], [["volume_buttons"], ["navigation_buttons"]], ["channel_up", "channel_down"], ["back", "home", "info"], ["red", "green", "yellow", "blue"]] }, ...base },
  { name: "Own layout with columns", config: { ...androidtv, rows: [["home", "back"], [["volume_up", "volume_down"], ["dpad"], ["channel_up", "channel_down"]], ["numpad"], ["n0"]] }, ...base },
  { name: "Dial pad and apps", config: { ...androidtv, rows: [["dialpad"], ["netflix", "youtube", "spotify", "plex"]] }, ...base },
  { name: "Clickwheel", config: { ...androidtv, rows: [["clickwheel"]] }, ...base },
  { name: "Touchpad", config: { ...androidtv, title: "Touchpad", rows: [["touchpad"], ["back", "home"]] }, ...base },
  { name: "Custom buttons", config: { ...androidtv, rows: [["lamp", "temp"]], custom_actions: [
    { name: "lamp", icon: "mdi:lamp", label: "Lamp", entity_id: "light.lamp", styles: "color: #ffd60a;", tap_action: { action: "perform-action", perform_action: "light.toggle", target: { entity_id: "light.lamp" } }, hold_action: { action: "more-info" } },
    { name: "temp", icon: "mdi:thermometer", label: "Temp", entity_id: "sensor.temp", unit_of_measurement: "°C", tap_action: { action: "more-info" } },
  ] }, ...base },
  { name: "Custom slider", config: { ...androidtv, rows: [["bright"]], custom_actions: [{ name: "bright", type: "slider", entity_id: "light.lamp", value_attribute: "brightness", range: [0, 255], step: 5, icon: "mdi:brightness-6", label: "Lamp", tap_action: { action: "perform-action", perform_action: "light.turn_on", target: { entity_id: "light.lamp" }, data: { brightness: "{{ value | int }}" } } }] }, ...base },
  { name: "Templates", config: { ...androidtv, rows: [["t"]], custom_actions: [{ name: "t", label: "{{ 'Hello' }}", icon: "mdi:home", tap_action: { action: "none" } }] }, ...base },
  { name: "Keyboard dialog", config: { ...roku, rows: [["kb"]], custom_actions: [{ name: "kb", icon: "mdi:keyboard", tap_action: { action: "keyboard" } }] }, ...base, play: tap("kb") },
  { name: "Unsupported action", config: { ...androidtv, rows: [["web"]], custom_actions: [{ name: "web", label: "Web", tap_action: { action: "url", url_path: "https://example.test" } }] }, ...base, play: tap("Web") },
  { name: "Hungarian", config: androidtv, ...base, locale: { language: "hu", uses24h: true } },
  { name: "Service error", config: androidtv, ...base, serviceError: "EFAILED", play: tap("power") },
  { name: "Unavailable remote", config: androidtv, ...base, entities: entities({ unavailable: true }) },
  { name: "Missing ids", config: { type: "custom:universal-remote-card" }, ...base },
  { name: "Unknown platform", config: { ...androidtv, platform: "Atari" }, ...base },
]);
