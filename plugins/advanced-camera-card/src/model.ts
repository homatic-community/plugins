// Config model of advanced-camera-card (and its old name, frigate-card): cameras, views, menu, PTZ, elements.
import type { HassEntity, JSONValue } from "@homatic/sdk";

export type Obj = Record<string, unknown>;
export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
export const str = (v: unknown): string | undefined => (typeof v === "string" && v.trim() !== "" ? v.trim() : undefined);
export const bool = (v: unknown, d: boolean): boolean => (typeof v === "boolean" ? v : d);
export const num = (v: unknown): number | undefined => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : undefined;
};
const strs = (v: unknown): string[] => (Array.isArray(v) ? v.map(str).filter((x): x is string => !!x) : str(v) ? [str(v)!] : []);
export const at = (o: unknown, ...keys: string[]): unknown => keys.reduce<unknown>((v, k) => (isObj(v) ? v[k] : undefined), o);

export type View = "live" | "clips" | "snapshots" | "image" | "viewer";
export type PtzDir = "left" | "right" | "up" | "down" | "zoom_in" | "zoom_out" | "home";
export const PTZ_DIRS: PtzDir[] = ["left", "right", "up", "down", "zoom_in", "zoom_out", "home"];

export interface Camera {
  key: string;
  entity?: string;
  title: string;
  icon: string;
  /** Frigate camera name and instance (MQTT client id), when the camera is a Frigate one. */
  frigate?: { name: string; instance: string; labels: string[]; zones: string[] };
  /** `live_provider: image` shows refreshed snapshots instead of the stream. */
  snapshot: boolean;
  refreshSeconds: number;
  ptz: Obj;
  triggers: string[];
  hidden: boolean;
}

/** `cameras[]` with the defaults of the original: title/icon from the entity, Frigate names from its attributes. */
export function parseCameras(cfg: Obj, entity: (id: string | undefined) => HassEntity | undefined): Camera[] {
  const list = Array.isArray(cfg.cameras) ? cfg.cameras.filter(isObj) : [];
  return list.slice(0, 16).map((c, i) => {
    const id = str(c.camera_entity) ?? str(c.webrtc_card && at(c, "webrtc_card", "entity"));
    const e = entity(id);
    const fr = isObj(c.frigate) ? c.frigate : {};
    const attrName = str(e?.attributes.camera_name);
    const name = str(fr.camera_name) ?? attrName;
    const instance = str(fr.client_id) ?? str(e?.attributes.client_id) ?? "frigate";
    const provider = str(c.live_provider) ?? "auto";
    return {
      key: str(c.id) ?? id ?? `camera-${i}`,
      entity: id,
      title: str(c.title) ?? str(e?.attributes.friendly_name) ?? (name ? name.replace(/_/g, " ") : id ?? `Camera ${i + 1}`),
      icon: str(c.icon) ?? str(e?.attributes.icon) ?? "mdi:video",
      frigate: name ? { name, instance, labels: strs(fr.labels), zones: strs(fr.zones) } : undefined,
      snapshot: provider === "image",
      refreshSeconds: Math.max(5, num(at(c, "image", "refresh_seconds")) ?? num(at(cfg, "image", "refresh_seconds")) ?? 5),
      ptz: isObj(c.ptz) ? c.ptz : {},
      triggers: strs(at(c, "triggers", "entities")),
      hidden: bool(c.hide, false),
    };
  });
}

/** `view.default`; views the app can't show (recordings, timeline, diagnostics…) fall back to live. */
export function defaultView(cfg: Obj, frigate: boolean): View {
  const v = str(at(cfg, "view", "default"));
  if (v === "image") return "image";
  if (frigate && (v === "clips" || v === "snapshots")) return v;
  if (frigate && (v === "clip" || v === "snapshot")) return "viewer";
  return "live";
}

/** `dimensions`: the media height for a card width (aspect ratio "16:9", "16 / 9", "4:3"…, or a fixed px height). */
export function mediaHeight(cfg: Obj, width: number): number {
  const fixed = /^\s*(\d+(?:\.\d+)?)\s*px\s*$/.exec(String(at(cfg, "dimensions", "height") ?? ""));
  if (fixed) return clamp(Number(fixed[1]), 80, 1000);
  const m = /^\s*(\d+(?:\.\d+)?)\s*[:/]\s*(\d+(?:\.\d+)?)\s*$/.exec(String(at(cfg, "dimensions", "aspect_ratio") ?? "16:9"));
  const ratio = m && Number(m[1]) > 0 && Number(m[2]) > 0 ? Number(m[1]) / Number(m[2]) : 16 / 9;
  return clamp(Math.round(width / ratio), 80, 1000);
}
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export type MenuStyle = "none" | "hidden" | "overlay" | "outside";
export function menuStyle(cfg: Obj): MenuStyle {
  const s = str(at(cfg, "menu", "style")) ?? "hidden";
  return s === "none" || s === "outside" || s === "overlay" ? s : s === "hover" || s === "hover-card" ? "overlay" : "hidden";
}
export type MenuPosition = "top" | "bottom" | "left" | "right";
export const menuPosition = (cfg: Obj): MenuPosition => {
  const p = str(at(cfg, "menu", "position"));
  return p === "bottom" || p === "left" || p === "right" ? p : "top";
};

