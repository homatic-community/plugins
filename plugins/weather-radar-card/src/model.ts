// Config model of weather-radar-card (Makin-Things / jpettitt, 4.x, with the 2.x/3.x names it still reads).
import type { ColorValue, HassEntity, RadarMapProps, RadarMarker } from "@homatic/sdk";

export type Obj = Record<string, unknown>;
export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
export const str = (v: unknown): string | undefined => (typeof v === "string" && v.trim() !== "" ? v.trim() : undefined);
export const num = (v: unknown): number | undefined => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : undefined;
};
export const bool = (v: unknown, d: boolean): boolean => (typeof v === "boolean" ? v : d);
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

type Scheme = NonNullable<RadarMapProps["colorScheme"]>;
const SCHEMES: Record<string, Scheme> = {
  original: "original", universalblue: "universalBlue", titan: "titan", twc: "twc", meteored: "meteored", nexrad: "nexrad", rainbow: "rainbow", darksky: "darkSky",
};
/** `data_source`: RainViewer (optionally with a 2.x colour scheme suffix); NOAA and DWD aren't drawn by the app. */
export function dataSource(v: unknown): { scheme: Scheme; unsupported?: string } {
  const s = str(v) ?? "RainViewer";
  const m = /^RainViewer(?:-(.+))?$/i.exec(s);
  if (m) return { scheme: SCHEMES[(m[1] ?? "universalblue").toLowerCase()] ?? "universalBlue" };
  return { scheme: "universalBlue", unsupported: s };
}

/** `past_minutes` (or the old `frame_count`) → RainViewer frames, 10 minutes apart, at most 2 hours. */
export function frameCount(cfg: Obj): number {
  const past = num(cfg.past_minutes);
  if (past !== undefined) return clamp(Math.round(past / 10) + 1, 1, 13);
  const n = num(cfg.frame_count);
  return n !== undefined ? clamp(Math.round(n), 1, 13) : 7;
}

type MapStyle = NonNullable<RadarMapProps["mapStyle"]>;
/** `map_style` + `theme_mode` → the app's base map (Apple Maps). */
export function mapStyle(cfg: Obj): MapStyle {
  const theme = str(cfg.theme_mode)?.toLowerCase();
  const themed: MapStyle = theme === "light" ? "light" : theme === "dark" ? "dark" : "auto";
  switch ((str(cfg.map_style) ?? "Auto").toLowerCase()) {
    case "light": case "grey": return "light";
    case "dark": case "greydark": return "dark";
    case "satellite": return "hybrid";
    default: return themed;
  }
}

/** `height` in px or vh (`'400px'`, `'50vh'`, a number); `square_map` makes it the card width. Default 400 px. */
export function mapHeight(cfg: Obj, width: number, viewportHeight: number): number {
  const h = cfg.height;
  const m = /^\s*(\d+(?:\.\d+)?)\s*(px|vh)?\s*$/.exec(typeof h === "number" ? String(h) : String(h ?? ""));
  if (m) return clamp(Math.round(m[2] === "vh" ? (Number(m[1]) / 100) * viewportHeight : Number(m[1])), 120, 1000);
  if (bool(cfg.square_map, false)) return clamp(Math.round(width), 120, 1000);
  return 400;
}

