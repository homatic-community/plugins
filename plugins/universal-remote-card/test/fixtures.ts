import { mock } from "@homatic/testing";

export const androidtv = { type: "custom:universal-remote-card", platform: "Android TV", remote_id: "remote.living_room_tv", media_player_id: "media_player.living_room_tv" };
export const roku = { type: "custom:universal-remote-card", platform: "Roku", remote_id: "remote.roku", media_player_id: "media_player.roku" };
export const webos = { type: "custom:universal-remote-card", platform: "LG webOS", media_player_id: "media_player.lg_tv" };

export const entities = (o: { unavailable?: boolean } = {}) => mock.entities(
  mock.mediaPlayer("media_player.living_room_tv", { name: "Living room TV", playback: "playing", volume: 0.3, unavailable: o.unavailable }),
  mock.mediaPlayer("media_player.roku", { name: "Roku", playback: "playing", volume: 0.2 }),
  mock.mediaPlayer("media_player.lg_tv", { name: "LG", playback: "playing", volume: 0.5 }),
  mock.switch("remote.living_room_tv", true), mock.switch("remote.roku", true),
  mock.light("light.lamp", { brightness: 128 }), mock.sensor("sensor.temp", 21.5, { unit: "°C" }),
);
export const templates = (t: string, v: Record<string, unknown>) => (t.includes("value") ? `V${String(v.value)}` : t.includes("Hello") ? "Hello world" : undefined);
