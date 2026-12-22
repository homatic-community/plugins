import type { HassEntity, JSONValue } from "@homatic/sdk";

export interface SliderCfg {
  attribute?: string; step?: number | string; mode?: string; colorMode?: string; coverMode?: string; function?: string;
  vertical?: boolean; flipped?: boolean; inverse?: boolean; intermediate?: boolean; intermediateInterval?: number;
  showMin?: boolean; showValue?: boolean; minThreshold?: number; maxThreshold?: number; presetMode?: string;
  min?: number; max?: number; sliderMin?: number; label?: boolean | string; colorFromEntity?: boolean; colorTrack?: boolean;
  markers?: { value?: number }[]; styles?: Record<string, unknown>;
  // my-slider (v1)
  minSet?: number; maxSet?: number; minBar?: number; maxBar?: number; mainSliderColor?: string; height?: string; width?: string;
  [k: string]: unknown;
}

export interface Call { domain: string; service: string; data: Record<string, JSONValue> }
export const num = (v: unknown, d = 0): number => { const n = typeof v === "number" ? v : parseFloat(String(v)); return Number.isFinite(n) ? n : d; };
const has = (a: Record<string, unknown>, k: string) => a[k] !== undefined && a[k] !== null;

export const DOMAINS = ["light", "input_number", "number", "media_player", "cover", "fan", "switch", "input_boolean", "script", "lock", "humidifier"];
export const domainOf = (id: string) => id.split(".")[0] ?? "";
const modes = (a: Record<string, unknown>): string[] => (Array.isArray(a.supported_color_modes) ? a.supported_color_modes.map(String) : []);
const COLOR = ["hs", "rgb", "rgbw", "rgbww", "xy"];

export interface Spec {
  /** What the slider controls, for errors. */
  mode: string;
  min: number; max: number; step: number;
  value: number;
  /** A switch-like slider: rests at minThreshold, activates beyond maxThreshold. */
  toggle: boolean;
  /** Defaults the original gives this entity. */
  vertical: boolean; flipped: boolean; inverse: boolean;
  track?: "hue" | "colorTemperature" | "saturation";
  disabled: boolean;
  /** Service calls for a value (`chain`: a second call that has to wait for the first). */
  calls(v: number): Call[][];
  /** Colour from the entity (`colorFromEntity`). */
  color?: string;
  error?: string;
}

const hex2 = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
/** Approximate colour of a kelvin value (Tanner Helland). */
export function kelvinColor(k: number): string {
  const t = k / 100;
  const r = t <= 66 ? 255 : 329.698727446 * Math.pow(t - 60, -0.1332047592);
  const g = t <= 66 ? 99.4708025861 * Math.log(t) - 161.1195681661 : 288.1221695283 * Math.pow(t - 60, -0.0755148492);
  const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  return `#${hex2(r)}${hex2(g)}${hex2(b)}`;
}

