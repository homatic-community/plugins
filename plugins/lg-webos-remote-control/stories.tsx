// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories, type Rendered } from "@homatic/testing";
import { config, entities } from "./test/fixtures.ts";

const base = { entities: entities(), locale: { language: "en", uses24h: true } };
const tap = (...labels: string[]) => async (r: Rendered) => {
  for (const l of labels) await r.press(r.find("Pressable", (b) => b.props.accessibilityLabel === l));
};

export default defineStories([
  { name: "Remote", config, ...base },
  { name: "Keypad", config, ...base, play: tap("Keypad") },
  { name: "Inputs", config, ...base, play: tap("Inputs") },
  { name: "Sound output", config, ...base, entities: entities({ output: "external_arc" }), play: tap("Sound output") },
  { name: "TV off", config, ...base, entities: entities({ state: "off" }) },
  { name: "Muted", config, ...base, entities: entities({ muted: true }) },
  { name: "Title", config: { ...config, name: "Living room TV", tv_name_color: "orange" }, ...base },
  { name: "Composed title", config: { ...config, name: [{ type: "area" }, { type: "text", text: "-" }, { type: "entity" }] }, ...base },
  { name: "Wake on LAN options", config: { ...config, mac: "00:11:22:33:44:55", broadcast_address: "192.168.20.255", broadcast_port: 9 }, ...base, entities: entities({ state: "off" }) },
  { name: "Own apps", config: { ...config, sources: [{ name: "Netflix", icon: "mdi:netflix" }, { name: "YouTube", icon: "mdi:youtube-tv" }, { name: "Disney+", icon: "disney" }, { name: "HDMI 1", icon: "mdi:video-input-hdmi" }, { name: "Plex", icon: "mdi:plex" }] }, ...base },
  { name: "Colour buttons", config: { ...config, color_buttons: "enable" }, ...base },
  { name: "Receiver volume", config: { ...config, ampli_entity: "media_player.marantz" }, ...base, entities: entities({ output: "external_arc" }) },
  { name: "Own colours and scale", config: { ...config, colors: { buttons: "#2a3b5c", texts: "#ffd60a", background: "#101826", border: "#ffd60a" }, dimensions: { scale: 0.9, border_width: "3px" } }, ...base },
  { name: "Key overrides", config: { ...config, keys: { PLAY: { icon: "mdi:play-circle", style: "color: green;" }, VOLUME_UP: { service: "media_player.volume_up", data: { entity_id: "media_player.soundbar" }, icon: "mdi:volume-plus", style: "color: green;" }, VOLUME_DOWN: { service: "media_player.volume_down", data: { entity_id: "media_player.soundbar" }, icon: "mdi:volume-minus" }, RECORD: { service: "script.movie_mode", icon: "mdi:movie-open", style: "color: orange;" } } }, ...base },
  { name: "Channel pad", config: { ...config, channels: [{ image: "/local/tv_logo/one.png", number: "501" }, { image: "/local/tv_logo/two.png", number: "502" }, { number: "503" }] }, ...base, play: tap("Channels") },
  { name: "Channel pad without channels", config, ...base, play: tap("Channels") },
  { name: "Hungarian", config, ...base, locale: { language: "hu", uses24h: true } },
  { name: "Service error", config, ...base, serviceError: "EFAILED", play: tap("Up") },
  { name: "TV unavailable", config, ...base, entities: entities({ unavailable: true }) },
  { name: "Missing entity option", config: { type: "custom:lg-remote-control" }, ...base },
  { name: "Entity not found", config: { ...config, entity: "media_player.none" }, ...base },
]);
