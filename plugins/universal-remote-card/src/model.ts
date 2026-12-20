// Pure helpers: platforms, default keys and sources, layout, action resolution, templates of the value kind.
import type { JSONValue } from "@homatic/sdk";

export type Obj = Record<string, JSONValue>;
export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
export const str = (v: unknown): string | undefined => (typeof v === "string" && v !== "" ? v : undefined);
export const num = (v: unknown, d: number): number => { const n = Number(v); return v !== undefined && v !== "" && Number.isFinite(n) ? n : d; };

export const PLATFORMS = ["Android TV", "Sony BRAVIA", "Fire TV", "Apple TV", "Roku", "LG webOS", "Samsung TV", "Kodi", "Unified Remote", "Philips TV", "Denon AVR", "Yamaha YNCA", "Jellyfin", "Unfolded Circle", "Generic Remote"] as const;
export type Platform = (typeof PLATFORMS)[number];

type Transport = "remote" | "webos" | "kodi" | "unfolded" | "none";
export const transportOf = (p: Platform): Transport => (p === "LG webOS" ? "webos" : p === "Kodi" ? "kodi" : p === "Unfolded Circle" ? "unfolded" : p === "Unified Remote" || p === "Denon AVR" ? "none" : "remote");

export interface KeyDef { icon: string; label?: string; android?: string; apple?: string; roku?: string; webos?: string; samsung?: string; generic?: string; kodi?: string }
const K = (icon: string, o: Partial<KeyDef> = {}): KeyDef => ({ icon, ...o });
/** The default keys: the name in layouts, an icon and the key sent per platform family. */
export const KEYS: Record<string, KeyDef> = {
  power: K("mdi:power", { android: "POWER", apple: "suspend", roku: "power", webos: "POWER", samsung: "KEY_POWER", kodi: "Application.Quit" }),
  home: K("mdi:home", { android: "HOME", apple: "home", roku: "home", webos: "HOME", samsung: "KEY_HOME", kodi: "Input.Home" }),
  back: K("mdi:keyboard-backspace", { android: "BACK", apple: "menu", roku: "back", webos: "BACK", samsung: "KEY_RETURN", kodi: "Input.Back" }),
  menu: K("mdi:menu", { android: "MENU", apple: "menu", roku: "info", webos: "MENU", samsung: "KEY_MENU", kodi: "Input.ContextMenu" }),
  settings: K("mdi:cog", { android: "SETTINGS", webos: "SETTINGS" }),
  info: K("mdi:information-outline", { android: "INFO", roku: "info", webos: "INFO", samsung: "KEY_INFO", kodi: "Input.Info" }),
  guide: K("mdi:television-guide", { android: "GUIDE", webos: "GUIDE", samsung: "KEY_GUIDE" }),
  up: K("mdi:chevron-up", { android: "DPAD_UP", apple: "up", roku: "up", webos: "UP", samsung: "KEY_UP", kodi: "Input.Up" }),
  down: K("mdi:chevron-down", { android: "DPAD_DOWN", apple: "down", roku: "down", webos: "DOWN", samsung: "KEY_DOWN", kodi: "Input.Down" }),
  left: K("mdi:chevron-left", { android: "DPAD_LEFT", apple: "left", roku: "left", webos: "LEFT", samsung: "KEY_LEFT", kodi: "Input.Left" }),
  right: K("mdi:chevron-right", { android: "DPAD_RIGHT", apple: "right", roku: "right", webos: "RIGHT", samsung: "KEY_RIGHT", kodi: "Input.Right" }),
  center: K("mdi:checkbox-blank-circle-outline", { android: "DPAD_CENTER", apple: "select", roku: "select", webos: "ENTER", samsung: "KEY_ENTER", kodi: "Input.Select" }),
  volume_up: K("mdi:volume-plus", { android: "VOLUME_UP", apple: "volume_up", roku: "volume_up", webos: "VOLUMEUP", samsung: "KEY_VOLUP", generic: "volume_up" }),
  volume_down: K("mdi:volume-minus", { android: "VOLUME_DOWN", apple: "volume_down", roku: "volume_down", webos: "VOLUMEDOWN", samsung: "KEY_VOLDOWN", generic: "volume_down" }),
  volume_mute: K("mdi:volume-mute", { android: "MUTE", roku: "volume_mute", webos: "MUTE", samsung: "KEY_MUTE", generic: "volume_mute" }),
  channel_up: K("mdi:chevron-up-circle-outline", { android: "CHANNEL_UP", roku: "channel_up", webos: "CHANNELUP", samsung: "KEY_CHUP" }),
  channel_down: K("mdi:chevron-down-circle-outline", { android: "CHANNEL_DOWN", roku: "channel_down", webos: "CHANNELDOWN", samsung: "KEY_CHDOWN" }),
  play: K("mdi:play", { android: "MEDIA_PLAY", apple: "play", roku: "play", webos: "PLAY", samsung: "KEY_PLAY" }),
  pause: K("mdi:pause", { android: "MEDIA_PAUSE", apple: "pause", roku: "play", webos: "PAUSE", samsung: "KEY_PAUSE" }),
  play_pause: K("mdi:play-pause", { android: "MEDIA_PLAY_PAUSE", apple: "play_pause", roku: "play", webos: "PLAY", samsung: "KEY_PLAY", kodi: "Input.ExecuteAction" }),
  stop: K("mdi:stop", { android: "MEDIA_STOP", apple: "stop", webos: "STOP", samsung: "KEY_STOP" }),
  rewind: K("mdi:rewind", { android: "MEDIA_REWIND", apple: "skip_backward", roku: "reverse", webos: "REWIND", samsung: "KEY_REWIND" }),
  fast_forward: K("mdi:fast-forward", { android: "MEDIA_FAST_FORWARD", apple: "skip_forward", roku: "forward", webos: "FASTFORWARD", samsung: "KEY_FF" }),
  next: K("mdi:skip-next", { android: "MEDIA_NEXT", apple: "next", webos: "FASTFORWARD", samsung: "KEY_FF" }),
  previous: K("mdi:skip-previous", { android: "MEDIA_PREVIOUS", apple: "previous", webos: "REWIND", samsung: "KEY_REWIND" }),
  replay: K("mdi:replay", { roku: "replay" }),
  record: K("mdi:record", { android: "MEDIA_RECORD", samsung: "KEY_REC" }),
  red: K("mdi:circle", { android: "PROG_RED", webos: "RED", samsung: "KEY_RED" }),
  green: K("mdi:circle", { android: "PROG_GREEN", webos: "GREEN", samsung: "KEY_GREEN" }),
  yellow: K("mdi:circle", { android: "PROG_YELLOW", webos: "YELLOW", samsung: "KEY_YELLOW" }),
  blue: K("mdi:circle", { android: "PROG_BLUE", webos: "BLUE", samsung: "KEY_BLUE" }),
  input: K("mdi:import", { android: "TV_INPUT", roku: "input_hdmi1", webos: "INPUT_HUB", samsung: "KEY_SOURCE" }),
  hdmi_1: K("mdi:video-input-hdmi", { android: "TV_INPUT_HDMI_1", roku: "input_hdmi1", samsung: "KEY_HDMI1" }),
  hdmi_2: K("mdi:video-input-hdmi", { android: "TV_INPUT_HDMI_2", roku: "input_hdmi2", samsung: "KEY_HDMI2" }),
  hdmi_3: K("mdi:video-input-hdmi", { android: "TV_INPUT_HDMI_3", roku: "input_hdmi3", samsung: "KEY_HDMI3" }),
  hdmi_4: K("mdi:video-input-hdmi", { android: "TV_INPUT_HDMI_4", roku: "input_hdmi4", samsung: "KEY_HDMI4" }),
  search: K("mdi:magnify", { android: "SEARCH", roku: "search" }),
  delete: K("mdi:backspace-outline", { android: "DEL", roku: "backspace", webos: "DELETE" }),
  enter: K("mdi:keyboard-return", { android: "ENTER", roku: "enter", webos: "ENTER" }),
  find_remote: K("mdi:remote", { roku: "find_remote" }),
  ...Object.fromEntries([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => [`n${n}`, K("", { label: String(n), android: String(n), webos: String(n), samsung: `KEY_${n}` })])),
};

