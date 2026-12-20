// Pure helpers: device families, button commands, app launchers, overrides and colours.
import type { JSONValue } from "@homatic/sdk";

export type Obj = Record<string, JSONValue>;
export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);

export type Family = "amazon-fire" | "apple-tv" | "chromecast" | "homatics" | "nvidia-shield" | "onn" | "roku" | "xiaomi" | "none";
export const FAMILIES: Family[] = ["amazon-fire", "apple-tv", "chromecast", "homatics", "nvidia-shield", "onn", "roku", "xiaomi", "none"];
export const isAndroid = (f: Family) => ["amazon-fire", "chromecast", "homatics", "nvidia-shield", "onn", "xiaomi"].includes(f);

export interface Config {
  entity?: string; device_family?: string; device_type?: string; android_tv_remote_entity?: string; apple_tv_remote_entity?: string; roku_remote_entity?: string;
  compatibility_mode?: string; defaultRemoteStyle_override?: string; scale?: number | string; custom_launchers?: Obj[]; button_overrides?: Record<string, Obj>;
  visible_name_text?: string; name_position?: string; visible_name_text_color?: string; show_version_number?: boolean; hide_button_highlights?: boolean;
  use_theme_background?: boolean; hide_button_group_frame?: boolean; useCustomSkin?: boolean; show_media_controls?: boolean; skin?: string; dpad_style?: string;
  hdmi_1?: string; hdmi_2?: string; hdmi_3?: string; hdmi_4?: string;
}

export interface Btn { id: string; label: string; icon: string; android?: string; apple?: string; roku?: string }
const B = (id: string, label: string, icon: string, android?: string, apple?: string, roku?: string): Btn => ({ id, label, icon, android, apple, roku });

/** Every button the card knows, with its command per transport (Android key code, Apple TV and Roku remote command). */
export const BUTTONS: Record<string, Btn> = Object.fromEntries([
  B("power-button", "Power", "mdi:power", "KEYCODE_POWER", "suspend", "power"),
  B("home-button", "Home", "mdi:home", "KEYCODE_HOME", "home", "home"),
  B("back-button", "Back", "mdi:arrow-left", "KEYCODE_BACK", "menu", "back"),
  B("up-button", "Up", "mdi:chevron-up", "KEYCODE_DPAD_UP", "up", "up"),
  B("down-button", "Down", "mdi:chevron-down", "KEYCODE_DPAD_DOWN", "down", "down"),
  B("left-button", "Left", "mdi:chevron-left", "KEYCODE_DPAD_LEFT", "left", "left"),
  B("right-button", "Right", "mdi:chevron-right", "KEYCODE_DPAD_RIGHT", "right", "right"),
  B("center-button", "OK", "mdi:checkbox-blank-circle-outline", "KEYCODE_DPAD_CENTER", "select", "select"),
  B("hamburger-button", "Menu", "mdi:menu", "KEYCODE_MENU", "top_menu", "info"),
  B("options-button", "Options", "mdi:dots-horizontal", "KEYCODE_BOOKMARK", undefined, "info"),
  B("apps-button", "Apps", "mdi:apps", "KEYCODE_ALL_APPS"),
  B("app-switch-button", "Recent apps", "mdi:application-outline", "KEYCODE_APP_SWITCH"),
  B("rewind-button", "Rewind", "mdi:rewind", "KEYCODE_MEDIA_REWIND", "skip_backward", "reverse"),
  B("playpause-button", "Play / pause", "mdi:play-pause", "KEYCODE_MEDIA_PLAY_PAUSE", "play_pause", "play"),
  B("fastforward-button", "Fast forward", "mdi:fast-forward", "KEYCODE_MEDIA_FAST_FORWARD", "skip_forward", "forward"),
  B("replay-button", "Replay", "mdi:replay", undefined, undefined, "replay"),
  B("volume-up-button", "Volume up", "mdi:volume-plus", "KEYCODE_VOLUME_UP", "volume_up", "volume_up"),
  B("volume-down-button", "Volume down", "mdi:volume-minus", "KEYCODE_VOLUME_DOWN", "volume_down", "volume_down"),
  B("mute-button", "Mute", "mdi:volume-mute", "KEYCODE_VOLUME_MUTE", undefined, "volume_mute"),
  B("channel-up-button", "Channel up", "mdi:chevron-up-circle-outline", "KEYCODE_CHANNEL_UP"),
  B("channel-down-button", "Channel down", "mdi:chevron-down-circle-outline", "KEYCODE_CHANNEL_DOWN"),
  B("input-button", "Input", "mdi:import", "KEYCODE_TV_INPUT"),
  B("tv-button", "TV", "mdi:television", "KEYCODE_TV"),
  B("live-button", "Live", "mdi:television-guide", "KEYCODE_GUIDE"),
  B("search-button", "Search", "mdi:magnify", "KEYCODE_SEARCH", undefined, "search"),
  B("settings-button", "Settings", "mdi:cog", "KEYCODE_SETTINGS"),
  B("profile-button", "Profile", "mdi:account-circle", "KEYCODE_PROFILE_SWITCH"),
  B("subtitle-button", "Subtitles", "mdi:subtitles-outline", "KEYCODE_CAPTIONS"),
  B("voice-button", "Voice", "mdi:microphone", "KEYCODE_VOICE_ASSIST"),
  B("sleep-button", "Sleep", "mdi:power-sleep", "KEYCODE_SLEEP"),
  B("restart-button", "Restart", "mdi:restart"),
  B("keyboard-button", "Keyboard", "mdi:keyboard"),
  B("headset-button", "Headset", "mdi:headphones", "KEYCODE_HEADSETHOOK"),
  B("magic-star-button", "Magic", "mdi:star-four-points", "KEYCODE_STAR"),
  B("patchwall-button", "Patchwall", "mdi:view-dashboard", "KEYCODE_PATCHWALL"),
  B("programmable-one-button", "Button 1", "mdi:numeric-1-circle-outline", "KEYCODE_PROG_RED"),
  B("programmable-two-button", "Button 2", "mdi:numeric-2-circle-outline", "KEYCODE_PROG_GREEN"),
  B("red-button", "Red", "mdi:circle", "KEYCODE_PROG_RED"),
  B("green-button", "Green", "mdi:circle", "KEYCODE_PROG_GREEN"),
  B("yellow-button", "Yellow", "mdi:circle", "KEYCODE_PROG_YELLOW"),
  B("blue-button", "Blue", "mdi:circle", "KEYCODE_PROG_BLUE"),
  ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => B(`num${n}-button`, String(n), `mdi:numeric-${n}`, `KEYCODE_${n}`)),
].map((b) => [b.id, b]));

