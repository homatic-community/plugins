import type { ActionConfig, HassEntity, JSONValue } from "@homatic/sdk";
import type { Strings } from "./strings.ts";

export type Direction = "left-right" | "right-left" | "top-bottom" | "bottom-top";
export type Background = "solid" | "gradient" | "triangle" | "striped" | "custom";

export interface SliderOpts {
  min?: number; max?: number; step?: number; attribute?: string; direction?: Direction; background?: Background;
  use_percentage_bg_opacity?: boolean; use_state_color?: boolean; show_track?: boolean; toggle_on_click?: boolean;
  invert?: boolean; force_square?: boolean;
}
export type NamePart = { type: "entity" | "device" | "area" | "floor" } | { type: "text"; text: string };
export interface Config {
  entity?: string;
  attribute?: string;
  name?: string | NamePart | NamePart[];
  show_name?: boolean;
  show_state?: boolean;
  show_attribute?: boolean;
  compact?: boolean;
  icon?: { icon?: string; show?: boolean; use_state_color?: boolean; tap_action?: ActionConfig };
  action_button?: { mode?: "toggle" | "custom"; icon?: string; show?: boolean; show_spinner?: boolean; tap_action?: ActionConfig };
  slider?: SliderOpts;
}

export interface Call { domain: string; service: string; data: Record<string, JSONValue> }

export const DOMAINS = ["automation", "light", "switch", "fan", "cover", "input_boolean", "input_number", "media_player", "number", "climate", "lock"];
export const domainOf = (id: string): string => id.split(".")[0] ?? "";

/** The states HA's `STATES_OFF` treats as off. */
const OFF = ["closed", "locked", "off", "unavailable"];
export const isOffState = (s: string): boolean => OFF.includes(s);

/** The per-domain slider defaults of the original card. */
const BASE: Required<Pick<SliderOpts, "direction" | "background" | "use_state_color" | "use_percentage_bg_opacity" | "show_track" | "toggle_on_click" | "force_square">> = {
  direction: "left-right", background: "solid", use_state_color: false, use_percentage_bg_opacity: false, show_track: false, toggle_on_click: false, force_square: false,
};
const DOMAIN_DEFAULTS: Record<string, Partial<SliderOpts>> = {
  light: { background: "gradient", use_state_color: true },
  fan: {},
  switch: { toggle_on_click: true },
  automation: { toggle_on_click: true },
  input_boolean: { toggle_on_click: true },
  lock: { toggle_on_click: true },
  cover: { direction: "top-bottom", background: "striped", invert: true },
  media_player: { background: "triangle", show_track: true },
  climate: { background: "triangle", show_track: true },
};

export function sliderOpts(domain: string, given: SliderOpts | undefined): SliderOpts {
  const merged: Record<string, unknown> = { ...BASE, ...(DOMAIN_DEFAULTS[domain] ?? {}) };
  for (const [k, v] of Object.entries(given ?? {})) if (v !== undefined && v !== null) merged[k] = v;
  return merged as SliderOpts;
}

const num = (v: unknown, d = 0): number => { const n = typeof v === "number" ? v : Number(v); return Number.isFinite(n) ? n : d; };
const has = (a: Record<string, unknown>, k: string) => a[k] !== undefined && a[k] !== null;
const modes = (a: Record<string, unknown>): string[] => (Array.isArray(a.supported_color_modes) ? a.supported_color_modes.map(String) : []);
const COLOR_MODES = ["hs", "rgb", "rgbw", "rgbww", "xy"];

/** HS of a light from `hs_color`, else from `rgb_color`. */
export function hsOf(a: Record<string, unknown>): [number, number] | undefined {
  if (Array.isArray(a.hs_color) && a.hs_color.length >= 2) return [num(a.hs_color[0]), num(a.hs_color[1])];
  if (Array.isArray(a.rgb_color) && a.rgb_color.length >= 3) {
    const [r, g, b] = a.rgb_color.map((x) => num(x) / 255) as [number, number, number];
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    let h = 0;
    if (d > 0) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [Math.round(((h * 60) + 360) % 360), Math.round(mx === 0 ? 0 : (d / mx) * 100)];
  }
  return undefined;
}