export interface SourceDef { icon: string; label: string; android?: string; name?: string }
/** The default app buttons: the app name (Fire TV, Roku, webOS, Samsung, Apple TV) or an Android TV deep link. */
export const SOURCES: Record<string, SourceDef> = {
  netflix: { icon: "mdi:netflix", label: "Netflix", android: "https://www.netflix.com", name: "Netflix" },
  youtube: { icon: "mdi:youtube", label: "YouTube", android: "https://www.youtube.com", name: "YouTube" },
  youtube_music: { icon: "mdi:youtube-music", label: "YT Music", android: "https://music.youtube.com", name: "YouTube Music" },
  disney: { icon: "mdi:movie-star", label: "Disney+", android: "https://www.disneyplus.com", name: "Disney+" },
  max: { icon: "mdi:alpha-m-box", label: "Max", android: "https://play.max.com", name: "Max" },
  hulu: { icon: "mdi:hulu", label: "Hulu", android: "https://www.hulu.com", name: "Hulu" },
  primevideo: { icon: "mdi:play-box-outline", label: "Prime", android: "https://app.primevideo.com", name: "Prime Video" },
  spotify: { icon: "mdi:spotify", label: "Spotify", android: "spotify://", name: "Spotify" },
  plex: { icon: "mdi:plex", label: "Plex", android: "plex://", name: "Plex" },
  twitch: { icon: "mdi:twitch", label: "Twitch", android: "twitch://", name: "Twitch" },
  kodi: { icon: "mdi:kodi", label: "Kodi", name: "Kodi" },
  appletv: { icon: "mdi:apple", label: "Apple TV", name: "Apple TV" },
  tv: { icon: "mdi:television", label: "TV", name: "TV" },
};