/** The slider's range, value and service calls for an entity, config and mode (the original's per-domain rules). */
export function specFor(e: HassEntity, c: SliderCfg): Spec {
  const domain = domainOf(e.entity_id);
  const a = e.attributes as Record<string, unknown>;
  const id = e.entity_id;
  const disabled = e.state === "unavailable" || e.state === "unknown";
  const one = (d: string, s: string, data: Record<string, JSONValue>): Call[][] => [[{ domain: d, service: s, data: { entity_id: id, ...data } }]];
  const base = { vertical: false, flipped: false, inverse: false, toggle: false, disabled, step: 1 };
  const userMin = typeof c.min === "number" ? c.min : typeof c.minSet === "number" ? c.minSet : undefined;
  const userMax = typeof c.max === "number" ? c.max : typeof c.maxSet === "number" ? c.maxSet : undefined;
  const fin = (s: Omit<Spec, "disabled" | "toggle" | "vertical" | "flipped" | "inverse"> & Partial<Spec>): Spec => {
    const min = userMin ?? s.min, max = userMax ?? s.max;
    const stepC = num(c.step, 0);
    return { ...base, ...s, min, max: max > min ? max : min + 1, step: stepC > 0 ? stepC : s.step } as Spec;
  };
  const attr = typeof c.attribute === "string" && c.attribute !== "" ? c.attribute : undefined;
  if (attr) {
    if (domain === "humidifier" && attr === "humidity") {
      return fin({ mode: "humidity", min: num(a.min_humidity, 0), max: num(a.max_humidity, 100), step: 1, value: num(a.humidity), calls: (v) => one("humidifier", "set_humidity", { humidity: v }) });
    }
    return { ...base, mode: attr, min: 0, max: 100, value: 0, calls: () => [], error: `attribute:${domain}:${attr}` };
  }
  const mode = String(c.mode ?? (domain === "light" ? c.colorMode ?? (c.function === "Warmth" ? "temperature" : "brightness") : domain === "cover" ? c.coverMode ?? "position" : domain === "media_player" ? "volume" : "value")).toLowerCase();
  switch (domain) {
    case "light": {
      const sup = modes(a);
      const on = e.state === "on";
      const hs: [number, number] = Array.isArray(a.hs_color) ? [num(a.hs_color[0]), num(a.hs_color[1])] : [0, 0];
      const rgbColor = Array.isArray(a.rgb_color) && a.rgb_color.length >= 3 ? `#${hex2(num(a.rgb_color[0]))}${hex2(num(a.rgb_color[1]))}${hex2(num(a.rgb_color[2]))}` : undefined;
      const color = on ? rgbColor ?? (has(a, "color_temp_kelvin") ? kelvinColor(num(a.color_temp_kelvin)) : undefined) : undefined;
      const colorTrack = c.colorTrack === true || mode === "rgb";
      if (mode === "temperature") {
        if (!sup.includes("color_temp")) return { ...base, mode, min: 0, max: 100, value: 0, calls: () => [], error: `mode:${mode}` };
        return fin({ mode, min: num(a.min_color_temp_kelvin, 2000), max: num(a.max_color_temp_kelvin, 6500), step: 50, value: on ? num(a.color_temp_kelvin, num(a.min_color_temp_kelvin, 2000)) : num(a.min_color_temp_kelvin, 2000), color, ...(colorTrack ? { track: "colorTemperature" as const } : {}), calls: (v) => one("light", "turn_on", { color_temp_kelvin: Math.round(v) }) });
      }
      if (mode === "hue" || mode === "rgb" || mode === "saturation") {
        if (!sup.some((m) => COLOR.includes(m))) return { ...base, mode, min: 0, max: 100, value: 0, calls: () => [], error: `mode:${mode}` };
        if (mode === "saturation") return fin({ mode, min: 0, max: 100, step: 1, value: hs[1], color, ...(colorTrack ? { track: "saturation" as const } : {}), calls: (v) => one("light", "turn_on", { hs_color: [hs[0], Math.round(v)] }) });
        return fin({ mode, min: 0, max: 360, step: 1, value: hs[0], color, ...(colorTrack ? { track: "hue" as const } : {}), calls: (v) => one("light", "turn_on", { hs_color: [Math.round(v), mode === "rgb" ? 100 : hs[1]] }) });
      }
      return fin({ mode: "brightness", min: 0, max: 100, step: 1, value: on ? Math.round((num(a.brightness) * 100) / 255) : 0, color,
        calls: (v) => (Math.round(v) <= 0 ? one("light", "turn_off", {}) : one("light", "turn_on", { brightness_pct: Math.round(v) })) });
    }
    case "input_number": case "number":
      return fin({ mode: "value", min: num(a.min, 0), max: num(a.max, 100), step: num(a.step, 1) || 1, value: num(e.state), calls: (v) => one(domain, "set_value", { value: v }) });
    case "media_player": {
      if (mode === "seekbar") {
        return fin({ mode, min: 0, max: num(a.media_duration, 100), step: 1, value: num(a.media_position), calls: (v) => one("media_player", "media_seek", { seek_position: Math.round(v) }) });
      }
      return fin({ mode: "volume", min: 0, max: 100, step: 1, value: Math.round(num(a.volume_level) * 100), calls: (v) => one("media_player", "volume_set", { volume_level: Math.round(v) / 100 }) });
    }
    case "cover": {
      const tilt = mode === "tilt";
      const raw = tilt ? a.current_tilt_position : a.current_position;
      return fin({ mode: tilt ? "tilt" : "position", min: 0, max: 100, step: 1, value: num(raw), vertical: true, flipped: true, inverse: true,
        calls: (v) => (tilt ? one("cover", "set_cover_tilt_position", { tilt_position: Math.round(v) }) : one("cover", "set_cover_position", { position: Math.round(v) })) });
    }
    case "fan": {
      const preset = typeof c.presetMode === "string" && c.presetMode !== "" ? c.presetMode : undefined;
      const presets = Array.isArray(a.preset_modes) ? a.preset_modes.map(String) : undefined;
      return fin({ mode: "percentage", min: 0, max: 100, step: num(a.percentage_step, 1) || 1, value: e.state === "off" ? 0 : num(a.percentage),
        calls: (v) => {
          const set: Call = { domain: "fan", service: "set_percentage", data: { entity_id: id, percentage: Math.round(v) } };
          if (preset && (!presets || presets.includes(preset)) && a.preset_mode !== preset) return [[{ domain: "fan", service: "set_preset_mode", data: { entity_id: id, preset_mode: preset } }], [set]];
          return [[set]];
        } });
    }
    case "switch": case "input_boolean": case "script": {
      const call = domain === "script" ? (): Call[][] => one("script", "turn_on", {}) : (): Call[][] => one(domain, "toggle", {});
      return { ...base, mode: "toggle", min: 0, max: 100, step: 1, toggle: true, value: e.state === "on" && domain !== "script" ? 100 : 0, calls: call };
    }
    default:
      return { ...base, mode, min: 0, max: 100, value: 0, calls: () => [], error: `unsupported:${domain}` };
  }
}