export type ButtonId = "frigate" | "cameras" | "display_mode" | "live" | "clips" | "snapshots" | "image" | "ptz_controls" | "ptz_home" | "fullscreen" | "expand";
/** Built-in buttons the app supports, in the original's order, with their default enabled state and icon. */
export const BUTTONS: { id: ButtonId; enabled: boolean; icon: string }[] = [
  { id: "frigate", enabled: true, icon: "mdi:cctv" },
  { id: "cameras", enabled: true, icon: "mdi:video-switch" },
  { id: "display_mode", enabled: true, icon: "mdi:grid" },
  { id: "live", enabled: true, icon: "mdi:cctv" },
  { id: "clips", enabled: true, icon: "mdi:filmstrip" },
  { id: "snapshots", enabled: true, icon: "mdi:camera" },
  { id: "image", enabled: false, icon: "mdi:image" },
  { id: "ptz_controls", enabled: false, icon: "mdi:pan" },
  { id: "ptz_home", enabled: false, icon: "mdi:home" },
  { id: "fullscreen", enabled: true, icon: "mdi:fullscreen" },
  { id: "expand", enabled: false, icon: "mdi:arrow-expand-all" },
];

export interface MenuButton { id: ButtonId | `element-${number}`; icon: string; priority: number; element?: Obj }
/** Enabled buttons sorted by `priority` (higher first, like the original; ties keep the built-in order). */
export function menuButtons(cfg: Obj, ctx: { cameras: number; frigate: boolean; ptz: boolean }, elements: Obj[]): MenuButton[] {
  const conf = isObj(at(cfg, "menu", "buttons")) ? (at(cfg, "menu", "buttons") as Obj) : {};
  const out: (MenuButton & { order: number })[] = [];
  BUTTONS.forEach((b, i) => {
    const c = isObj(conf[b.id]) ? (conf[b.id] as Obj) : {};
    if (!bool(c.enabled, b.enabled)) return;
    if ((b.id === "cameras" || b.id === "display_mode") && ctx.cameras < 2) return;
    if ((b.id === "clips" || b.id === "snapshots") && !ctx.frigate) return;
    if ((b.id === "ptz_controls" || b.id === "ptz_home") && !ctx.ptz) return;
    out.push({ id: b.id, icon: str(c.icon) ?? b.icon, priority: num(c.priority) ?? 50, order: i });
  });
  elements.forEach((e, i) => {
    out.push({ id: `element-${i}`, icon: str(e.icon) ?? "mdi:gesture-tap", priority: num(e.priority) ?? 50, order: 100 + i, element: e });
  });
  return out.sort((a, b) => b.priority - a.priority || a.order - b.order).map(({ order: _o, ...b }) => b);
}

const MENU_ELEMENTS = ["custom:advanced-camera-card-menu-icon", "custom:advanced-camera-card-menu-state-icon", "custom:frigate-card-menu-icon", "custom:frigate-card-menu-state-icon"];
export const isMenuElement = (e: Obj) => MENU_ELEMENTS.includes(String(e.type));
export const isStateMenuElement = (e: Obj) => String(e.type).endsWith("-menu-state-icon");

/** Element `conditions` (v7 list form and the v4/v5 object form): view, camera and entity state. */
export function conditionsMet(c: unknown, ctx: { view: View; camera: string; state: (id: string) => string | undefined }): boolean {
  if (c === undefined) return true;
  if (isObj(c)) {
    if (c.view !== undefined && !strs(c.view).includes(ctx.view)) return false;
    if (c.camera !== undefined && !strs(c.camera).includes(ctx.camera)) return false;
    if (Array.isArray(c.state)) return c.state.filter(isObj).every((s) => stateOk(s, ctx.state));
    return true;
  }
  if (!Array.isArray(c)) return true;
  return c.filter(isObj).every((x) => {
    switch (x.condition) {
      case "view": return strs(x.views).includes(ctx.view);
      case "camera": return strs(x.cameras).includes(ctx.camera);
      case "state": return stateOk(x, ctx.state);
      default: return true;
    }
  });
}
function stateOk(x: Obj, state: (id: string) => string | undefined): boolean {
  const id = str(x.entity);
  if (!id) return true;
  const s = state(id);
  if (x.state !== undefined && !strs(x.state).includes(String(s))) return false;
  if (x.state_not !== undefined && strs(x.state_not).includes(String(s))) return false;
  return true;
}

