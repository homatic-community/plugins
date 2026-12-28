import type { JSONValue } from "@homatic/sdk";

export interface ButtonDef { icon: string; name: string; command?: string; power?: boolean; keyboard?: "live" | "send"; dpadToggle?: boolean; repeat?: boolean; holdCommand?: string }
export interface AppDef { name: string; activity: string; color: string; text_color?: string; icon?: string; badge?: string }

/** Android TV key codes understood by the Android TV Remote integration's `remote.send_command`. */
export const BUTTONS: Record<string, ButtonDef> = {
  power: { icon: "mdi:power", name: "Power", power: true, holdCommand: "POWER" },
  source: { icon: "mdi:import", name: "Input", command: "TV_INPUT" },
  home: { icon: "mdi:home-outline", name: "Home", command: "HOME" },
  back: { icon: "mdi:arrow-left", name: "Back", command: "BACK" },
  menu: { icon: "mdi:menu", name: "Menu", command: "MENU" },
  settings: { icon: "mdi:cog-outline", name: "Settings", command: "SETTINGS" },
  info: { icon: "mdi:information-outline", name: "Info", command: "INFO" },
  guide: { icon: "mdi:television-guide", name: "Guide", command: "GUIDE" },
  search: { icon: "mdi:magnify", name: "Search", command: "SEARCH" },
  assistant: { icon: "mdi:microphone", name: "Assistant", command: "ASSIST" },
  captions: { icon: "mdi:closed-caption", name: "Captions", command: "CAPTIONS" },
  keyboard: { icon: "mdi:form-textbox", name: "Keyboard", keyboard: "send" },
  keyboard_live: { icon: "mdi:keyboard-outline", name: "Live keyboard", keyboard: "live" },
  dpad_toggle: { icon: "mdi:gesture-swipe", name: "D-pad style", dpadToggle: true },
  up: { icon: "mdi:chevron-up", name: "Up", command: "DPAD_UP", repeat: true },
  down: { icon: "mdi:chevron-down", name: "Down", command: "DPAD_DOWN", repeat: true },
  left: { icon: "mdi:chevron-left", name: "Left", command: "DPAD_LEFT", repeat: true },
  right: { icon: "mdi:chevron-right", name: "Right", command: "DPAD_RIGHT", repeat: true },
  ok: { icon: "mdi:circle-outline", name: "OK", command: "DPAD_CENTER" },
  volume_up: { icon: "mdi:volume-plus", name: "Volume up", command: "VOLUME_UP", repeat: true },
  volume_down: { icon: "mdi:volume-minus", name: "Volume down", command: "VOLUME_DOWN", repeat: true },
  mute: { icon: "mdi:volume-mute", name: "Mute", command: "MUTE" },
  channel_up: { icon: "mdi:arrow-up-bold", name: "Channel up", command: "CHANNEL_UP", repeat: true },
  channel_down: { icon: "mdi:arrow-down-bold", name: "Channel down", command: "CHANNEL_DOWN", repeat: true },
  play_pause: { icon: "mdi:play-pause", name: "Play/Pause", command: "MEDIA_PLAY_PAUSE" },
  play: { icon: "mdi:play", name: "Play", command: "MEDIA_PLAY" },
  pause: { icon: "mdi:pause", name: "Pause", command: "MEDIA_PAUSE" },
  stop: { icon: "mdi:stop", name: "Stop", command: "MEDIA_STOP" },
  rewind: { icon: "mdi:rewind", name: "Rewind", command: "MEDIA_REWIND", repeat: true },
  fast_forward: { icon: "mdi:fast-forward", name: "Fast forward", command: "MEDIA_FAST_FORWARD", repeat: true },
  previous: { icon: "mdi:skip-previous", name: "Previous", command: "MEDIA_PREVIOUS" },
  next: { icon: "mdi:skip-next", name: "Next", command: "MEDIA_NEXT" },
};

