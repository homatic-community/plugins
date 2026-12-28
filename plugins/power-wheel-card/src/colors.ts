// CSS colour handling for config values: hex, rgb(), a few names and the theme variables, as a colour prop value.
const NAMED: Record<string, string> = {
  red: "#f44336", green: "#4caf50", blue: "#2196f3", yellow: "#ffeb3b", orange: "#ff9800", purple: "#9c27b0", grey: "#9e9e9e", gray: "#9e9e9e",
  white: "#ffffff", black: "#000000", pink: "#e91e63", teal: "#009688", cyan: "#00bcd4", lime: "#cddc39", brown: "#795548", gold: "#ffc107",
  darkgreen: "#2e7d32", darkred: "#b71c1c", lightgreen: "#8bc34a", lightblue: "#03a9f4", crimson: "#dc143c", tomato: "#ff6347", limegreen: "#32cd32", transparent: "#00000000",
};
const VARS: Record<string, string> = {
  "--primary-text-color": "primary", "--secondary-text-color": "secondary", "--primary-color": "accent", "--accent-color": "accent", "--info-color": "accent",
  "--warning-color": "warning", "--error-color": "error", "--success-color": "success", "--state-active-color": "accent", "--disabled-color": "off", "--state-icon-color": "secondary",
  "--label-badge-green": "success", "--label-badge-red": "error", "--label-badge-yellow": "warning", "--label-badge-blue": "accent",
};
const clamp8 = (n: number) => Math.min(255, Math.max(0, Math.round(n)));
const hex2 = (n: number) => clamp8(n).toString(16).padStart(2, "0");

/** `[r, g, b]` of a hex / rgb() / named colour, else undefined. */
export function rgbOf(v: unknown): [number, number, number] | undefined {
  if (typeof v !== "string") return undefined;
  const s = v.trim().toLowerCase();
  let m = /^#([0-9a-f]{3})$/.exec(s);
  if (m) return [...m[1]!].map((c) => parseInt(c + c, 16)) as [number, number, number];
  m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/.exec(s);
  if (m) return [parseInt(m[1]!.slice(0, 2), 16), parseInt(m[1]!.slice(2, 4), 16), parseInt(m[1]!.slice(4, 6), 16)];
  const r = /^rgba?\(\s*([0-9.]+)[ ,]+([0-9.]+)[ ,]+([0-9.]+)/.exec(s);
  if (r) return [clamp8(Number(r[1])), clamp8(Number(r[2])), clamp8(Number(r[3]))];
  return NAMED[s] && NAMED[s]!.length === 7 ? rgbOf(NAMED[s]) : undefined;
}
export const hexOf = (c: readonly [number, number, number]) => `#${hex2(c[0])}${hex2(c[1])}${hex2(c[2])}`;

/** A colour prop value (`#rrggbb` or a theme token) for a CSS colour, `var(--x, fallback)` or a name; undefined if unknown. */
export function colourOf(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  const t = v.trim();
  const m = /^var\(\s*(--[a-z0-9-]+)\s*(?:,(.*))?\)$/i.exec(t);
  if (m) return VARS[m[1]!.toLowerCase()] ?? (m[2] ? colourOf(m[2]) : undefined);
  if (/^(primary|secondary|accent|on|off|success|warning|error)$/.test(t)) return t;
  const c = rgbOf(t);
  return c ? hexOf(c) : undefined;
}
/** Black or white text for a background. */
export const textOn = (bg: string): string => {
  const c = rgbOf(bg);
  return c && 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2] > 160 ? "#000000" : "#ffffff";
};
/** Linear mix of two `#rrggbb` colours (t = 0..1). */
export const mix = (a: string, b: string, t: number): string => {
  const x = rgbOf(a), y = rgbOf(b);
  if (!x || !y) return a;
  return hexOf([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]);
};