/** Position of a picture element from its `style.left`/`top` percentages (centre of the element, like the original). */
export function elementPosition(e: Obj): { x: number; y: number } {
  const pct = (v: unknown, d: number) => { const m = /^\s*(-?\d+(?:\.\d+)?)\s*%\s*$/.exec(String(v ?? "")); return m ? clamp(Number(m[1]) / 100, 0, 1) : d; };
  const s = isObj(e.style) ? e.style : {};
  return { x: pct(s.left, 0.5), y: pct(s.top, 0.5) };
}

/** One PTZ action: the camera's `ptz.actions_<dir>` (or `_start`/`_stop` for continuous moves), else Frigate's. */
export interface PtzActions { tap?: Obj; start?: Obj; stop?: Obj; frigate?: { start: Record<string, JSONValue>; stop?: Record<string, JSONValue> } }
/** `frigateFeatures`: what `frigate/ptz/info` reports (`pt`, `zoom`, …); Frigate PTZ only where the camera has it. */
export function ptzActions(cam: Camera, dir: PtzDir, frigateFeatures: readonly string[] = []): PtzActions | undefined {
  const a = (k: string) => (isObj(cam.ptz[k]) ? (cam.ptz[k] as Obj) : undefined);
  const tap = a(`actions_${dir}`), start = a(`actions_${dir}_start`), stop = a(`actions_${dir}_stop`);
  if (tap || start) return { tap, start, stop };
  if (!cam.frigate || !cam.entity || dir === "home") return undefined;
  const zoom = dir === "zoom_in" || dir === "zoom_out";
  if (!frigateFeatures.includes(zoom ? "zoom" : "pt")) return undefined;
  return { frigate: { start: { action: zoom ? "zoom" : "move", argument: zoom ? dir.slice(5) : dir }, stop: { action: "stop" } } };
}
/** `ptz.presets`: name → action. */
export const ptzPresets = (cam: Camera): { name: string; action: Obj }[] =>
  isObj(cam.ptz.presets) ? Object.entries(cam.ptz.presets as Obj).filter(([, v]) => isObj(v)).map(([name, v]) => ({ name, action: v as Obj })) : [];
export const ptzMode = (cfg: Obj): "on" | "off" | "auto" => {
  const m = str(at(cfg, "live", "controls", "ptz", "mode"));
  return m === "on" || m === "off" ? m : "auto";
};

/** A Frigate event as `frigate/events/get` returns it (the app strips thumbnails). */
export interface FrigateEvent {
  id: string; camera: string; label: string; sub_label?: string | [string, number] | null; zones?: string[];
  start_time: number; end_time?: number | null; has_clip: boolean; has_snapshot: boolean;
  retain_indefinitely?: boolean; top_score?: number | null; data?: { top_score?: number; score?: number } | null;
}
export const isEvent = (v: unknown): v is FrigateEvent => isObj(v) && typeof v.id === "string" && typeof v.start_time === "number";
export const eventScore = (e: FrigateEvent): number | undefined => {
  const s = e.data?.top_score ?? e.top_score ?? e.data?.score;
  return typeof s === "number" ? Math.round(s * 100) : undefined;
};
export const eventTitle = (e: FrigateEvent): string => {
  const sub = Array.isArray(e.sub_label) ? e.sub_label[0] : e.sub_label;
  const l = String(e.label ?? "");
  const label = l.charAt(0).toUpperCase() + l.slice(1).replace(/_/g, " ");
  return sub ? `${label}: ${sub}` : label;
};

/** The `frigate/events/get` message for a camera and a media type (`clips` → only events with clips, …). */
export function eventsQuery(cam: Camera | undefined, kind: "all" | "clips" | "snapshots", limit: number): Record<string, JSONValue> | null {
  if (!cam?.frigate) return null;
  const m: Record<string, JSONValue> = { type: "frigate/events/get", instance_id: cam.frigate.instance, cameras: [cam.frigate.name], limit };
  if (cam.frigate.labels.length) m.labels = cam.frigate.labels;
  if (cam.frigate.zones.length) m.zones = cam.frigate.zones;
  if (kind === "clips") m.has_clip = true;
  if (kind === "snapshots") m.has_snapshot = true;
  return m;
}

/** Thumbnail strip placement in the live view (`live.controls.thumbnails.mode`). */
export const thumbnailsMode = (cfg: Obj, path: string[]): "none" | "above" | "below" | "left" | "right" => {
  const m = str(at(cfg, ...path, "controls", "thumbnails", "mode"));
  return m === "above" || m === "below" || m === "left" || m === "right" ? m : "none";
};
export const eventsMediaType = (cfg: Obj): "all" | "clips" | "snapshots" => {
  const m = str(at(cfg, "live", "controls", "thumbnails", "events_media_type"));
  return m === "clips" || m === "snapshots" ? m : "all";
};