export function hslHex(h: number, s: number, l: number): string {
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const c = l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(c * 255).toString(16).padStart(2, "0");
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

/** A colour for a colour temperature in mireds between warm and cool. */
export function tempHex(mired: number, minM: number, maxM: number): string {
  const t = maxM > minM ? Math.min(1, Math.max(0, (mired - minM) / (maxM - minM))) : 0.5; // 0 cool … 1 warm
  const warm = [255, 169, 87], cool = [166, 209, 255];
  return `#${warm.map((w, i) => Math.round(cool[i]! + (w - cool[i]!) * t).toString(16).padStart(2, "0")).join("")}`;
}

/** Mired range and value of a light's colour temperature, from kelvin (or the old mired attributes). */
function mireds(a: Record<string, unknown>) {
  const minM = has(a, "max_color_temp_kelvin") ? Math.round(1e6 / num(a.max_color_temp_kelvin, 6500)) : has(a, "min_mireds") ? num(a.min_mireds) : 153;
  const maxM = has(a, "min_color_temp_kelvin") ? Math.round(1e6 / num(a.min_color_temp_kelvin, 2000)) : has(a, "max_mireds") ? num(a.max_mireds) : 500;
  const value = has(a, "color_temp_kelvin") ? Math.round(1e6 / num(a.color_temp_kelvin)) : has(a, "color_temp") ? Math.round(num(a.color_temp)) : undefined;
  return { minM, maxM, value };
}

export interface Controller {
  domain: string;
  attribute: string;
  min: number;
  max: number;
  step: number;
  invert: boolean;
  /** The slider only has a real range (not a two-state switch). */
  hasSlider: boolean;
  hasToggle: boolean;
  /** The current value of the controlled attribute. */
  value: number;
  isOff: boolean;
  isUnavailable: boolean;
  /** The text for the state line when the slider is at `v`. */
  label(v: number, s: Strings): string;
  /** The service calls that set `v`. */
  calls(v: number): Call[];
  /** State colour for icon and slider (hex), if the entity has one. */
  color(v: number): string | undefined;
}

export function controllerFor(e: HassEntity, config: Config): Controller {
  const domain = domainOf(e.entity_id);
  const o = sliderOpts(domain, config.slider);
  const a = e.attributes as Record<string, unknown>;
  const id = e.entity_id;
  const unavailable = e.state === "unavailable";
  const base = { domain, attribute: "", min: 0, max: 100, step: 5, invert: o.invert ?? false, hasSlider: true, hasToggle: o.toggle_on_click === true, value: 0, isOff: false, isUnavailable: unavailable };
  const call = (d: string, service: string, data: Record<string, JSONValue> = {}): Call[] => [{ domain: d, service, data: { entity_id: id, ...data } }];
  const binary = (d: string, labelOn: (s: Strings) => string, labelOff: (s: Strings) => string): Controller => {
    const on = !isOffState(e.state);
    return { ...base, min: 0, max: 1, step: 1, value: on ? 1 : 0, isOff: !on, hasSlider: false,
      label: (v, s) => (v > 0 ? labelOn(s) : labelOff(s)), calls: (v) => call(d, v > 0 ? "turn_on" : "turn_off"), color: () => undefined };
  };

  let c: Controller;
  switch (domain) {
    case "light": {
      const supported = modes(a);
      const onoffOnly = supported.length === 1 && supported[0] === "onoff";
      let attr = "brightness_pct";
      if (onoffOnly) attr = "onoff";
      const want = config.slider?.attribute;
      if (want && ["color_temp", "brightness", "brightness_pct", "hue", "saturation"].includes(want)) {
        attr = want;
        if (want === "color_temp" && !supported.includes("color_temp")) attr = "brightness_pct";
        if ((want === "hue" || want === "saturation") && !supported.some((m) => COLOR_MODES.includes(m))) attr = "brightness_pct";
      }
      const off = isOffState(e.state);
      const mi = mireds(a);
      const hs = hsOf(a);
      const brightnessOk = supported.some((m) => m !== "onoff") || has(a, "brightness");
      const percent = attr === "brightness_pct" || attr === "saturation";
      let value = 0, min = 0, max = 100;
      switch (attr) {
        case "color_temp": min = mi.minM; max = mi.maxM; value = off ? min : mi.value ?? min; break;
        case "brightness": max = 255; value = off ? 0 : Math.round(num(a.brightness)); break;
        case "brightness_pct": value = off ? 0 : Math.round((num(a.brightness) * 100) / 255); break;
        case "hue": max = 360; value = off || !hs ? min : Math.round(hs[0]); break;
        case "saturation": value = off || !hs ? 0 : Math.round(hs[1]); break;
        case "onoff": max = 1; value = off ? 0 : 1; break;
      }
      const hasSlider = attr === "color_temp" ? supported.includes("color_temp") : attr === "hue" || attr === "saturation" ? supported.some((m) => COLOR_MODES.includes(m)) : attr === "onoff" ? false : brightnessOk;
      const colorMode = a.color_mode;
      c = {
        ...base, attribute: attr, min, max, step: 1, value, hasSlider,
        hasToggle: onoffOnly || o.toggle_on_click === true,
        isOff: attr === "brightness_pct" || attr === "onoff" ? (colorMode === "onoff" || attr === "onoff" ? off : value === 0) : off,
        label(v, s) {
          if (this.isOff) return s.off;
          if (colorMode === "onoff" || attr === "onoff") return s.on;
          return attr === "color_temp" || attr === "brightness" ? `${v}` : attr === "hue" ? `${v}°` : `${v}%`;
        },
        calls(v) {
          switch (attr) {
            case "brightness": case "brightness_pct": {
              const b = attr === "brightness" ? Math.round(v) : Math.round((v / 100) * 255);
              return b === 0 ? call("light", "turn_off") : call("light", "turn_on", { brightness: b });
            }
            case "hue": return call("light", "turn_on", { hs_color: [v, hs?.[1] ?? 0] });
            case "saturation": return call("light", "turn_on", { hs_color: [hs?.[0] ?? 0, v] });
            case "color_temp": return call("light", "turn_on", { color_temp_kelvin: Math.round(1e6 / Math.max(1, v)) });
            default: return call("light", v > 0 ? "turn_on" : "turn_off");
          }
        },
        color(v) {
          if (off) return undefined;
          if (attr !== "color_temp" && hs) {
            const h = attr === "hue" ? v : hs[0], sat = attr === "saturation" ? v : hs[1];
            return sat > 10 ? hslHex(h, 100, 100 - sat / 2) : undefined;
          }
          if (attr === "hue" || attr === "saturation") return attr === "hue" ? hslHex(v, 100, 90) : hslHex(0, 100, 100 - v / 2);
          if (mi.value !== undefined) return tempHex(attr === "color_temp" ? v : mi.value, mi.minM, mi.maxM);
          return undefined;
        },
      };
      void percent;
      break;
    }
    case "switch": c = binary("switch", (s) => s.on, (s) => s.off); break;
    case "input_boolean": c = binary("input_boolean", (s) => s.on, (s) => s.off); break;
    case "automation": c = binary("automation", (s) => s.on, (s) => s.off); break;
    case "fan": {
      const slider = has(a, "percentage");
      const on = !isOffState(e.state);
      const value = unavailable || !on ? 0 : slider ? num(a.percentage) : 1;
      c = {
        ...base, min: 0, max: slider ? 100 : 1, step: slider ? num(a.percentage_step, 1) || 1 : 1, value, hasSlider: slider, isOff: value === 0,
        label: (v, s) => (v > 0 ? (slider ? `${Math.round(v)}%` : s.on) : s.off),
        calls: (v) => (v > 0 && slider ? call("fan", "set_percentage", { percentage: v }) : call("fan", v > 0 ? "turn_on" : "turn_off")),
        color: () => undefined,
      };
      break;
    }
    case "cover": {
      const attr = config.slider?.attribute === "tilt" ? "tilt" : "position";
      const feats = num(a.supported_features);
      const slider = attr === "position" ? has(a, "current_position") || (feats & 4) !== 0 : has(a, "current_tilt_position") || (feats & 128) !== 0;
      const raw = attr === "position" ? (e.state === "closed" ? 0 : a.current_position) : a.current_tilt_position;
      const value = slider ? num(raw) : e.state === "closed" ? 0 : 1;
      const percentageOf = (v: number) => Math.round(base.invert ? 100 - v : v);
      c = {
        ...base, attribute: attr, min: 0, max: slider ? 100 : 1, step: 1, value, hasSlider: slider, isOff: false,
        label: (v, s) => {
          if (!slider) return e.state === "open" || e.state === "opening" ? s.open : s.closed;
          const p = percentageOf(v);
          if (attr === "tilt") return `${p}`;
          if (p === 0) return base.invert ? s.open : s.closed;
          if (p === 100) return base.invert ? s.closed : s.open;
          return `${p}%`;
        },
        calls: (v) => (!slider ? call("cover", v > 0 ? "open_cover" : "close_cover")
          : attr === "position" ? call("cover", "set_cover_position", { position: v }) : call("cover", "set_cover_tilt_position", { tilt_position: v })),
        color: () => undefined,
      };
      c.isOff = percentageOf(value) === 0;
      break;
    }
    case "input_number": case "number": {
      const unit = typeof a.unit_of_measurement === "string" ? a.unit_of_measurement : "";
      c = {
        ...base, min: num(a.min, 0), max: num(a.max, 100), step: num(a.step, 1) || 1, value: num(e.state), hasSlider: true,
        label: (v) => (unit ? `${v} ${unit}` : `${v}`), calls: (v) => call(domain, "set_value", { value: v }), color: () => undefined,
      };
      break;
    }
    case "media_player": {
      const muted = a.is_volume_muted === true;
      const vol = muted || unavailable ? 0 : Math.floor(parseFloat(num(a.volume_level).toPrecision(2)) * 100);
      c = {
        ...base, min: 0, max: 100, step: 1, value: vol, isOff: e.state === "off",
        label: (v, s) => (muted ? "-" : num(a.volume_level) ? `${Math.round(v)}%` : s.media(e.state)),
        calls: (v) => [...call("media_player", "volume_set", { volume_level: v / 100 }), ...(v > 0 ? call("media_player", "volume_mute", { is_volume_muted: false }) : [])],
        color: () => undefined,
      };
      break;
    }
    case "climate": {
      c = {
        ...base, min: num(a.min_temp, 0) || 7, max: num(a.max_temp, 0) || 35, step: num(a.target_temp_step, 0) || 1, value: num(a.temperature), isOff: isOffState(e.state),
        label: (v, s) => `${v}° | ${s.mode(e.state)}`,
        calls: (v) => call("climate", "set_temperature", { temperature: v }), color: () => undefined,
      };
      break;
    }
    default:
      c = binary(domain, (s) => s.on, (s) => s.off);
  }
  // `slider.min/max/step` override the entity's range.
  const min = typeof config.slider?.min === "number" ? config.slider.min : c.min;
  const max = typeof config.slider?.max === "number" ? config.slider.max : c.max;
  const step = typeof config.slider?.step === "number" && config.slider.step > 0 ? config.slider.step : c.step;
  const out: Controller = { ...c, min, max: max > min ? max : min + 1, step };
  return out;
}

/** The original's `percentage`: how much of the track is filled for value `v` (0-100), honouring `invert`. */
export function fill(c: Pick<Controller, "min" | "max" | "invert">, v: number): number {
  const p = ((v - (c.invert ? c.max : c.min)) * 100) / (c.max - c.min) * (c.invert ? -1 : 1);
  return Math.min(100, Math.max(0, Math.round(p)));
}

/** The native slider fills from the left (horizontal) or the bottom (vertical); the other directions show the complement. */
export const fromOrigin = (d: Direction | undefined): boolean => d !== "right-left" && d !== "top-bottom";
export const vertical = (d: Direction | undefined): boolean => d === "top-bottom" || d === "bottom-top";

/** Native slider position (0-100) for a value. */
export function nativeOf(c: Pick<Controller, "min" | "max" | "invert">, v: number, d: Direction | undefined): number {
  const p = fill(c, v);
  return fromOrigin(d) ? p : 100 - p;
}

/** The value (snapped to `step`, within the range) for a native slider position. */
export function valueOf(c: Pick<Controller, "min" | "max" | "invert" | "step">, s: number, d: Direction | undefined): number {
  const p = fromOrigin(d) ? s : 100 - s;
  const raw = c.invert ? c.max - ((c.max - c.min) * p) / 100 : c.min + ((c.max - c.min) * p) / 100;
  const snapped = c.min + Math.round((raw - c.min) / c.step) * c.step;
  return Math.round(Math.min(c.max, Math.max(c.min, snapped)) * 1000) / 1000;
}
