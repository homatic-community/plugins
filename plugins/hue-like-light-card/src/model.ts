import type { HassEntity, JSONValue } from "@homatic/sdk";
import type { Strings } from "./strings.ts";

export interface EntityConf { entity: string; title?: string; icon?: string }
export interface SceneConf { entity: string; title?: string; icon?: string; color?: string; activation?: string; activationData?: Record<string, JSONValue> }
export interface Config {
  entity?: string;
  entities?: (string | EntityConf)[];
  groupEntity?: string;
  switchOnScene?: string;
  title?: string;
  description?: string | false;
  icon?: string;
  iconSize?: string | number;
  showSwitch?: boolean;
  slider?: string;
  scenes?: (string | SceneConf)[];
  allowZero?: boolean;
  liveUpdate?: boolean;
  defaultColor?: string;
  offColor?: string;
  hueScreenBgColor?: string;
  isVisible?: boolean;
  onClickAction?: string; onClickData?: JSONValue;
  offClickAction?: string; offClickData?: JSONValue;
  onHoldAction?: string; onHoldData?: JSONValue;
  offHoldAction?: string; offHoldData?: JSONValue;
}

export const isLight = (id: string) => id.startsWith("light.") || id.startsWith("switch.");

/** The lights the config names (entity, entities), in order, without duplicates. */
export function lightsOf(config: Config): EntityConf[] {
  const out: EntityConf[] = [];
  const add = (e: string | EntityConf | undefined) => {
    const c = typeof e === "string" ? { entity: e } : e;
    if (c && typeof c.entity === "string" && isLight(c.entity) && !out.some((o) => o.entity === c.entity)) out.push(c);
  };
  add(config.entity);
  for (const e of Array.isArray(config.entities) ? config.entities : []) add(e);
  return out;
}

export function scenesOf(config: Config): SceneConf[] {
  if (!Array.isArray(config.scenes)) return [];
  return config.scenes.map((s) => (typeof s === "string" ? { entity: s } : s)).filter((s): s is SceneConf => !!s && typeof s.entity === "string" && s.entity.startsWith("scene."));
}

const NAMES: Record<string, string> = {
  black: "#000000", white: "#ffffff", red: "#ff0000", green: "#008000", blue: "#0000ff", yellow: "#ffff00", orange: "#ffa500", purple: "#800080",
  pink: "#ffc0cb", gray: "#808080", grey: "#808080", cyan: "#00ffff", magenta: "#ff00ff", lime: "#00ff00", gold: "#ffd700", brown: "#a52a2a",
  navy: "#000080", teal: "#008080", salmon: "#fa8072", coral: "#ff7f50", violet: "#ee82ee", indigo: "#4b0082", turquoise: "#40e0d0",
  darkgoldenrod: "#b8860b", darkseagreen: "#8fbc8f", crimson: "#dc143c", tomato: "#ff6347", orchid: "#da70d6", skyblue: "#87ceeb",
  warm: "#ffd18a", cold: "#cfe3ff", cyan2: "#00ffff",
};
const h2 = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");

/** A colour of the original (hex, rgb(), rgba(), a name, warm, cold) as `#rrggbb`; `theme-color` is the app's accent. */
export function colorOf(v: unknown, fallback: string): string {
  if (typeof v !== "string") return fallback;
  const s = v.trim().toLowerCase();
  if (s === "theme-color") return "accent";
  const hex = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/.exec(s);
  if (hex) { const h = hex[1]!; return h.length <= 4 ? `#${h.slice(0, 3).split("").map((c) => c + c).join("")}` : `#${h.slice(0, 6)}`; }
  const rgb = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/.exec(s);
  if (rgb) return `#${h2(Number(rgb[1]))}${h2(Number(rgb[2]))}${h2(Number(rgb[3]))}`;
  return NAMES[s] ?? fallback;
}

export function hsToHex(h: number, s: number, l = 50): string {
  const sat = s / 100, light = l / 100, a = sat * Math.min(light, 1 - light);
  const f = (n: number) => { const k = (n + h / 30) % 12; return light - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return `#${h2(f(0) * 255)}${h2(f(8) * 255)}${h2(f(4) * 255)}`;
}

export function rgbToHs(r: number, g: number, b: number): [number, number] {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d > 0) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [Math.round((h * 60 + 360) % 360), Math.round(mx === 0 ? 0 : (d / mx) * 100)];
}

