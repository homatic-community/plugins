import { mock } from "@homatic/testing";

export const KITCHEN = "media_player.kitchen"; export const OFFICE = "media_player.office"; export const TV = "media_player.living_room_tv";
export const MA = "media_player.ma_kitchen";
export const config = { type: "custom:yet-another-media-player", entities: [{ entity_id: KITCHEN, name: "Kitchen" }, { entity_id: OFFICE, name: "Office" }] };

export const entities = (o: { state?: "playing" | "paused" | "off" | "idle"; unavailable?: boolean; grouped?: boolean } = {}) => mock.entities(
  mock.mediaPlayer(KITCHEN, { name: "Kitchen", playback: o.state ?? "playing", unavailable: o.unavailable, title: "Evening Tune", artist: "The Duo", album: "Dusk", volume: 0.4, source: "Radio", source_list: ["Radio", "TV", "Line in"], attributes: { group_members: o.grouped ? [KITCHEN, OFFICE] : [KITCHEN] } }),
  mock.mediaPlayer(OFFICE, { name: "Office", playback: "paused", title: "Quiet Hours", artist: "Solo", volume: 0.2, attributes: { group_members: o.grouped ? [KITCHEN, OFFICE] : [OFFICE] } }),
  mock.mediaPlayer(MA, { name: "MA Kitchen", playback: "idle", attributes: { supported_features: 4194304 + 16384 + 1 } }),
  mock.mediaPlayer(TV, { name: "TV", playback: "off", volume: 0.1 }),
  mock.switch("remote.living_room_tv", true), mock.switch("remote.other", true),
  mock.switch("input_text.helper", false), mock.light("light.lamp"),
);

export const RESULTS = [
  { title: "Dusk", media_class: "album", media_content_id: "ma://album/1", media_content_type: "album", can_play: true },
  { title: "Evening Tune", media_class: "track", media_content_id: "ma://track/2", media_content_type: "track", can_play: true, media_artist: "The Duo" },
  { title: "The Duo", media_class: "artist", media_content_id: "ma://artist/3", media_content_type: "artist", can_play: true },
  { title: "Folder", media_class: "directory", can_play: false },
];
export const serviceResponses = { "media_player.search_media": { [MA]: { result: RESULTS }, [KITCHEN]: { result: RESULTS } } };
