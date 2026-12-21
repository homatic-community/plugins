// Pure helpers: button keys, overrides, CSS-ish styles and colours, names, volume target.
import type { HassEntity, JSONValue } from "@homatic/sdk";

export interface KeyOverride { service?: string; data?: Record<string, JSONValue>; icon?: string; style?: string }
export interface Source { icon?: string; name?: string }
export interface Channel { image?: string; number?: string | number }
export interface NamePart { type?: string; text?: string }
export interface Config {
  entity?: string; name?: string | NamePart | NamePart[]; mac?: string; broadcast_address?: string; broadcast_port?: number | string; ampli_entity?: string;
  colors?: { buttons?: string; texts?: string; text?: string; background?: string; border?: string };
  channels?: Channel[]; sources?: Source[]; color_buttons?: boolean | string; keys?: Record<string, KeyOverride>;
  dimensions?: { scale?: number | string; border_width?: number | string }; tv_name_color?: string;
}

export const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "UP", "LEFT", "ENTER", "RIGHT", "BACK", "DOWN", "EXIT", "RED", "GREEN", "YELLOW", "BLUE", "HOME", "CHANNELUP", "MUTE", "INFO", "CHANNELDOWN", "PLAY", "PAUSE", "STOP", "REWIND", "RECORD", "FAST_FOWARD", "POWER", "VOLUME_UP", "VOLUME_DOWN"] as const;
export type Key = (typeof KEYS)[number];

/** Commands of the media buttons (`webostv.command`). */
export const MEDIA_COMMANDS: Record<string, string> = {
  PLAY: "media.controls/play", PAUSE: "media.controls/pause", STOP: "media.controls/stop", REWIND: "media.controls/rewind",
  RECORD: "media.controls/Record", FAST_FOWARD: "media.controls/fastForward",
};

export const SOUND_OUTPUTS: { id: string; icon: string; label: string }[] = [
  { id: "tv_speaker", icon: "mdi:television-classic", label: "TV" },
  { id: "tv_external_speaker", icon: "mdi:television-speaker", label: "TV + optical" },
  { id: "tv_speaker_headphone", icon: "mdi:headphones", label: "TV + headphones" },
  { id: "external_optical", icon: "mdi:audio-input-stereo-minijack", label: "Optical" },
  { id: "external_arc", icon: "mdi:hdmi-port", label: "HDMI ARC" },
  { id: "lineout", icon: "mdi:audio-input-rca", label: "Line out" },
  { id: "headphone", icon: "mdi:headphones", label: "Headphones" },
  { id: "bt_soundbar", icon: "mdi:bluetooth-audio", label: "Bluetooth" },
];

export const DEFAULT_SOURCES: Source[] = [
  { icon: "mdi:netflix", name: "Netflix" }, { icon: "amazon", name: "Prime Video" }, { icon: "disney", name: "Disney+" }, { icon: "dazn", name: "DAZN" },
];
/** Vendor logos the original draws itself: shown as the app's name instead. */
export const LOGO_ICONS: Record<string, string> = { disney: "mdi:movie-star", dazn: "mdi:soccer", nowtv: "mdi:television-play", amazon: "mdi:play-box-outline" };

export const isObj = (v: unknown): v is Record<string, JSONValue> => typeof v === "object" && v !== null && !Array.isArray(v);

export function override(c: Config, key: string): KeyOverride {
  const k = c.keys?.[key];
  return isObj(k) ? (k as KeyOverride) : {};
}

export function splitService(s: unknown): [string, string] | undefined {
  if (typeof s !== "string") return undefined;
  const m = s.trim().match(/^([a-z_][a-z0-9_]*)\.([a-z_][a-z0-9_]*)$/);
  return m ? [m[1]!, m[2]!] : undefined;
}

/** Entity ids named in a service's data (`entity_id`, `target.entity_id`), else `fallback`. */
export function targetsOf(data: Record<string, JSONValue> | undefined, fallback: string): { data: Record<string, JSONValue>; ids: string[] } {
  const d: Record<string, JSONValue> = { ...(isObj(data) ? data : {}) };
  const ids: string[] = [];
  const take = (v: unknown) => { if (typeof v === "string") ids.push(v); else if (Array.isArray(v)) ids.push(...v.filter((x): x is string => typeof x === "string")); };
  take(d.entity_id); delete d.entity_id;
  if (isObj(d.target)) take(d.target.entity_id);
  delete d.target;
  return { data: d, ids: ids.length > 0 ? [...new Set(ids)] : [fallback] };
}