/** Progress (0-100) the slider shows for a value, honouring `showMin` and `sliderMin`. */
export function progressOf(s: Pick<Spec, "min" | "max">, v: number, c: { showMin?: boolean; sliderMin?: number }): number {
  const sm = clampPct(num(c.sliderMin, 0));
  if (c.showMin === true && s.max !== 0) return clampPct((v / s.max) * 100);
  return clampPct(sm + ((v - s.min) / (s.max - s.min)) * (100 - sm));
}
export function valueOfProgress(s: Pick<Spec, "min" | "max" | "step">, p: number, c: { showMin?: boolean; sliderMin?: number }): number {
  const sm = clampPct(num(c.sliderMin, 0));
  const raw = c.showMin === true ? (p / 100) * s.max : s.min + ((p - sm) / Math.max(1, 100 - sm)) * (s.max - s.min);
  const snapped = s.min + Math.round((raw - s.min) / s.step) * s.step;
  return Math.round(Math.min(s.max, Math.max(s.min, snapped)) * 1000) / 1000;
}
export const clampPct = (n: number) => Math.min(100, Math.max(0, n));
/** Lowest progress the track can show (the thumb can't go below it). */
export const lowestProgress = (s: Pick<Spec, "min" | "max">, c: { showMin?: boolean; sliderMin?: number }) => (c.showMin === true && s.max !== 0 ? clampPct((s.min / s.max) * 100) : clampPct(num(c.sliderMin, 0)));

/** Native slider position for a progress: `inverse` and `flipped` each mirror it (together they cancel). */
export const nativeOf = (p: number, inverse: boolean, flipped: boolean) => (inverse !== flipped ? 100 - p : p);

/** px of a `styles: card: - height: 50px` entry. */
export function cardPx(styles: unknown, key: "height" | "width"): number | undefined {
  const card = (styles as Record<string, unknown> | undefined)?.card;
  if (!Array.isArray(card)) return undefined;
  for (const item of card) {
    const v = (item as Record<string, unknown> | undefined)?.[key];
    const m = typeof v === "string" ? /^\s*(\d+(?:\.\d+)?)px\s*$/.exec(v) : typeof v === "number" ? [v, String(v)] : null;
    if (m) return Number(m[1]);
  }
  return undefined;
}

/** CSS colour (hex, rgb(), a few names) of the v1 colour options. */
export function cssHex(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  const s = v.trim().toLowerCase();
  const h = /^#([0-9a-f]{6})/.exec(s)?.[1] ?? (/^#([0-9a-f]{3})$/.exec(s)?.[1] ?? "").split("").map((x) => x + x).join("");
  if (h && h.length === 6) return `#${h}`;
  const m = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/.exec(s);
  if (m) return `#${hex2(Number(m[1]))}${hex2(Number(m[2]))}${hex2(Number(m[3]))}`;
  const names: Record<string, string> = { red: "#ff0000", green: "#008000", blue: "#0000ff", darkblue: "#00008b", orange: "#ffa500", pink: "#ffc0cb", purple: "#800080", yellow: "#ffff00", black: "#000000", white: "#ffffff", grey: "#808080", gray: "#808080" };
  return names[s];
}
