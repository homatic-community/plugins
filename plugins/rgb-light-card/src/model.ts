import type { JSONValue } from "@homatic/sdk";
import type { Strings } from "./strings.ts";

export interface ColorConfig {
  type?: string;
  entity_id?: string;
  icon_color?: string;
  label?: string;
  action?: string;
  service?: string;
  service_data?: Record<string, JSONValue>;
  data?: Record<string, JSONValue>;
  [k: string]: JSONValue | undefined;
}
export interface Config {
  entity?: string;
  colors?: ColorConfig[];
  justify?: string;
  size?: number | string;
  label_size?: number | string;
  hide_when_off?: boolean;
}

/** The original's migration of old keys (call-service / service / service_data). */
export function migrate(c: ColorConfig): ColorConfig {
  const o: ColorConfig = { ...c };
  if (o.type === "call-service") o.type = "action";
  if (o.service !== undefined) { o.action = o.service as string; delete o.service; }
  if (o.service_data !== undefined) { o.data = o.service_data; delete o.service_data; }
  return o;
}

/** The config error the original throws, if any. */
export function validate(config: Config, s: Strings): string | undefined {
  if (!Array.isArray(config.colors)) return s.noColors;
  if (config.entity && !config.entity.startsWith("light.")) return s.mustBeLight(config.entity);
  for (const [i, raw] of config.colors.entries()) {
    const c = migrate(raw ?? {});
    const type = c.type || "light";
    if (type !== "light" && type !== "action") return s.colorType(i, type);
    if (type === "light" && !config.entity && !c.entity_id) return s.colorEntity(i);
    if (type === "light" && c.entity_id && !c.entity_id.startsWith("light.")) return s.colorLight(i, c.entity_id);
    if (type === "action" && !c.action) return s.colorAction(i);
    if (type === "action" && String(c.action).split(".").length !== 2) return s.colorActionName(i, String(c.action));
  }
  return undefined;
}

const NAMES: Record<string, string> = {
  black: "#000000", white: "#ffffff", red: "#ff0000", green: "#008000", blue: "#0000ff", yellow: "#ffff00", orange: "#ffa500",
  purple: "#800080", pink: "#ffc0cb", gray: "#808080", grey: "#808080", cyan: "#00ffff", magenta: "#ff00ff", lime: "#00ff00",
  gold: "#ffd700", silver: "#c0c0c0", brown: "#a52a2a", navy: "#000080", teal: "#008080", maroon: "#800000", olive: "#808000",
  aqua: "#00ffff", fuchsia: "#ff00ff", coral: "#ff7f50", salmon: "#fa8072", violet: "#ee82ee", indigo: "#4b0082", turquoise: "#40e0d0",
  tomato: "#ff6347", crimson: "#dc143c", khaki: "#f0e68c", lavender: "#e6e6fa", beige: "#f5f5dc", ivory: "#fffff0", orchid: "#da70d6",
  skyblue: "#87ceeb", steelblue: "#4682b4", royalblue: "#4169e1", darkorange: "#ff8c00", hotpink: "#ff69b4", deeppink: "#ff1493",
  limegreen: "#32cd32", forestgreen: "#228b22", seagreen: "#2e8b57", chocolate: "#d2691e", tan: "#d2b48c", plum: "#dda0dd",
  warmwhite: "#ffd9a8", coolwhite: "#dbe9ff", aliceblue: "#f0f8ff", cornflowerblue: "#6495ed", darkblue: "#00008b", darkred: "#8b0000",
  darkgreen: "#006400", lightblue: "#add8e6", lightgreen: "#90ee90", lightyellow: "#ffffe0", lightpink: "#ffb6c1", midnightblue: "#191970",
};

const hex2 = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
export const rgbHex = (r: number, g: number, b: number) => `#${hex2(r)}${hex2(g)}${hex2(b)}`;