const NAMED: Record<string, ColorValue> = { red: "#f44336", green: "#4caf50", blue: "#2196f3", yellow: "#ffeb3b", orange: "#ff9800", purple: "#9c27b0", pink: "#e91e63", teal: "#009688", grey: "#9e9e9e", gray: "#9e9e9e", white: "#ffffff", black: "#000000", cyan: "#00bcd4" };
export const colour = (v: unknown): ColorValue | undefined => {
  const t = str(v)?.toLowerCase();
  if (!t) return undefined;
  const h3 = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(t);
  if (h3) return `#${h3[1]}${h3[1]}${h3[2]}${h3[2]}${h3[3]}${h3[3]}` as ColorValue;
  if (/^#([0-9a-f]{6}|[0-9a-f]{8})$/.test(t)) return t as ColorValue;
  return NAMED[t];
};

/** A position from an entity: `latitude`/`longitude` attributes (trackers, people, zones). */
export const entityPosition = (e: HassEntity | undefined): { latitude: number; longitude: number } | undefined => {
  const lat = num(e?.attributes.latitude), lon = num(e?.attributes.longitude);
  return e && e.state !== "unavailable" && lat !== undefined && lon !== undefined && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { latitude: lat, longitude: lon } : undefined;
};

export interface Markers { home: boolean; list: RadarMarker[]; track?: { latitude: number; longitude: number } }
/**
 * `markers` (default: one home marker; `[]` = none), plus the 2.x `show_marker` / `marker_latitude` fields.
 * `zone.home` (and the default) is the app's home marker: the plugin never learns where home is.
 */
export function markers(cfg: Obj, entity: (id: string) => HassEntity | undefined, iconOf: (e: HassEntity) => string): Markers {
  let entries: Obj[];
  if (Array.isArray(cfg.markers)) entries = cfg.markers.filter(isObj);
  else if (cfg.show_marker === false) entries = [];
  else if (num(cfg.marker_latitude) !== undefined && num(cfg.marker_longitude) !== undefined) entries = [{ latitude: cfg.marker_latitude, longitude: cfg.marker_longitude, icon: cfg.marker_icon }];
  else if (cfg.show_marker === true || cfg.markers === undefined) entries = [{ entity: "zone.home" }];
  else entries = [];
  const out: Markers = { home: false, list: [] };
  let trackEntity: Markers["track"], trackAny: Markers["track"];
  for (const m of entries.slice(0, 16)) {
    const id = str(m.entity);
    if (id === "zone.home" && num(m.latitude) === undefined) { out.home = true; continue; }
    const e = id ? entity(id) : undefined;
    const pos = entityPosition(e) ?? (num(m.latitude) !== undefined && num(m.longitude) !== undefined ? { latitude: num(m.latitude)!, longitude: num(m.longitude)! } : undefined);
    if (!pos || Math.abs(pos.latitude) > 90 || Math.abs(pos.longitude) > 180) continue;
    const iconName = str(m.icon);
    const icon = iconName && iconName.includes(":") ? iconName : e ? iconOf(e) : "mdi:map-marker";
    const label = str(m.name) ?? (e ? str(e.attributes.friendly_name) : undefined);
    const c = colour(m.color);
    const marker: RadarMarker = { ...pos, icon: icon.slice(0, 64), ...(c ? { color: c } : {}), ...(label ? { label: label.slice(0, 32) } : {}) };
    out.list.push(marker);
    if (m.track === "entity" && id && entityPosition(e) && !trackEntity) trackEntity = pos;
    if (m.track === true && !trackAny) trackAny = pos;
  }
  out.track = trackEntity ?? trackAny;
  return out;
}

/** `center_latitude` / `center_longitude`: numbers, or an entity id (its position). Undefined = HA home. */
export function center(cfg: Obj, entity: (id: string) => HassEntity | undefined): { latitude: number; longitude: number } | undefined {
  const pick = (v: unknown, key: "latitude" | "longitude") => {
    const n = num(v);
    if (n !== undefined) return n;
    const id = str(v);
    if (!id || id === "zone.home") return undefined;
    const e = entity(id);
    return entityPosition(e)?.[key] ?? num(e?.state);
  };
  const lat = pick(cfg.center_latitude, "latitude"), lon = pick(cfg.center_longitude, "longitude");
  return lat !== undefined && lon !== undefined && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { latitude: lat, longitude: lon } : undefined;
}

export interface Preset { name: string; latitude: number; longitude: number; zoom?: number }
export const presets = (cfg: Obj): Preset[] => (Array.isArray(cfg.presets) ? cfg.presets.filter(isObj) : []).slice(0, 12).flatMap((p, i) => {
  const lat = num(p.latitude), lon = num(p.longitude);
  return lat !== undefined && lon !== undefined && Math.abs(lat) <= 90 && Math.abs(lon) <= 180
    ? [{ name: str(p.name) ?? `View ${i + 1}`, latitude: lat, longitude: lon, zoom: num(p.zoom) }] : [];
});

/** Overlays of the original that need other services than RainViewer (shown as a note when turned on). */
export const OVERLAYS = ["show_wildfires", "show_earthquakes", "show_alerts", "show_lightning", "dwd_wind_flow"] as const;
export const overlaysOn = (cfg: Obj): string[] => [...OVERLAYS.filter((k) => cfg[k] === true), ...(str(cfg.dwd_wind) && cfg.dwd_wind !== "off" ? ["dwd_wind"] : [])];

/** RainViewer's Universal Blue scale, light to extreme (for the colour bar). */
export const COLOR_BAR: ColorValue[] = ["#88ddee", "#0099cc", "#0077aa", "#005588", "#ffee00", "#ffaa00", "#ff4400", "#c10000", "#ffaaff", "#ff77ff"];
export const SNOW_BAR: ColorValue[] = ["#ddeeff", "#bbddff", "#99ccff", "#77aaff", "#5588ff", "#3366ff"];
