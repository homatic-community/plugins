// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories, type Rendered } from "@homatic/testing";
import { apple, entities, fire, roku, shield } from "./test/fixtures.ts";

const base = { entities: entities(), locale: { language: "en", uses24h: true } };

export default defineStories([
  { name: "Fire TV", config: fire, ...base },
  { name: "Fire TV off", config: fire, ...base, entities: entities({ state: "off" }) },
  { name: "Shield with Android TV Remote", config: shield, ...base },
  { name: "Chromecast with media controls", config: { ...shield, device_family: "chromecast", show_media_controls: true }, ...base },
  { name: "Apple TV", config: apple, ...base },
  { name: "Roku", config: roku, ...base },
  { name: "Many launchers", config: { ...fire, app_launch_5: "spotify", app_launch_6: "plex", app_launch_7: "kodi", app_launch_8: "twitch", app_launch_9: "function-mute" }, ...base },
  { name: "Custom launchers", config: { ...fire, app_launch_1: "customlauncher Red Lamp", app_launch_2: "customlauncher Flash", app_launch_3: "", app_launch_4: "", custom_launchers: [
    { friendly_name: "Red Lamp", label: "Lamp", icon: "mdi:lamp", color: "#ffffff", background: "#d32f2f", action: "light.toggle", target: { entity_id: "light.bedroom_lamp" }, data: { color_name: "red" } },
    { friendly_name: "Flash", label: "FLASH", script: "flashthelablight" },
  ] }, ...base },
  { name: "Button overrides", config: { ...fire, button_overrides: { "volume-up-button": { action: "light.toggle", target: { entity_id: "light.bedroom_lamp" } }, "power-button": { hidden: true }, "mute-button": { script: "receiver_mute_script" }, "keyboard-button": {} } }, ...base },
  { name: "Script override note", config: { ...fire, button_overrides: { "mute-button": { script: "receiver_mute_script" } } }, ...base,
    play: async (r: Rendered) => { await r.press(r.find("Pressable", (b) => b.props.accessibilityLabel === "Mute")); } },
  { name: "Name on top, scaled", config: { ...fire, visible_name_text: "Game Room", name_position: "top", visible_name_text_color: "#ff9500", scale: 85 }, ...base },
  { name: "Skin without frames", config: { ...fire, useCustomSkin: true, skin: "#1c2b44", hide_button_group_frame: true, hide_button_highlights: true, show_version_number: true }, ...base },
  { name: "Theme background", config: { ...fire, use_theme_background: true }, ...base },
  { name: "Keyboard", config: { ...fire, button_overrides: { "keyboard-button": {} } }, ...base, play: async (r: Rendered) => { await r.press(r.find("Pressable", (b) => b.props.accessibilityLabel === "Keyboard")); } },
  { name: "No device (overrides only)", config: { type: "custom:firemote-card", entity: "none", device_family: "none", button_overrides: { "home-button": { action: "light.toggle", target: { entity_id: "light.bedroom_lamp" } } } }, ...base },
  { name: "Hungarian", config: fire, ...base, locale: { language: "hu", uses24h: true } },
  { name: "Service error", config: fire, ...base, serviceError: "EFAILED", play: async (r: Rendered) => { await r.press(r.find("Pressable", (b) => b.props.accessibilityLabel === "Up")); } },
  { name: "Device unavailable", config: fire, ...base, entities: entities({ unavailable: true }) },
  { name: "Missing entity option", config: { type: "custom:firemote-card" }, ...base },
  { name: "Unknown device family", config: { ...fire, device_family: "samsung" }, ...base },
  { name: "Missing remote entity", config: { ...apple, apple_tv_remote_entity: undefined as never }, ...base },
]);