export const SHORTHANDS = ["volume_buttons", "navigation_buttons", "dpad", "numpad", "dialpad", "xpad", "npad", "circlepad", "clickwheel", "touchpad", "dragpad", "mousepad", "slider"];

export type Row = string | Row[];
export const DEFAULT_ROWS: Row[] = [
  ["power", "input", "settings"],
  ["circlepad"],
  ["back", "home", "menu"],
  ["volume_down", "volume_mute", "volume_up"],
  ["channel_down", "channel_up", "info"],
  ["rewind", "play_pause", "fast_forward"],
  ["slider"],
];

/** Layout rows (`rows`), or the default layout. */
export function layoutOf(rows: unknown): Row[] {
  const valid = (r: unknown): r is Row => typeof r === "string" || (Array.isArray(r) && r.every(valid));
  return Array.isArray(rows) && rows.length > 0 && rows.every(valid) ? (rows as Row[]) : DEFAULT_ROWS;
}

export type Direction = "up" | "down" | "left" | "right";
export const DIRECTIONS: Direction[] = ["up", "down", "left", "right"];

/** `{{ value }}` (with `int`, `float` or `round` filters) in service data, replaced by the slider's value. */
export function fillValue<T extends JSONValue>(data: T, value: number | string | undefined): T {
  if (value === undefined) return data;
  const sub = (s: string): JSONValue => {
    const whole = s.match(/^\s*\{\{\s*value\s*(?:\|\s*(int|float|round)(?:\((\d+)\))?\s*)?\}\}\s*$/);
    if (whole) return conv(value, whole[1], whole[2]);
    return s.replace(/\{\{\s*value\s*(?:\|\s*(int|float|round)(?:\((\d+)\))?\s*)?\}\}/g, (_, f, d) => String(conv(value, f, d)));
  };
  const walk = (v: JSONValue): JSONValue => (typeof v === "string" ? sub(v) : Array.isArray(v) ? v.map(walk) : isObj(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)])) : v);
  return walk(data) as T;
}
function conv(value: number | string, f?: string, d?: string): number | string {
  const n = Number(value);
  if (!Number.isFinite(n)) return value;
  if (f === "int") return Math.trunc(n);
  if (f === "round") return d ? Number(n.toFixed(Number(d))) : Math.round(n);
  return n;
}

