// CSS colours of the config (hex, rgb(), hsl(), names, Home Assistant `var(--…)`) → Homatic colours.
import type { ColorValue, HassEntity } from "@homatic/sdk";

export type Color = ColorValue;

/** Home Assistant theme variables → theme tokens (they follow light/dark mode in the app). */
const VARS: Record<string, Color | "none"> = {
  "primary-color": "accent", "accent-color": "accent", "info-color": "accent", "light-primary-color": "accent", "dark-primary-color": "accent",
  "primary-text-color": "primary", "text-primary-color": "primary", "text-color": "primary",
  "secondary-text-color": "secondary", "disabled-text-color": "secondary", "disabled-color": "secondary", "divider-color": "secondary",
  "state-icon-color": "secondary", "paper-item-icon-color": "secondary",
  "state-active-color": "on", "state-icon-active-color": "on", "paper-item-icon-active-color": "on", "state-on-color": "on",
  "state-inactive-color": "off", "state-off-color": "off",
  "error-color": "error", "warning-color": "warning", "success-color": "success",
  "card-background-color": "none", "ha-card-background": "none", "primary-background-color": "none", "secondary-background-color": "none",
};

const NAMES: Record<string, string> = {
  black: "000000", white: "ffffff", red: "ff0000", green: "008000", lime: "00ff00", blue: "0000ff", yellow: "ffff00",
  orange: "ffa500", purple: "800080", pink: "ffc0cb", gray: "808080", grey: "808080", silver: "c0c0c0", gold: "ffd700",
  cyan: "00ffff", aqua: "00ffff", magenta: "ff00ff", fuchsia: "ff00ff", teal: "008080", navy: "000080", maroon: "800000",
  olive: "808000", brown: "a52a2a", coral: "ff7f50", crimson: "dc143c", indigo: "4b0082", violet: "ee82ee", tomato: "ff6347",
  turquoise: "40e0d0", salmon: "fa8072", khaki: "f0e68c", orchid: "da70d6", tan: "d2b48c", skyblue: "87ceeb",
  lightblue: "add8e6", lightgreen: "90ee90", lightgray: "d3d3d3", lightgrey: "d3d3d3", darkgray: "a9a9a9", darkgrey: "a9a9a9",
  darkgreen: "006400", darkred: "8b0000", darkblue: "00008b", darkorange: "ff8c00", dodgerblue: "1e90ff", deepskyblue: "00bfff",
  royalblue: "4169e1", steelblue: "4682b4", slategray: "708090", limegreen: "32cd32", forestgreen: "228b22", seagreen: "2e8b57",
  amber: "ffc107", whitesmoke: "f5f5f5", dimgray: "696969", hotpink: "ff69b4", deeppink: "ff1493", firebrick: "b22222",
};

const hex2 = (n: number) => Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, "0");

export function rgbHex(r: number, g: number, b: number, a = 1): Color {
  return `#${hex2(r)}${hex2(g)}${hex2(b)}${a < 1 ? hex2(a * 255) : ""}`;
}

function hsl(h: number, s: number, l: number): [number, number, number] {
  s /= 100; l /= 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0) * 255, f(8) * 255, f(4) * 255];
}