function hslToHex(h: number, s: number, l: number): string {
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
  const f = (n: number) => { const k = (n + h / 30) % 12; return (l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255; };
  return rgbHex(f(0), f(8), f(4));
}

function xyToRgb(x: number, y: number): [number, number, number] {
  const Y = 1, X = (Y / y) * x, Z = (Y / y) * (1 - x - y);
  const lin = [X * 1.656492 - Y * 0.354851 - Z * 0.255038, -X * 0.707196 + Y * 1.655397 + Z * 0.036152, X * 0.051713 - Y * 0.121364 + Z * 1.01153];
  const g = lin.map((c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055)).map((c) => Math.max(c, 0));
  const m = Math.max(...g);
  return g.map((c) => Math.floor((m > 1 ? c / m : c) * 255)) as [number, number, number];
}

/** A CSS colour (hex, rgb(), hsl(), a name; for gradients and images the first colour in them) as `#rrggbb`. */
export function cssColor(v: string): string | undefined {
  const s = v.trim().toLowerCase();
  let m = /#([0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b/.exec(s);
  if (m) {
    const h = m[1]!;
    if (h.length === 3 || h.length === 4) return `#${h.slice(0, 3).split("").map((c) => c + c).join("")}`;
    return `#${h.slice(0, 6)}`;
  }
  m = /rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/.exec(s);
  if (m) return rgbHex(Number(m[1]), Number(m[2]), Number(m[3]));
  m = /hsla?\(\s*([\d.]+)(?:deg)?[\s,]+([\d.]+)%[\s,]+([\d.]+)%/.exec(s);
  if (m) return hslToHex(Number(m[1]), Number(m[2]), Number(m[3]));
  const name = /[a-z]+/.exec(s.replace(/linear-gradient|radial-gradient|conic-gradient|url|center|deg|to|left|right|top|bottom/g, " "));
  return name ? NAMES[name[0]!] : undefined;
}

/** The colour of a circle, in the original's order of preference. */
export function circleColor(c: ColorConfig): string {
  const arr = (k: string, n: number) => (Array.isArray(c[k]) && (c[k] as unknown[]).length === n ? (c[k] as unknown[]).map(Number) : undefined);
  if (typeof c.icon_color === "string" && c.icon_color !== "") return cssColor(c.icon_color) ?? "#7f848e";
  if (typeof c.color_name === "string" && c.color_name !== "") return cssColor(c.color_name) ?? "#7f848e";
  if (c.color_temp_kelvin) {
    const mireds = Math.max(154, Math.min(500, Math.round(1_000_000 / parseInt(String(c.color_temp_kelvin), 10))));
    const center = (500 + 154) / 2;
    const cr = [[166, 209, 255], [255, 255, 255], [255, 160, 0]].slice(mireds < center ? 0 : 1);
    const tr = [154, center, 500].slice(mireds < center ? 0 : 1);
    const [a, b] = [cr[0]!, cr[1]!];
    return rgbHex(...([0, 1, 2].map((i) => ((mireds - tr[0]!) * (b[i]! - a[i]!)) / (tr[1]! - tr[0]!) + a[i]!) as [number, number, number]));
  }
  const rgb = arr("rgb_color", 3) ?? arr("rgbw_color", 4)?.slice(0, 3) ?? arr("rgbww_color", 5)?.slice(0, 3);
  if (rgb) return rgbHex(rgb[0]!, rgb[1]!, rgb[2]!);
  const hs = arr("hs_color", 2);
  if (hs) return hslToHex(hs[0]!, 100, 100 - hs[1]! / 2);
  const xy = arr("xy_color", 2);
  if (xy) return rgbHex(...xyToRgb(xy[0]!, xy[1]!));
  // Brightness only: the original draws a yellow with that opacity; blend it with the card background.
  const b = c.brightness ? Number(c.brightness) / 255 : c.brightness_pct ? Number(c.brightness_pct) / 100 : undefined;
  if (b !== undefined) return `#fdd835${hex2(Math.max(0.15, Math.min(1, b)) * 255)}`;
  return "#7f848e";
}

/** Labels may hold HTML in the original; the text is what's left of it. */
export function plainLabel(html: string): string {
  return html.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim();
}

export type Justify = "left" | "right" | "center" | "between" | "around";
export const justifyOf = (v: unknown): Justify => (["left", "right", "center", "between", "around"].includes(String(v)) ? (v as Justify) : "left");