export const BUTTON_NAMES = Object.keys(BUTTONS);

export interface Layout { top: string[]; dpad: boolean; nav: string[]; media: string[]; volume: string[]; channel: string[]; numbers: boolean; colors: boolean }
/** What each device family's remote offers (a plain row-based drawing of the physical remote). */
export function layoutFor(f: Family, o: { mediaControls?: boolean } = {}): Layout {
  switch (f) {
    case "apple-tv": return { top: ["power-button", "hamburger-button"], dpad: true, nav: ["back-button", "home-button", "playpause-button"], media: [], volume: ["volume-down-button", "volume-up-button"], channel: [], numbers: false, colors: false };
    case "roku": return { top: ["power-button", "search-button"], dpad: true, nav: ["back-button", "home-button", "options-button"], media: ["replay-button", "rewind-button", "playpause-button", "fastforward-button"], volume: ["volume-down-button", "mute-button", "volume-up-button"], channel: [], numbers: false, colors: false };
    case "amazon-fire": return { top: ["power-button", "voice-button", "input-button"], dpad: true, nav: ["back-button", "home-button", "hamburger-button"], media: ["rewind-button", "playpause-button", "fastforward-button"], volume: ["volume-down-button", "mute-button", "volume-up-button"], channel: ["channel-down-button", "channel-up-button"], numbers: false, colors: false };
    case "chromecast": return { top: ["power-button", "voice-button", "input-button"], dpad: true, nav: ["back-button", "home-button", "settings-button"], media: o.mediaControls ? ["rewind-button", "playpause-button", "fastforward-button"] : ["playpause-button"], volume: ["volume-down-button", "mute-button", "volume-up-button"], channel: [], numbers: false, colors: false };
    case "none": return { top: [], dpad: false, nav: [], media: [], volume: [], channel: [], numbers: false, colors: false };
    default: return { top: ["power-button", "voice-button", "input-button"], dpad: true, nav: ["back-button", "home-button", "hamburger-button"], media: ["rewind-button", "playpause-button", "fastforward-button"], volume: ["volume-down-button", "mute-button", "volume-up-button"], channel: ["channel-down-button", "channel-up-button"], numbers: false, colors: false };
  }
}