export function splitService(s: unknown): [string, string] | undefined {
  const m = typeof s === "string" ? s.match(/^([a-z_][a-z0-9_]*)\.([a-z_][a-z0-9_]*)$/) : null;
  return m ? [m[1]!, m[2]!] : undefined;
}

export interface Call { domain: string; service: string; data: Obj; ids: string[] }
export interface Ids { remote?: string; player?: string; keyboard?: string }

/** The service call an action stands for on a platform (`key`, `source`, `perform-action`), or `undefined` when there is none. */
export function callFor(a: Obj, p: Platform, ids: Ids, device?: string, value?: number | string): Call | undefined {
  const plat = (str(a.platform) as Platform | undefined) ?? p;
  const remote = str(a.remote_id) ?? ids.remote; const player = str(a.media_player_id) ?? ids.player;
  const dev = str(a.device) ?? device;
  const tr = transportOf(plat);
  if (a.action === "perform-action") {
    const sv = splitService(a.perform_action);
    if (!sv) return undefined;
    const data = fillValue(isObj(a.data) ? { ...a.data } : {}, value) as Obj;
    const out: string[] = [];
    const take = (v: unknown) => { if (typeof v === "string") out.push(v); else if (Array.isArray(v)) out.push(...v.filter((x): x is string => typeof x === "string")); };
    if (isObj(a.target)) take(a.target.entity_id);
    take(data.entity_id); delete data.entity_id;
    return { domain: sv[0], service: sv[1], data, ids: out };
  }
  if (a.action === "key") {
    const key = str(a.key);
    if (!key) return undefined;
    if (tr === "webos" && player) return { domain: "webostv", service: "button", data: { button: key }, ids: [player] };
    if (tr === "kodi" && player) return { domain: "kodi", service: "call_method", data: { method: key }, ids: [player] };
    if (tr === "unfolded" && remote) return { domain: "unfoldedcircle", service: "send_button_command", data: { button: key }, ids: [remote] };
    if (tr === "remote" && remote) return { domain: "remote", service: "send_command", data: { command: key, ...(dev ? { device: dev } : {}) }, ids: [remote] };
    return undefined;
  }
  if (a.action === "source") {
    const src = str(a.source);
    if (!src) return undefined;
    if (plat === "Android TV" && remote) return { domain: "remote", service: "turn_on", data: { activity: src }, ids: [remote] };
    if (plat === "Sony BRAVIA" && player) return { domain: "media_player", service: "play_media", data: { media_content_id: src, media_content_type: "app" }, ids: [player] };
    if (plat === "Kodi" && player) return { domain: "kodi", service: "call_method", data: { addonid: src, method: "Addons.ExecuteAddon" }, ids: [player] };
    if (player) return { domain: "media_player", service: "select_source", data: { source: src }, ids: [player] };
    return undefined;
  }
  return undefined;
}

/** The key a default key name stands for on a platform. */
export function defaultKey(name: string, p: Platform): string | undefined {
  const k = KEYS[name];
  if (!k) return undefined;
  switch (p) {
    case "Apple TV": return k.apple;
    case "Roku": return k.roku;
    case "LG webOS": return k.webos;
    case "Samsung TV": return k.samsung;
    case "Kodi": return k.kodi;
    case "Generic Remote": return k.generic ?? name;
    case "Unified Remote": case "Denon AVR": return undefined;
    default: return k.android;
  }
}
export function defaultSource(name: string, p: Platform): string | undefined {
  const s = SOURCES[name];
  if (!s) return undefined;
  return p === "Android TV" ? s.android : p === "Unified Remote" || p === "Denon AVR" || p === "Generic Remote" ? undefined : s.name;
}

