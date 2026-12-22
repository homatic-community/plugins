import { mock } from "@homatic/testing";

export const config = { type: "custom:lg-remote-control", entity: "media_player.lg_tv" };
export const SOURCES = ["HDMI 1", "HDMI 2", "Netflix", "YouTube"];

export const entities = (o: { state?: "on" | "off"; unavailable?: boolean; output?: string; muted?: boolean; ampOn?: boolean } = {}) => mock.entities(
  mock.mediaPlayer("media_player.lg_tv", {
    name: "LG TV", playback: o.state ?? "on", unavailable: o.unavailable, volume: 0.22, source: "HDMI 1", source_list: SOURCES,
    attributes: { sound_output: o.output ?? "tv_speaker", is_volume_muted: o.muted ?? false },
  }),
  mock.mediaPlayer("media_player.marantz", { name: "Marantz", playback: "on", volume: 0.5 }),
  mock.mediaPlayer("media_player.soundbar", { name: "Soundbar", playback: "on", volume: 0.3 }),
  mock.light("light.tv"),
);