/** A colour, `"none"` (transparent) or undefined (unset / not expressible, e.g. a gradient image). */
export function cssColor(v: unknown): Color | "none" | undefined {
  if (typeof v !== "string") return undefined;
  const s = v.trim().toLowerCase();
  if (s === "" || s === "inherit" || s === "initial" || s === "unset" || s === "currentcolor" || s === "default") return undefined;
  if (s === "transparent" || s === "none") return "none";
  const vm = /^var\(\s*--([a-z0-9-]+)\s*(?:,\s*(.+))?\)$/.exec(s);
  if (vm) return VARS[vm[1]!] ?? (vm[2] ? cssColor(vm[2]) : undefined);
  if (s.startsWith("#")) {
    const h = s.slice(1);
    if (/^[0-9a-f]{3,4}$/.test(h)) return `#${[...h].map((c) => c + c).join("")}` as Color;
    if (/^[0-9a-f]{6}([0-9a-f]{2})?$/.test(h)) return `#${h}` as Color;
    return undefined;
  }
  const fm = /^(rgba?|hsla?)\(([^)]*)\)$/.exec(s);
  if (fm) {
    const p = fm[2]!.split(/[\s,/]+/).filter(Boolean).map((x) => (x.endsWith("%") && fm[1]!.startsWith("rgb") ? (parseFloat(x) * 2.55) : parseFloat(x)));
    if (p.length < 3 || p.some((x) => !Number.isFinite(x))) return undefined;
    const alpha = p[3] === undefined ? 1 : fm[2]!.split(/[\s,/]+/).filter(Boolean)[3]!.endsWith("%") ? p[3] / 255 : p[3];
    const [r, g, b] = fm[1]!.startsWith("hsl") ? hsl(p[0]!, p[1]!, p[2]!) : [p[0]!, p[1]!, p[2]!];
    return rgbHex(r, g, b, alpha);
  }
  const grad = /gradient\((.*)\)$/.exec(s);
  if (grad) {
    // A gradient background: its first colour stop (gradients aren't available as backgrounds).
    const first = /(#[0-9a-f]{3,8}|rgba?\([^)]*\)|hsla?\([^)]*\)|var\([^)]*\)|\b[a-z]+\b(?=\s*(?:\d|,|$)))/.exec(grad[1]!.replace(/^[^,]*deg\s*,|^to [a-z ]+,/, ""));
    return first ? cssColor(first[1]) : undefined;
  }
  return NAMES[s] ? (`#${NAMES[s]}` as Color) : undefined;
}

/** A foreground colour (text, icon): `"none"` means "don't draw a colour" → undefined. */
export function fg(v: unknown): Color | undefined {
  const c = cssColor(v);
  return c === "none" ? undefined : c;
}

/** Background props for a CSS colour: solid (opacity 1), like the original's `background-color`. */
export function bg(v: unknown): { background?: Color | "none"; backgroundOpacity?: number } {
  const c = cssColor(v);
  if (!c || c === "none") return {};
  return { background: c, backgroundOpacity: 1 };
}

/** The entity's light colour (`rgb_color`, `hs_color`), if any. */
export function entityColor(e: HassEntity): Color | undefined {
  const rgb = e.attributes.rgb_color;
  if (Array.isArray(rgb) && rgb.length >= 3) return rgbHex(Number(rgb[0]), Number(rgb[1]), Number(rgb[2]));
  const hs = e.attributes.hs_color;
  if (Array.isArray(hs) && hs.length >= 2) {
    const [r, g, b] = hsl(Number(hs[0]), Number(hs[1]), 50 + (100 - Number(hs[1])) / 2);
    return rgbHex(r, g, b);
  }
  return undefined;
}

/** Hex → [r, g, b] (0–255); tokens → undefined. */
export function rgbOf(c: string | undefined): [number, number, number] | undefined {
  if (!c || !c.startsWith("#") || c.length < 7) return undefined;
  return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
}

/** Interpolated colour between hex stops at `t` (0–100); tokens snap to the nearest stop. */
export function stopColor(stops: { position: number; color: Color }[], t: number, smooth = true): Color | undefined {
  if (!stops.length) return undefined;
  const s = [...stops].sort((a, b) => a.position - b.position);
  if (t <= s[0]!.position) return s[0]!.color;
  for (let i = 1; i < s.length; i++) {
    const a = s[i - 1]!, b = s[i]!;
    if (t <= b.position) {
      const ra = rgbOf(a.color), rb = rgbOf(b.color);
      if (!smooth || !ra || !rb) return t - a.position < b.position - t ? a.color : b.color;
      const f = b.position === a.position ? 0 : (t - a.position) / (b.position - a.position);
      return rgbHex(ra[0] + (rb[0] - ra[0]) * f, ra[1] + (rb[1] - ra[1]) * f, ra[2] + (rb[2] - ra[2]) * f);
    }
  }
  return s[s.length - 1]!.color;
}

/** Readable text colour on a solid hex background (Ultra Card's auto contrast). */
export function contrastOn(c: Color | "none" | undefined): Color | undefined {
  const rgb = rgbOf(c);
  if (!rgb) return undefined;
  const l = (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255;
  return l > 0.6 ? "#000000" : "#ffffff";
}
