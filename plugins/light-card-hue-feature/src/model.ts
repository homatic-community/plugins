import type { HassEntity } from "@homatic/sdk";

/** The colour modes the original needs: it ignores lights that only offer `hs`. */
export const COLOR_MODES = ["xy", "rgb", "rgbw", "rgbww"];

export const supportsHue = (e: HassEntity): boolean =>
  e.entity_id.startsWith("light.") && Array.isArray(e.attributes.supported_color_modes) && e.attributes.supported_color_modes.some((m) => COLOR_MODES.includes(String(m)));

/** Hue (0-360) of an `rgb_color` (white when missing, like the original). */
export function hueOf(rgb: unknown): number {
  const [r, g, b] = Array.isArray(rgb) && rgb.length >= 3 ? rgb.map((x) => Number(x) / 255) : [1, 1, 1];
  const v = Math.max(r!, g!, b!);
  const c = v - Math.min(r!, g!, b!);
  if (c === 0) return 0;
  const h = v === r ? (g! - b!) / c : v === g ? 2 + (b! - r!) / c : 4 + (r! - g!) / c;
  return Math.round(60 * (h < 0 ? h + 6 : h));
}

/** The full-saturation, full-brightness colour of a hue as `rgb_color`. */
export function rgbOfHue(hue: number): [number, number, number] {
  const f = (n: number) => { const k = (n + hue / 60) % 6; return Math.round(255 * (1 - Math.max(Math.min(k, 4 - k, 1), 0))); };
  return [f(5), f(3), f(1)];
}
