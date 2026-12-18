import type { HassEntity } from "@homatic/sdk";
import type { Strings } from "./strings.ts";

export type Settings = Record<string, unknown>;

/** The program defaults of the original (its Default column). */
export const DEFAULTS: Settings = {
  shutter_preset: "roller-shutter", show_group_members: false, passive_mode: false, image_map: "/local/community/enhanced-shutter-card",
  rotate_slat_image: true, stretch_bottom_image: true, base_height_px: 150, base_width_px: 150, resize_height_pct: 100, resize_width_pct: 100,
  top_offset_pct: 0, bottom_offset_pct: 0, closing_direction: "down", buttons_position: "left", scale_texts: false, scale_buttons: false, scale_icons: true,
  name_position: "top", inline_header: false, invert_percentage_ui: false, invert_percentage_cover: false, invert_open_close_ui: false, invert_open_close_cover: false,
  invert_percentage_tilt_ui: false, invert_percentage_tilt_cover: false, tilt_angle_max: 180, tilt_angle_min: 0, partial_close_percentage: 0, offset_closed_percentage: 0,
  always_percentage: false, disable_end_buttons: false, button_up_hide_states: [], button_stop_hide_states: [], button_down_hide_states: [],
  show_window: true, show_name: true, show_opening: true, show_standard_buttons: true, show_open_close_slider: false, show_tilt_buttons: true, show_tilt_slider: true,
  show_partial_open_buttons: true, icons_position: "top",
};

/** The preset groups. Preset names are not applied (the entity's friendly name stays). */
export const PRESETS: Record<string, Settings> = {
  "roller-shutter": { rotate_slat_image: true },
  awning: { invert_open_close_ui: true, invert_percentage_ui: true, shutter_slat_image: "esc-awning.png", shutter_bottom_image: "esc-awning-bottom.png", bottom_offset_pct: 50, stretch_bottom_image: false, closing_direction: "down" },
  curtain: { closing_direction: "down", shutter_slat_image: "esc-curtain.png", shutter_bottom_image: "", rotate_slat_image: false },
  shade: { shutter_slat_image: "#00000080", closing_direction: "down" },
  blind: { closing_direction: "right", shutter_slat_image: "esc-awning.png", rotate_slat_image: false, windows_image: "esc-windows2.png", shutter_bottom_image: "" },
  compact: { show_window: false, show_name: true, show_opening: true, show_standard_buttons: true, show_open_close_slider: true, show_tilt_buttons: true, show_tilt_slider: true, show_partial_open_buttons: false },
};

const DEPRECATED: [string, string, boolean][] = [
  ["name_disabled", "show_name", true], ["opening_disabled", "show_opening", true], ["tilt_slider_only", "show_tilt_buttons", true],
  ["show_tilt", "show_tilt_slider", false], ["disable_standard_buttons", "show_standard_buttons", true], ["disable_partial_open_buttons", "show_partial_open_buttons", true],
  ["invert_percentage", "invert_percentage_cover", false], ["invert_open_close", "invert_open_close_ui", false],
];

/** Defaults, then the global preset, the global settings, the entity's preset and the entity's settings. */
export function resolve(global: Settings, local: Settings): Settings {
  const strip = (s: Settings) => {
    const o: Settings = { ...s };
    for (const [old, now, reverse] of DEPRECATED) if (old in o && !(now in o)) o[now] = reverse ? !o[old] : o[old];
    return o;
  };
  const g = strip(global), l = strip(local);
  const gp = PRESETS[String(g.shutter_preset ?? DEFAULTS.shutter_preset)] ?? {};
  const merged = { ...DEFAULTS, ...gp, ...g };
  const lp = typeof l.shutter_preset === "string" ? PRESETS[l.shutter_preset] ?? {} : {};
  return { ...merged, ...lp, ...l };
}

export const bool = (v: unknown, d = false) => (typeof v === "boolean" ? v : v === "true" ? true : v === "false" ? false : d);
export const int = (v: unknown, d: number) => { const n = Number(v); return Number.isFinite(n) ? Math.round(n) : d; };
export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