export interface App { label: string; icon: string; pkg?: string; source: string }
/** The apps with a built-in launcher button (others: custom launchers, or an Android package name). */
export const APPS: Record<string, App> = {
  "prime-video": { label: "Prime", icon: "mdi:play-box-outline", pkg: "com.amazon.avod.thirdpartyclient", source: "Prime Video" },
  netflix: { label: "Netflix", icon: "mdi:netflix", pkg: "com.netflix.ninja", source: "Netflix" },
  youtube: { label: "YouTube", icon: "mdi:youtube", pkg: "com.google.android.youtube.tv", source: "YouTube" },
  "youtube-music": { label: "YT Music", icon: "mdi:youtube-music", pkg: "com.google.android.youtube.tvmusic", source: "YouTube Music" },
  "disney-plus": { label: "Disney+", icon: "mdi:movie-star", pkg: "com.disney.disneyplus", source: "Disney+" },
  hulu: { label: "Hulu", icon: "mdi:hulu", pkg: "com.hulu.plus", source: "Hulu" },
  max: { label: "Max", icon: "mdi:alpha-m-box", pkg: "com.wbd.stream", source: "Max" },
  spotify: { label: "Spotify", icon: "mdi:spotify", pkg: "com.spotify.tv.android", source: "Spotify" },
  plex: { label: "Plex", icon: "mdi:plex", pkg: "com.plexapp.android", source: "Plex" },
  kodi: { label: "Kodi", icon: "mdi:kodi", pkg: "org.xbmc.kodi", source: "Kodi" },
  twitch: { label: "Twitch", icon: "mdi:twitch", pkg: "tv.twitch.android.app", source: "Twitch" },
  vlc: { label: "VLC", icon: "mdi:vlc", pkg: "org.videolan.vlc", source: "VLC" },
  crunchyroll: { label: "Crunchy", icon: "mdi:television-play", pkg: "com.crunchyroll.crunchyroid", source: "Crunchyroll" },
  paramount: { label: "Paramount", icon: "mdi:mountain", pkg: "com.cbs.ott", source: "Paramount+" },
  peacock: { label: "Peacock", icon: "mdi:television-classic", pkg: "com.peacocktv.peacockandroid", source: "Peacock TV" },
  "pluto-tv": { label: "Pluto", icon: "mdi:television-classic", pkg: "tv.pluto.android", source: "Pluto TV" },
  tubi: { label: "Tubi", icon: "mdi:television-classic", pkg: "com.tubitv", source: "Tubi" },
  "apple-tv": { label: "Apple TV", icon: "mdi:apple", pkg: "com.apple.atve.androidtv.appletv", source: "TV" },
  "apple-music": { label: "Music", icon: "mdi:music", source: "Music" },
  "apple-appstore": { label: "App Store", icon: "mdi:apple-ios", source: "App Store" },
  "apple-tv-arcade": { label: "Arcade", icon: "mdi:gamepad-variant", source: "Arcade" },
  mlb: { label: "MLB", icon: "mdi:baseball", source: "MLB" },
  nfl: { label: "NFL", icon: "mdi:football", source: "NFL" },
};

export type Launch =
  | { kind: "app"; id: string; label: string; icon: string; app?: App; pkg?: string }
  | { kind: "hdmi"; n: number; label: string }
  | { kind: "function"; button: string; label: string; icon: string }
  | { kind: "custom"; launcher: Obj; label: string }
  | { kind: "unknown"; id: string; label: string };

/** `app_launch_1..n` in numeric order. */
export function launchers(c: Obj): { slot: number; value: string }[] {
  return Object.keys(c).map((k) => k.match(/^app_launch_(\d+)$/)).filter((m): m is RegExpMatchArray => !!m)
    .map((m) => ({ slot: Number(m[1]), value: String(c[m[0]] ?? "") })).filter((x) => x.value !== "").sort((a, b) => a.slot - b.slot);
}