/** Text typed in the keyboard dialog as service calls (Roku `Lit_` per character; Fire TV `input text`). */
export function textCalls(text: string, p: Platform, ids: Ids): Call[] {
  if (text === "") return [];
  if (p === "Roku" && ids.remote) return [...text.slice(0, 100)].map((ch) => ({ domain: "remote", service: "send_command", data: { command: `Lit_${ch}` }, ids: [ids.remote!] }));
  if (p === "Fire TV" && (ids.keyboard ?? ids.player)) return [{ domain: "androidtv", service: "adb_command", data: { command: `input text "${text.slice(0, 200).replace(/[^A-Za-z0-9 .,@_+:/-]/g, "").replace(/ /g, "%s")}"` }, ids: [(ids.keyboard ?? ids.player)!] }];
  return [];
}

/** Template-capable fields of the custom elements, in layout-agnostic order; only the first MAX are rendered. */
export const MAX_TEMPLATES = 8;
const isTpl = (v: unknown): v is string => typeof v === "string" && (v.includes("{{") || v.includes("{%"));
export function templatePaths(c: Obj): Set<string> {
  const out: string[] = [];
  (Array.isArray(c.custom_actions) ? c.custom_actions : []).forEach((el, i) => {
    if (!isObj(el)) return;
    for (const k of ["label", "icon", "unit_of_measurement", "value_template"]) if (isTpl(el[k])) out.push(`custom_actions[${i}].${k}`);
  });
  return new Set(out.slice(0, MAX_TEMPLATES));
}

const NAMED: Record<string, string> = { white: "#ffffff", black: "#000000", red: "#ff0000", green: "#008000", blue: "#0000ff", yellow: "#ffff00", orange: "#ffa500" };
export function elementColour(css: unknown, prop: "color" | "background"): string | undefined {
  if (typeof css !== "string") return undefined;
  const re = prop === "color" ? /(?:^|[;{\s])color\s*:\s*([^;}]+)/ : /(?:^|[;{\s])background(?:-color)?\s*:\s*([^;}]+)/;
  const m = css.match(re);
  if (!m) return undefined;
  const v = m[1]!.trim().toLowerCase();
  const h3 = v.match(/^#([0-9a-f]{3})$/); if (h3) return `#${[...h3[1]!].map((x) => x + x).join("")}`;
  if (/^#([0-9a-f]{6}|[0-9a-f]{8})$/.test(v)) return v;
  const rgb = v.match(/^rgba?\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)/);
  if (rgb) return `#${[rgb[1], rgb[2], rgb[3]].map((n) => Math.min(255, Number(n)).toString(16).padStart(2, "0")).join("")}`;
  const vr = v.match(/^var\(\s*(--[a-z-]+)/);
  if (vr) return ({ "--primary-color": "accent", "--primary-text-color": "primary", "--secondary-text-color": "secondary", "--error-color": "error", "--success-color": "success", "--warning-color": "warning" } as Record<string, string>)[vr[1]!];
  return NAMED[v];
}

/** `{{ hold_secs }}` in a momentary end / repeat action: the seconds the button has been held. */
export function withHold(a: Obj, secs: number): Obj {
  const walk = (v: JSONValue): JSONValue => {
    if (typeof v === "string") return /^\s*\{\{\s*hold_secs\s*\}\}\s*$/.test(v) ? secs : v.replace(/\{\{\s*hold_secs\s*\}\}/g, String(secs));
    return Array.isArray(v) ? v.map(walk) : isObj(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)])) : v;
  };
  return walk(a) as Obj;
}
