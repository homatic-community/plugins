import { mock } from "@homatic/testing";

export const fire = { type: "custom:firemote-card", entity: "media_player.fire_tv", device_family: "amazon-fire", device_type: "fire_tv_4_series", compatibility_mode: "default", app_launch_1: "prime-video", app_launch_2: "netflix", app_launch_3: "hdmi_1", app_launch_4: "youtube", hdmi_1: "Cable" };
export const shield = { ...fire, entity: "media_player.shield", device_family: "nvidia-shield", android_tv_remote_entity: "remote.shield" };
export const apple = { type: "custom:firemote-card", entity: "media_player.apple_tv", device_family: "apple-tv", device_type: "appletv-4k-gen2", apple_tv_remote_entity: "remote.apple_tv", app_launch_1: "apple-appstore", app_launch_2: "netflix" };
export const roku = { type: "custom:firemote-card", entity: "media_player.roku", device_family: "roku", roku_remote_entity: "remote.roku", app_launch_1: "netflix", app_launch_2: "hdmi_2" };

export const entities = (o: { state?: "playing" | "off" | "idle"; unavailable?: boolean } = {}) => mock.entities(
  mock.mediaPlayer("media_player.fire_tv", { name: "Fire TV", playback: o.state ?? "playing", unavailable: o.unavailable }),
  mock.mediaPlayer("media_player.shield", { name: "Shield", playback: o.state ?? "playing", unavailable: o.unavailable }),
  mock.mediaPlayer("media_player.apple_tv", { name: "Apple TV", playback: o.state ?? "playing", unavailable: o.unavailable }),
  mock.mediaPlayer("media_player.roku", { name: "Roku", playback: o.state ?? "playing", unavailable: o.unavailable }),
  mock.switch("remote.shield", true), mock.switch("remote.apple_tv", true), mock.switch("remote.roku", true),
  mock.light("light.bedroom_lamp"),
);