export function resolveLaunch(value: string, c: Config): Launch {
  const v = value.trim();
  const hdmi = v.match(/^hdmi[_-]?(\d)$/i);
  if (hdmi) { const n = Number(hdmi[1]); const name = c[`hdmi_${n}` as "hdmi_1"]; return { kind: "hdmi", n, label: typeof name === "string" && name !== "" ? name.slice(0, 8) : `HDMI ${n}` }; }
  if (v.startsWith("customlauncher ")) {
    const name = v.slice("customlauncher ".length).trim();
    const l = (Array.isArray(c.custom_launchers) ? c.custom_launchers : []).find((x) => isObj(x) && x.friendly_name === name);
    if (l) return { kind: "custom", launcher: l, label: String(l.label ?? l.friendly_name ?? name) };
    return { kind: "unknown", id: v, label: name };
  }
  if (v.startsWith("function-")) {
    const key = v.slice("function-".length);
    const id = BUTTONS[`${key}-button`] ? `${key}-button` : BUTTONS[key] ? key : undefined;
    if (id) return { kind: "function", button: id, label: BUTTONS[id]!.label, icon: BUTTONS[id]!.icon };
    return { kind: "unknown", id: v, label: key };
  }
  const app = APPS[v];
  if (app) return { kind: "app", id: v, label: app.label, icon: app.icon, app };
  if (/^[a-z][a-z0-9_]*(\.[a-z0-9_]+){2,}$/i.test(v)) return { kind: "app", id: v, label: v.split(".").pop()!.slice(0, 9), icon: "mdi:application", pkg: v };
  return { kind: "app", id: v, label: v.replace(/[-_]/g, " ").slice(0, 9), icon: "mdi:application", app: { label: v, icon: "mdi:application", source: v.replace(/[-_]/g, " ") } };
}

/** Entity id and service/data of a button's override or custom launcher `action` (`script` isn't allowed). */
export function actionOf(o: Obj | undefined): { domain: string; service: string; data: Obj; ids: string[] } | undefined {
  if (!o || typeof o.action !== "string") return undefined;
  const m = o.action.match(/^([a-z_][a-z0-9_]*)\.([a-z_][a-z0-9_]*)$/);
  if (!m) return undefined;
  const ids: string[] = [];
  const take = (v: unknown) => { if (typeof v === "string") ids.push(v); else if (Array.isArray(v)) ids.push(...v.filter((x): x is string => typeof x === "string")); };
  if (isObj(o.target)) take(o.target.entity_id);
  const data: Obj = isObj(o.data) ? { ...o.data } : {};
  take(data.entity_id); delete data.entity_id;
  return { domain: m[1]!, service: m[2]!, data, ids: [...new Set(ids)] };
}

const NAMED: Record<string, string> = { white: "#ffffff", black: "#000000", red: "#ff0000", green: "#008000", blue: "#0000ff", yellow: "#ffff00", orange: "#ffa500", gray: "#808080", grey: "#808080", purple: "#800080", pink: "#ffc0cb", cyan: "#00ffff" };
export function colour(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  const s = v.trim().toLowerCase();
  const h3 = s.match(/^#([0-9a-f]{3})$/);
  if (h3) return `#${[...h3[1]!].map((x) => x + x).join("")}`;
  if (/^#([0-9a-f]{6}|[0-9a-f]{8})$/.test(s)) return s;
  const rgb = s.match(/^rgba?\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)/);
  if (rgb) return `#${[rgb[1], rgb[2], rgb[3]].map((n) => Math.min(255, Number(n)).toString(16).padStart(2, "0")).join("")}`;
  return NAMED[s];
}

export const family = (c: Config): Family => (FAMILIES.includes(c.device_family as Family) ? (c.device_family as Family) : "none");

/** `scale` is a percentage (default 100). */
export function scaleOf(c: Config): number {
  const n = Number(c.scale);
  return Number.isFinite(n) && n > 0 ? Math.min(150, Math.max(50, n)) / 100 : 1;
}

/** Characters of a typed text as Roku `Lit_` commands, or the Android `input text` string (spaces as %s, shell-escaped). */
export const rokuLit = (text: string): string[] => [...text].slice(0, 100).map((ch) => `Lit_${ch}`);
export const adbText = (text: string): string => `input text "${text.slice(0, 200).replace(/[^A-Za-z0-9 .,@_+:/-]/g, "").replace(/ /g, "%s")}"`;
