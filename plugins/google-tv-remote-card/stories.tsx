// Storybook scenarios (`npm run storybook`): one per documented option group and error state.
import { defineStories } from "@homatic/testing";

const entities = {
  "media_player.tv": { state: "playing", attributes: { friendly_name: "Living room TV", app_name: "YouTube", volume_level: 0.3 } },
  "remote.tv": { state: "on", attributes: {} },
  "media_player.shield": { state: "off", attributes: { friendly_name: "Shield" } },
  "remote.shield": { state: "on", attributes: {} },
};
const config = { type: "custom:google-tv-remote-card", entity: "media_player.tv", remote_entity: "remote.tv" };
const base = { entities: entities as never };

export default defineStories([
  { name: "Default layout", config, ...base },
  { name: "Gesture pad with corners and toggle", config: { ...config, rows: [{ dpad: { style: "gesture", toggle: true, top_left: "back", top_right: "home" } }, "media"] }, ...base },
  { name: "Volume slider", config: { ...config, rows: [["power", "source", "home", "back", "menu"], { volume: "slider" }, "media"] }, ...base },
  { name: "Custom buttons", config: { ...config, rows: [{ buttons: ["channel_down", { icon: "mdi:movie-open", name: "Movie", service: "script.movie_mode" }, "channel_up"] }] }, ...base },
  { name: "Apps, built-in and custom", config: { ...config, rows: [{ apps: ["netflix", "plex", "spotify", { name: "Kodi", activity: "org.xbmc.kodi", color: "#17b2e7" }] }] }, ...base },
  { name: "Apps left-aligned", config: { ...config, rows: [{ apps: ["netflix", "youtube"], center: false }] }, ...base },
  { name: "Keyboard", config: { ...config, rows: [["power", "home", "keyboard", "keyboard_live"]] }, ...base },
  { name: "Device tabs", config: { type: "custom:google-tv-remote-card", entities: [{ entity: "media_player.tv", name: "Living room", icon: "mdi:television", remote_entity: "remote.tv" }, { entity: "media_player.shield", name: "Shield", icon: "mdi:play-box-outline", remote_entity: "remote.shield" }], rows: [["power", "home", "back"], "dpad"] }, ...base },
  { name: "No header, TV off", config: { ...config, show_header: false }, entities: { ...entities, "media_player.tv": { state: "off", attributes: { friendly_name: "Living room TV" } } } as never },
  { name: "Magyar", config, ...base, locale: { language: "hu", uses24h: true } },
  { name: "Player not found", config, entities: {} },
  { name: "No entity", config: { type: "custom:google-tv-remote-card" }, entities: {} },
]);