export const APPS: Record<string, AppDef> = {
  netflix: { name: "Netflix", activity: "netflix://", color: "#e50914" },
  youtube: { name: "YouTube", activity: "vnd.youtube://", color: "#ff0000" },
  youtube_music: { name: "YT Music", activity: "https://music.youtube.com", color: "#ff0000" },
  prime_video: { name: "Prime Video", activity: "https://app.primevideo.com", color: "#00a8e1", badge: "prime" },
  disney_plus: { name: "Disney+", activity: "https://www.disneyplus.com", color: "#113ccf", badge: "D+" },
  hulu: { name: "Hulu", activity: "https://www.hulu.com", color: "#1ce783", text_color: "#0b0c0f", badge: "hulu" },
  max: { name: "HBO Max", activity: "https://play.hbomax.com", color: "#000000" },
  apple_tv: { name: "Apple TV", activity: "https://tv.apple.com", color: "#000000" },
  paramount_plus: { name: "Paramount+", activity: "https://www.paramountplus.com", color: "#0064ff" },
  peacock: { name: "Peacock", activity: "https://www.peacocktv.com", color: "#000000", badge: "P" },
  plex: { name: "Plex", activity: "plex://", color: "#e5a00d" },
  spotify: { name: "Spotify", activity: "spotify://", color: "#1db954" },
  twitch: { name: "Twitch", activity: "twitch://home", color: "#9146ff" },
  crunchyroll: { name: "Crunchyroll", activity: "https://www.crunchyroll.com", color: "#f47521" },
  google_tv: { name: "Google TV", activity: "com.google.android.videos", color: "#4285f4" },
};
export const DEFAULT_APPS = ["netflix", "youtube", "prime_video", "disney_plus"];
export const MEDIA_BUTTONS = ["rewind", "play_pause", "fast_forward"];

export type Obj = Record<string, JSONValue>;
export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
export const str = (v: unknown) => (typeof v === "string" && v.trim() ? v : undefined);

export interface Device { entity: string; remote?: string; name?: string; icon?: string }

export function devicesOf(c: Obj): Device[] {
  const out: Device[] = [];
  if (Array.isArray(c.entities)) {
    for (const d of c.entities) {
      if (typeof d === "string") out.push({ entity: d });
      else if (isObj(d) && str(d.entity)) out.push({ entity: d.entity as string, remote: str(d.remote_entity), name: str(d.name), icon: str(d.icon) });
    }
  }
  if (str(c.entity) && !out.some((d) => d.entity === c.entity)) out.unshift({ entity: c.entity as string, remote: str(c.remote_entity) });
  return out;
}
export const remoteOf = (d: Device) => d.remote ?? d.entity.replace(/^media_player\./, "remote.");

export const DEFAULT_ROWS: JSONValue[] = [["power", "source", "home", "back"], "dpad", "volume", "media", "apps"];

export type Row =
  | { kind: "buttons"; items: JSONValue[] }
  | { kind: "dpad"; style: "clickpad" | "gesture"; toggle: boolean; corners: Record<string, JSONValue | undefined> }
  | { kind: "volume"; slider: boolean }
  | { kind: "media" }
  | { kind: "apps"; items: JSONValue[]; center: boolean };

export function rowOf(r: JSONValue): Row | undefined {
  if (Array.isArray(r)) return { kind: "buttons", items: r };
  if (typeof r === "string") {
    if (r === "dpad") return { kind: "dpad", style: "clickpad", toggle: false, corners: {} };
    if (r === "volume") return { kind: "volume", slider: false };
    if (r === "volume_slider") return { kind: "volume", slider: true };
    if (r === "media") return { kind: "media" };
    if (r === "apps") return { kind: "apps", items: DEFAULT_APPS, center: true };
    return { kind: "buttons", items: [r] };
  }
  if (!isObj(r)) return undefined;
  if ("dpad" in r) {
    const d = isObj(r.dpad) ? r.dpad : {};
    return { kind: "dpad", style: d.style === "gesture" ? "gesture" : "clickpad", toggle: d.toggle === true, corners: { top_left: d.top_left, top_right: d.top_right, bottom_left: d.bottom_left, bottom_right: d.bottom_right } };
  }
  if ("volume" in r) return { kind: "volume", slider: r.volume === "slider" };
  if ("media" in r) return { kind: "media" };
  if ("apps" in r) return { kind: "apps", items: Array.isArray(r.apps) ? r.apps : DEFAULT_APPS, center: r.center !== false };
  if ("buttons" in r) return { kind: "buttons", items: Array.isArray(r.buttons) ? r.buttons : [] };
  return undefined;
}

export const splitService = (s: unknown): [string, string] | undefined => {
  if (typeof s !== "string") return undefined;
  const m = /^([a-z_][a-z0-9_]*)\.([a-z_][a-z0-9_]*)$/.exec(s);
  return m ? [m[1]!, m[2]!] : undefined;
};
