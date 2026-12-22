import type { HassEntity } from "@homatic/sdk";

export type NamePart = { type: "entity" | "device" | "area" | "floor" } | { type: "text"; text: string };
export interface Config {
  entity?: string;
  shorten_cards?: boolean;
  consolidate_entities?: boolean;
  child_card?: boolean;
  hide_header?: boolean;
  show_header_icon?: boolean;
  header?: string | NamePart | NamePart[];
  persist_features?: boolean;
  brightness?: boolean;
  color_temp?: boolean;
  white_value?: boolean;
  warm_white_value?: boolean;
  color_picker?: boolean;
  effects_list?: boolean | string | string[];
  speed?: boolean;
  intensity?: boolean;
  force_features?: boolean;
  show_slider_percent?: boolean;
  show_brightness_percent?: boolean;
  show_color_temp_percent?: boolean;
  full_width_sliders?: boolean;
  color_temp_in_kelvin?: boolean;
  transition?: number | string;
  brightness_icon?: string;
  white_icon?: string;
  warm_white_icon?: string;
  temperature_icon?: string;
  speed_icon?: string;
  intensity_icon?: string;
  group?: boolean;
}

/** The original's defaults for everything it honours. */
export const DEFAULTS = {
  brightness_icon: "weather-sunny", white_icon: "file-word-box", warm_white_icon: "weather-sunset", temperature_icon: "thermometer",
  speed_icon: "speedometer", intensity_icon: "transit-connection-horizontal",
};

export const mdi = (name: string): string => (name.includes(":") ? name : `mdi:${name}`);
export const ENTITY_DOMAINS = ["switch", "light"];
export const isOn = (e: HassEntity): boolean => e.state === "on";

const FEATURES: Record<string, number> = { brightness: 1, colorTemp: 2, effectList: 4, color: 16, whiteValue: 128 };
const num = (v: unknown) => (typeof v === "number" ? v : Number(v));

/** The original's rules for which controls an entity gets. */
export function hasFeature(name: string, e: HassEntity, config: Config): boolean {
  if (config.force_features) return true;
  const a = e.attributes;
  const modes: string[] = Array.isArray(a.supported_color_modes) ? a.supported_color_modes.map(String) : [];
  const any = (list: string[]) => modes.some((m) => list.includes(m));
  let ok = false;
  if ((name === "speed" && "speed" in a) || (name === "intensity" && "intensity" in a)) return true;
  ok = Boolean((FEATURES[name] ?? 0) & num(a.supported_features ?? 0));
  if (!ok) {
    switch (name) {
      case "brightness": ok = a.brightness !== undefined || any(["hs", "rgb", "rgbw", "rgbww", "white", "brightness", "color_temp", "xy"]); break;
      case "colorTemp": ok = any(["color_temp"]); break;
      case "effectList": ok = Array.isArray(a.effect_list) && a.effect_list.length > 0; break;
      case "color": ok = any(["hs", "rgb", "rgbw", "rgbww", "xy"]); break;
      case "whiteValue": ok = a.white_value !== undefined || any(["rgbw", "rgbww"]); break;
      case "warmWhiteValue": ok = any(["rgbww"]); break;
      default: ok = false;
    }
  }
  if (!ok) return false;
  return config.persist_features === true || isOn(e);
}

/** White value from rgbw / rgbww, or the old `white_value`. Index 3: white / cool white, 4: warm white. */
export function whiteValue(a: Record<string, unknown>, index: number): number {
  const rgbw = a.rgbw_color as number[] | undefined, rgbww = a.rgbww_color as number[] | undefined;
  if (rgbw && index === 3) return rgbw[3] || 0;
  if (rgbww && index < rgbww.length) return rgbww[index] || 0;
  if (index === 3 && a.white_value !== undefined) return num(a.white_value) || 0;
  return 0;
}

/** The service data for a white slider (the original's modern-first rules). */
export function whiteData(e: HassEntity, index: number, value: number): Record<string, number | number[]> {
  const a = e.attributes as Record<string, unknown>;
  const modes: string[] = Array.isArray(a.supported_color_modes) ? a.supported_color_modes.map(String) : [];
  const rgbw = a.rgbw_color as number[] | undefined, rgbww = a.rgbww_color as number[] | undefined;
  if (modes.includes("rgbw") && index === 3) {
    const rgb = rgbw ? rgbw.slice(0, 3) : ((a.rgb_color as number[] | undefined) ?? [255, 255, 255]);
    return { rgbw_color: [rgb[0]!, rgb[1]!, rgb[2]!, value] };
  }
  if (modes.includes("rgbww")) {
    const base = rgbww ?? (rgbw ? [rgbw[0]!, rgbw[1]!, rgbw[2]!, rgbw[3]!, 0] : [...((a.rgb_color as number[] | undefined) ?? [255, 255, 255]), 0, 0]);
    const next = [...base];
    next[index] = value;
    return { rgbww_color: next };
  }
  return { white_value: value };
}

export interface TempScale { kelvin: boolean; minK: number; maxK: number; minM: number; maxM: number; current: number | null; usesKelvin: boolean }

/** Colour temperature range and value in kelvin and mireds, from the kelvin attributes (new HA) or the mired ones. */
export function tempScale(e: HassEntity): TempScale | undefined {
  const a = e.attributes as Record<string, unknown>;
  const usesKelvin = a.min_color_temp_kelvin !== undefined;
  let minK: number, maxK: number, kelvin: number | null;
  if (usesKelvin) {
    minK = num(a.min_color_temp_kelvin); maxK = num(a.max_color_temp_kelvin);
    kelvin = typeof a.color_temp_kelvin === "number" && a.color_temp_kelvin > 0 ? a.color_temp_kelvin : null;
  } else {
    if (!a.min_mireds || !a.max_mireds) return undefined;
    minK = Math.round(1e6 / num(a.max_mireds)); maxK = Math.round(1e6 / num(a.min_mireds));
    kelvin = a.color_temp ? Math.round(1e6 / num(a.color_temp)) : null;
  }
  if (!minK || !maxK) return undefined;
  return { kelvin: true, minK, maxK, minM: Math.round(1e6 / maxK), maxM: Math.round(1e6 / minK), current: kelvin, usesKelvin };
}

/** Percent of a value in a range, like the original (integer, 0 when not a number). */
export function percentOf(value: unknown, min: number, max: number): number {
  const p = parseInt(String(((num(value) - min) * 100) / (max - min)), 10);
  return Number.isNaN(p) ? 0 : p;
}