const NAMED: Record<string, string> = { white: "#ffffff", black: "#000000", red: "#ff0000", green: "#008000", blue: "#0000ff", yellow: "#ffff00", orange: "#ffa500", gray: "#808080", grey: "#808080", purple: "#800080", pink: "#ffc0cb", cyan: "#00ffff", lime: "#00ff00", brown: "#a52a2a" };
const VARS: Record<string, string> = { "--primary-color": "accent", "--accent-color": "accent", "--primary-text-color": "primary", "--secondary-text-color": "secondary", "--error-color": "error", "--warning-color": "warning", "--success-color": "success" };
const TOKENS = ["primary", "secondary", "accent", "on", "off", "success", "warning", "error"];

/** A CSS colour (hex, rgb(), a name, a theme variable) as a Homatic colour, else `undefined`. */
export function colour(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  const s = v.trim().toLowerCase();
  if (TOKENS.includes(s)) return s;
  const h3 = s.match(/^#([0-9a-f]{3})$/);
  if (h3) return `#${[...h3[1]!].map((x) => x + x).join("")}`;
  if (/^#([0-9a-f]{6}|[0-9a-f]{8})$/.test(s)) return s;
  const vr = s.match(/^var\(\s*(--[a-z-]+)/);
  if (vr) return VARS[vr[1]!];
  const rgb = s.match(/^rgba?\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)/);
  if (rgb) return `#${[rgb[1], rgb[2], rgb[3]].map((n) => Math.min(255, Number(n)).toString(16).padStart(2, "0")).join("")}`;
  return NAMED[s];
}

/** The `color` and `background-color` of an override's CSS; everything else in it is ignored. */
export function parseStyle(css: unknown): { color?: string; background?: string } {
  const out: { color?: string; background?: string } = {};
  if (typeof css !== "string") return out;
  for (const decl of css.split(";")) {
    const i = decl.indexOf(":");
    if (i < 0) continue;
    const prop = decl.slice(0, i).trim().toLowerCase();
    const val = decl.slice(i + 1).trim();
    if (prop === "color") out.color = colour(val) ?? out.color;
    else if (prop === "background-color" || prop === "background") out.background = colour(val) ?? out.background;
  }
  return out;
}

/** `scale` (default 1, kept between 0.5 and 1.5) and `border_width` (`3px` or 3). */
export function dims(c: Config): { scale: number; border: number } {
  const s = Number(c.dimensions?.scale);
  const b = parseFloat(String(c.dimensions?.border_width ?? "1"));
  return { scale: Number.isFinite(s) && s > 0 ? Math.min(1.5, Math.max(0.5, s)) : 1, border: Number.isFinite(b) ? Math.min(8, Math.max(0, b)) : 1 };
}

/** Which entity the volume buttons use: the receiver while the TV outputs to it, else the TV. */
export function volumeTarget(c: Config, tv: HassEntity, amp: HassEntity | undefined): { id: string; level: number } {
  const out = tv.attributes.sound_output;
  const viaAmp = typeof c.ampli_entity === "string" && c.ampli_entity !== "" && (out === "external_arc" || out === "external_optical");
  if (viaAmp && amp) return { id: c.ampli_entity!, level: Math.round(Number(amp.attributes.volume_level) * 200) / 2 };
  return { id: c.entity!, level: Math.round(Number(tv.attributes.volume_level) * 100) };
}

export interface NameCtx { entityName: string; area?: string; floor?: string }
/** The TV title: a string, one part or a list of parts (`entity`, `area`, `floor`, `text`; device parts aren't available). */
export function titleOf(name: Config["name"], ctx: NameCtx): string {
  if (name === undefined || name === null || name === "") return "";
  if (typeof name === "string") return name;
  const parts = Array.isArray(name) ? name : [name];
  return parts.map((p) => {
    if (!isObj(p)) return "";
    switch (p.type) {
      case "entity": return ctx.entityName;
      case "area": return ctx.area ?? "";
      case "floor": return ctx.floor ?? "";
      case "text": return typeof p.text === "string" ? p.text : "";
      default: return "";
    }
  }).join(" ").replace(/\s+/g, " ").trim();
}
