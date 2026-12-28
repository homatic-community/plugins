// Storybook scenarios (`npm run storybook`): one per documented option group and error state.
import { defineStories } from "@homatic/testing";

const entities = {
  "media_player.kitchen": { state: "idle", attributes: { friendly_name: "Kitchen", volume_level: 0.4, is_volume_muted: false } },
  "media_player.living": { state: "playing", attributes: { friendly_name: "Living room", volume_level: 0.2, media_content_id: "http://a/jazz" } },
  "media_player.patio": { state: "off", attributes: { friendly_name: "Patio" } },
};
const links = [{ name: "Radio Swiss Jazz", url: "http://a/jazz" }, { name: "Calm Radio", url: "http://a/calm" }, { name: "SWR 1", url: "http://a/swr", media_content_type: "audio/mpeg" }];
const config = { type: "custom:radio-picker-card", title: "Radio", entities: ["media_player.kitchen", "media_player.living"], links };
const base = { entities: entities as never };

export default defineStories([
  { name: "Default (playing speaker selected)", config, ...base },
  { name: "Renamed speaker tab", config: { ...config, entities: [{ entity: "media_player.kitchen", name: "Cook" }, "media_player.living"] }, ...base },
  { name: "No volume, mute, stop", config: { ...config, show_volume: false, show_mute: false, show_stop: false }, ...base },
  { name: "Single speaker", config: { ...config, entities: ["media_player.kitchen"] }, ...base },
  { name: "Speaker without volume and unknown one", config: { ...config, entities: ["media_player.patio", "media_player.ghost"] }, ...base },
  { name: "Magyar", config, ...base, locale: { language: "hu", uses24h: true } },
  { name: "Speakers not found", config, entities: {} },
  { name: "No stations", config: { ...config, links: [] }, ...base },
]);