const kelvinHex = (k: number): string => {
  const t = Math.min(1, Math.max(0, (k - 2000) / 4500));
  const warm = [255, 169, 87], cool = [166, 209, 255];
  return `#${warm.map((w, i) => h2(w + (cool[i]! - w) * t)).join("")}`;
};

export const isOn = (e: HassEntity) => e.state === "on";
export const supports = (e: HassEntity, ...modes: string[]) => Array.isArray(e.attributes.supported_color_modes) && e.attributes.supported_color_modes.some((m) => modes.includes(String(m)));
export const hasBrightness = (e: HassEntity) => e.entity_id.startsWith("light.") && (supports(e, "brightness", "color_temp", "hs", "xy", "rgb", "rgbw", "rgbww", "white") || typeof e.attributes.brightness === "number");
const num = (v: unknown) => (typeof v === "number" ? v : Number(v));

/** The colour of one light: its rgb, hs or temperature. */
export function lightColor(e: HassEntity): string | undefined {
  const a = e.attributes;
  if (Array.isArray(a.rgb_color) && a.rgb_color.length >= 3) return `#${h2(num(a.rgb_color[0]))}${h2(num(a.rgb_color[1]))}${h2(num(a.rgb_color[2]))}`;
  if (Array.isArray(a.hs_color) && a.hs_color.length >= 2) return hsToHex(num(a.hs_color[0]), num(a.hs_color[1]), 100 - num(a.hs_color[1]) / 2);
  if (a.color_temp_kelvin !== undefined && a.color_temp_kelvin !== null) return kelvinHex(num(a.color_temp_kelvin));
  return undefined;
}

/** Average colour of the lit lights (`#rrggbb`), or undefined when none has a colour. */
export function averageColor(lit: HassEntity[]): string | undefined {
  const cols = lit.map(lightColor).filter((c): c is string => !!c);
  if (!cols.length) return undefined;
  const sum = [0, 0, 0];
  for (const c of cols) for (let i = 0; i < 3; i++) sum[i]! += parseInt(c.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${sum.map((x) => h2(x / cols.length)).join("")}`;
}

export const brightnessPct = (e: HassEntity): number => Math.round((num(e.attributes.brightness) * 100) / 255);

/** The default description by the number of lit lights. */
export function describe(on: number, total: number, s: Strings): string {
  return on === 0 ? s.allOff : on === total ? (total === 1 ? s.oneOn : s.allOn) : s.someOn(on, total);
}

/** `{{ light.x }}` (state) and `{{ light.x.brightness }}` (attribute, else the state) in a text. */
export function fillText(text: string, byId: Record<string, HassEntity | undefined>, lit: number | undefined): string {
  const filled = text.replace(/\{\{\s*([a-z_]+\.[a-z0-9_]+)(?:\.([a-z0-9_]+))?\s*\}\}/gi, (_m, id: string, attr: string | undefined) => {
    const e = byId[id];
    if (!e) return "unavailable";
    const v = attr ? e.attributes[attr] : undefined;
    return v !== undefined && v !== null && v !== "" ? String(v) : e.state;
  });
  return lit === undefined ? filled : filled.replace(/%s/g, String(lit));
}

export function iconScale(v: unknown): number {
  if (v === "big") return 2;
  if (v === "small") return 1;
  const n = typeof v === "number" ? v : parseFloat(String(v));
  return Number.isFinite(n) && n > 0 ? n : 1.41666667;
}

/** The scene name without the card title when it starts with it. */
export function sceneTitle(scene: SceneConf, e: HassEntity | undefined, title: string): string {
  if (scene.title) return scene.title;
  const name = String(e?.attributes.friendly_name ?? scene.entity);
  return title && name.toLowerCase().startsWith(title.toLowerCase()) && name.length > title.length ? name.slice(title.length).replace(/^[\s\-–:]+/, "") : name;
}