const NAMES: Record<string, string> = { red: "#ff0000", green: "#008000", blue: "#0000ff", white: "#ffffff", black: "#000000", grey: "#808080", gray: "#808080", brown: "#a52a2a", yellow: "#ffff00", orange: "#ffa500", skyblue: "#87ceeb", beige: "#f5f5dc" };
/** `#rrggbb` (alpha is blended away) of an HTML colour, undefined for file names. */
export function htmlColor(v: unknown): { hex: string; opacity: number } | undefined {
  if (typeof v !== "string") return undefined;
  const s = v.trim().toLowerCase();
  const h = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/.exec(s)?.[1];
  if (h) {
    const f = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
    return { hex: `#${f.slice(0, 6)}`, opacity: f.length === 8 ? parseInt(f.slice(6), 16) / 255 : 1 };
  }
  const m = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)(?:[\s,/]+([\d.]+))?/.exec(s);
  if (m) return { hex: `#${[m[1], m[2], m[3]].map((x) => clamp(Number(x), 0, 255).toString(16).padStart(2, "0")).join("")}`, opacity: m[4] ? Number(m[4]) : 1 };
  return NAMES[s] ? { hex: NAMES[s]!, opacity: 1 } : undefined;
}

/** The `/local/...` path of an image setting (a bare name lives in `image_map`), undefined if not usable. */
export function imagePath(name: unknown, map: unknown): string | undefined {
  if (typeof name !== "string" || name === "" || htmlColor(name)) return undefined;
  const p = name.includes("/") ? name : `${String(map).replace(/\/$/, "")}/${name}`;
  return /^\/local\/(?!.*\.\.)[A-Za-z0-9._~/-]+$/.test(p) ? p : undefined;
}

export interface Cover {
  /** 0 closed ... 100 open, after the device-level inversion and the closed offset. */
  position: number | undefined;
  tilt: number | undefined;
  state: string;
  canPosition: boolean;
  canTilt: boolean;
  moving: "opening" | "closing" | undefined;
}

export function readCover(e: HassEntity, o: Settings): Cover {
  const a = e.attributes as Record<string, unknown>;
  const feats = Number(a.supported_features ?? 0);
  const raw = typeof a.current_position === "number" ? a.current_position : undefined;
  let position = raw === undefined ? (e.state === "closed" ? 0 : e.state === "open" ? 100 : undefined) : bool(o.invert_percentage_cover) ? 100 - raw : raw;
  const off = clamp(int(o.offset_closed_percentage, 0), 0, 100);
  if (position !== undefined && position <= off && off > 0) position = 0;
  const rawTilt = typeof a.current_tilt_position === "number" ? a.current_tilt_position : undefined;
  const tilt = rawTilt === undefined ? undefined : bool(o.invert_percentage_tilt_cover) ? 100 - rawTilt : rawTilt;
  return {
    position, tilt, state: e.state,
    canPosition: raw !== undefined || (feats & 4) !== 0,
    canTilt: rawTilt !== undefined || (feats & 128) !== 0 || (feats & 16) !== 0,
    moving: e.state === "opening" || e.state === "closing" ? e.state : undefined,
  };
}

/** The state keywords used by `button_*_hide_states`. */
export function stateKey(c: Cover): string {
  if (c.moving) return c.moving;
  if (c.position === 0 || c.state === "closed") return "closed";
  if (c.position === undefined || c.position === 100) return "open";
  return "partial_open";
}

/** Percentage shown to the user (`invert_percentage_ui` flips it). */
export const uiPercent = (p: number, o: Settings) => (bool(o.invert_percentage_ui) ? 100 - p : p);

/** The position text: Open / Closed / a percentage, with the original's UI inversions. */
export function openingText(c: Cover, o: Settings, s: Strings): string {
  if (c.moving) {
    const m = bool(o.invert_open_close_ui) ? (c.moving === "opening" ? "closing" : "opening") : c.moving;
    return m === "opening" ? s.opening : s.closing;
  }
  if (c.position === undefined) return s.unavailable;
  const p = uiPercent(c.position, o);
  if (!bool(o.always_percentage)) {
    if (c.position === 100) return bool(o.invert_open_close_ui) ? s.closed : s.open;
    if (c.position === 0) return bool(o.invert_open_close_ui) ? s.open : s.closed;
  }
  return `${p}%`;
}

/** Position to send for a UI percentage. */
export const toDevice = (position: number, o: Settings) => (bool(o.invert_percentage_cover) ? 100 - position : position);
export const tiltToDevice = (tilt: number, o: Settings) => (bool(o.invert_percentage_tilt_cover) ? 100 - tilt : tilt);

export function tiltAngle(tilt: number, o: Settings): number {
  const lo = int(o.tilt_angle_min, 0), hi = int(o.tilt_angle_max, 180);
  const t = bool(o.invert_percentage_tilt_ui) ? 100 - tilt : tilt;
  return Math.round(lo + ((hi - lo) * t) / 100);
}
