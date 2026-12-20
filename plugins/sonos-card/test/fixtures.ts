import { mock } from "@homatic/testing";

export const config = { type: "custom:sonos-card" };
export const SOURCES = ["Legendary", "Country Rocks", "Morning Jazz", "TV"];
export const SPEAKERS = ["kitchen", "hallway", "bedroom", "living_room"];

export const entities = (o: { unavailable?: boolean; grouped?: boolean } = {}) => {
  const id = (n: string) => `media_player.sonos_${n}`;
  const group = o.grouped === false ? undefined : [id("kitchen"), id("hallway")];
  return mock.entities(
    mock.mediaPlayer(id("kitchen"), { name: "Kitchen", playback: "playing", title: "Legendary Song", artist: "The Band", album: "Greatest", volume: 0.3, source_list: SOURCES, source: "Legendary", unavailable: o.unavailable, attributes: { group_members: group ?? [id("kitchen")], media_playlist: "Morning", queue_position: 1 } }),
    mock.mediaPlayer(id("hallway"), { name: "Hallway", playback: "paused", title: "Legendary Song", volume: 0.2, source_list: SOURCES, attributes: { group_members: group ?? [id("hallway")] } }),
    mock.mediaPlayer(id("bedroom"), { name: "Bedroom", playback: "paused", title: "Quiet Tune", volume: 0.1, attributes: { group_members: [id("bedroom")] } }),
    mock.mediaPlayer(id("living_room"), { name: "Living room", playback: "off", attributes: { group_members: [id("living_room")] } }),
    mock.light("light.not_a_player"),
  );
};

export const QUEUE = [
  { media_title: "Legendary Song", media_artist: "The Band", media_content_id: "x-sonos:1" },
  { media_title: "Second Song", media_artist: "Duo", media_content_id: "x-sonos:2" },
  { media_title: "Third Song", media_artist: "Trio", media_content_id: "x-sonos:3" },
];
export const serviceResponses = { "sonos.get_queue": { "media_player.sonos_kitchen": QUEUE } };
