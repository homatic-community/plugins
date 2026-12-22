import type { ActionConfig, HassEntity, JSONValue } from "@homatic/sdk";
import type { Strings } from "./strings.ts";

export interface Config {
  entity?: string;
  min?: number;
  max?: number;
  step?: number;
  toggle?: boolean;
  hide_state?: boolean;
  hide_when_off?: boolean;
  grow?: boolean;
  full_row?: boolean;
  show_icon?: boolean;
  attribute?: string;
  colorize?: boolean;
  dir?: string;
  name?: string;
  icon?: string;
  image?: string;
}

export interface Call { domain: string; service: string; data: Record<string, JSONValue> }

/** What a domain's slider shows and does; the services are the ones the manifest lists. */
export interface Controller {
  value: number;
  min: number;
  max: number;
  step: number;
  /** The text next to the slider. */
  text: string;
  isOff: boolean;
  hasSlider: boolean;
  /** Which kind of toggle the row can show. */
  toggle: "switch" | "mute" | "cover" | null;
  /** Primitive track styling for `colorize`. */
  track?: { style: "colorTemperature" | "hue" | "brightness" | "gradient"; gradient?: string[] };
  /** The service calls that set `v`. */
  calls(v: number): Call[];
}

export const DOMAINS = ["light", "media_player", "climate", "cover", "fan", "input_number", "input_select", "number", "timer", "humidifier", "water_heater"];
export const LIGHT_ATTRIBUTES = ["brightness_pct", "brightness", "color_temp", "hue", "saturation", "red", "green", "blue", "effect", "white", "cold_white", "warm_white"];
export const domainOf = (id: string): string => id.split(".")[0] ?? "";

const num = (v: unknown, d = 0): number => { const n = typeof v === "number" ? v : Number(v); return Number.isFinite(n) ? n : d; };
const list = (v: unknown): number[] => (Array.isArray(v) ? v.map((x) => num(x)) : []);
const hasMode = (a: Record<string, unknown>, modes: string[]) => Array.isArray(a.supported_color_modes) && a.supported_color_modes.some((m) => modes.includes(String(m)));
const feature = (a: Record<string, unknown>, bit: number) => (num(a.supported_features) & bit) !== 0;
const rgbww = (a: Record<string, unknown>): number[] => {
  switch (a.color_mode) {
    case "rgb": case "hs": case "xy": return [...list(a.rgb_color), 0, 0];
    case "rgbw": return [...list(a.rgbw_color), 0];
    case "rgbww": return list(a.rgbww_color);
    default: return [0, 0, 0, 0, 0];
  }
};
const RGB = { red: 0, green: 1, blue: 2, white: 3, cold_white: 3, warm_white: 4 } as const;

/** Rounds to the step, like the original's `value` getter. */
export const snap = (v: number, step: number): number => (v ? Math.round(v / (step || 1)) * (step || 1) : 0);

function light(e: HassEntity, attribute: string, s: Strings): Controller {
  const a = e.attributes;
  const on = e.state === "on";
  const id = e.entity_id;
  const turn = (data: Record<string, JSONValue>): Call[] => [{ domain: "light", service: "turn_on", data: { entity_id: id, ...data } }];
  const off: Call[] = [{ domain: "light", service: "turn_off", data: { entity_id: id } }];
  const colors = rgbww(a);
  const hs = list(a.hs_color);
  const effects = Array.isArray(a.effect_list) ? a.effect_list.map(String) : [];
  const temp = feature(a, 2) || hasMode(a, ["color_temp"]);
  const rgb = feature(a, 16) || hasMode(a, ["rgb", "rgbw", "rgbww"]);
  const hsMode = feature(a, 16) || hasMode(a, ["hs"]);
  const bright = feature(a, 1) || temp || rgb || hsMode || hasMode(a, ["xy", "brightness"]);
  let value = 0, min = 0, max = 100, step = 5, text = "", slider = false;
  let calls: (v: number) => Call[] = () => [];
  switch (attribute) {
    case "brightness":
    case "brightness_pct": {
      const pct = attribute === "brightness_pct";
      value = on ? Math.round(pct ? (num(a.brightness) * 100) / 255 : num(a.brightness)) : 0;
      max = pct ? 100 : 255;
      slider = "brightness" in a || bright;
      text = pct ? `${value} %` : `${value}`;
      calls = (v) => { const b = pct ? Math.round((v / 100) * 255) : Math.round(v); return b ? turn({ brightness: b }) : off; };
      break;
    }
    case "color_temp":
      value = on ? Math.round(num(a.color_temp_kelvin)) : 0;
      min = num(a.min_color_temp_kelvin); max = num(a.max_color_temp_kelvin);
      slider = "color_temp" in a || "color_temp_kelvin" in a || temp;
      text = `${value} K`;
      calls = (v) => turn({ color_temp_kelvin: v });
      break;
    case "red": case "green": case "blue":
      value = on && a.rgb_color ? Math.round(colors[RGB[attribute]] ?? 0) : 0; max = 255;
      slider = "rgb_color" in a || rgb || hsMode;
      text = String(value);
      calls = (v) => {
        const c = [...colors]; c[RGB[attribute]] = v;
        return a.color_mode === "rgbww" ? turn({ rgbww_color: c }) : a.color_mode === "rgbw" ? turn({ rgbw_color: c.slice(0, 4) }) : turn({ rgb_color: c.slice(0, 3) });
      };
      break;
    case "white": case "cold_white": case "warm_white": {
      const has = attribute === "white" ? hasMode(a, ["rgbw"]) : hasMode(a, ["rgbww"]);
      value = on && (attribute === "white" ? a.rgbw_color : a.rgbww_color) ? Math.round(((colors[RGB[attribute]] ?? 0) * 100) / 255) : 0;
      slider = has; text = `${value}`;
      calls = (v) => {
        const c = [...colors]; c[RGB[attribute]] = Math.round((v / 100) * 255);
        return attribute === "white" ? turn({ rgbw_color: c.slice(0, 4) }) : turn({ rgbww_color: c });
      };
      break;
    }
    case "hue": case "saturation": {
      const i = attribute === "hue" ? 0 : 1;
      value = on && a.hs_color ? Math.round(hs[i] ?? 0) : 0; max = attribute === "hue" ? 360 : 100;
      slider = "hs_color" in a || hsMode || rgb;
      text = attribute === "hue" ? `${value} °` : `${value} %`;
      calls = (v) => { const c = hs.length ? [...hs] : [0, 0]; c[i] = v; return turn({ hs_color: c }); };
      break;
    }
    case "effect":
      value = on ? effects.indexOf(String(a.effect)) : 0; max = Math.max(effects.length - 1, 0); step = 1;
      slider = effects.length > 0; text = on ? String(a.effect ?? "") : "";
      calls = (v) => (effects[v] !== undefined ? turn({ effect: effects[v]! }) : []);
      break;
  }
  if (!on) text = s.off;
  const track: Controller["track"] = attribute === "hue" ? { style: "hue" }
    : attribute === "color_temp" ? { style: "colorTemperature" }
    : attribute === "brightness" || attribute === "brightness_pct" ? { style: "brightness" }
    : attribute === "red" ? { style: "gradient", gradient: ["#000000", "#ff0000"] }
    : attribute === "green" ? { style: "gradient", gradient: ["#000000", "#00ff00"] }
    : attribute === "blue" ? { style: "gradient", gradient: ["#000000", "#0000ff"] }
    : attribute === "saturation" ? { style: "gradient", gradient: ["#ffffff", "#ff3333"] }
    : undefined;
  return { value, min, max, step, text, isOff: !on, hasSlider: slider, toggle: "switch", track, calls };
}

/** The slider's behaviour for the entity's domain (a port of what the original does per domain). Undefined: unsupported. */
export function controllerFor(e: HassEntity, config: Config, s: Strings): Controller | undefined {
  const a = e.attributes;
  const id = e.entity_id;
  const d = domainOf(id);
  const call = (domain: string, service: string, data: Record<string, JSONValue> = {}): Call => ({ domain, service, data: { entity_id: id, ...data } });
  const base = { min: 0, max: 100, step: 5, text: "", isOff: false, hasSlider: true, toggle: null, calls: () => [] as Call[], value: 0 };
  switch (d) {
    case "light": return light(e, config.attribute || "brightness_pct", s);
    case "climate": case "water_heater":
      return { ...base, value: num(a.temperature), min: num(a.min_temp), max: num(a.max_temp), step: 1, isOff: e.state === "off", toggle: null,
        text: `${num(a.temperature)} ${typeof a.temperature_unit === "string" ? a.temperature_unit : "°"}`.trim(),
        calls: (v) => [call(d, "set_temperature", { temperature: v })] };
    case "humidifier":
      return { ...base, value: num(a.humidity), min: num(a.min_humidity), max: num(a.max_humidity), step: 1, isOff: e.state === "off", toggle: "switch",
        text: `${num(a.humidity)} %`, calls: (v) => [call(d, "set_humidity", { humidity: v })] };
    case "cover": {
      const attribute = config.attribute === "tilt" ? "tilt" : "position";
      const key = attribute === "tilt" ? "current_tilt_position" : "current_position";
      const value = attribute === "position" && e.state === "closed" ? 0 : num(a[key]);
      const supports = key in a || feature(a, attribute === "tilt" ? 128 : 4);
      return { ...base, value, step: 10, isOff: e.state === "closed" || value === 0, hasSlider: supports, toggle: "cover",
        text: attribute === "position" && e.state === "closed" ? s.closed : attribute === "position" && value === 100 ? s.open : `${value} %`,
        calls: (v) => [call("cover", attribute === "tilt" ? "set_cover_tilt_position" : "set_cover_position", attribute === "tilt" ? { tilt_position: v } : { position: v })] };
    }
    case "media_player": {
      const muted = a.is_volume_muted === true;
      const value = muted ? 0 : Math.round(num(a.volume_level) * 100);
      return { ...base, value, isOff: e.state === "off" || value === 0, toggle: "mute", text: muted ? "-" : a.volume_level ? `${value} %` : s.off,
        calls: (v) => [call("media_player", "volume_set", { volume_level: v / 100 }), ...(v && muted ? [call("media_player", "volume_mute", { is_volume_muted: false })] : [])] };
    }
    case "fan": {
      const off = e.state === "off";
      return { ...base, value: off ? 0 : num(a.percentage), step: num(a.percentage_step, 5), isOff: off || num(a.percentage) === 0, toggle: "switch", hasSlider: "percentage" in a,
        text: off ? s.off : `${num(a.percentage)} %`,
        calls: (v) => (v > 0 ? [call("fan", "set_percentage", { percentage: v })] : [call("fan", "turn_off")]) };
    }
    case "input_number":
      return { ...base, value: num(e.state), min: num(a.min), max: num(a.max, 100), step: num(a.step, 1), hasSlider: a.mode === "slider",
        text: `${parseFloat(e.state)} ${typeof a.unit_of_measurement === "string" ? a.unit_of_measurement : ""}`.trim(),
        calls: (v) => [call("input_number", "set_value", { value: v })] };
    case "number":
      return { ...base, value: num(e.state), min: num(a.min), max: num(a.max, 100), step: num(a.step, 1),
        text: `${parseFloat(e.state)} ${typeof a.unit_of_measurement === "string" ? a.unit_of_measurement : ""}`.trim(),
        calls: (v) => [call("number", "set_value", { value: v })] };
    case "input_select": {
      const options = Array.isArray(a.options) ? a.options.map(String) : [];
      return { ...base, value: options.indexOf(e.state), min: 0, max: Math.max(options.length - 1, 0), step: 1, hasSlider: options.length > 0, text: e.state,
        calls: (v) => (options[v] !== undefined ? [call("input_select", "select_option", { option: options[v]! })] : []) };
    }
    case "timer":
      return { ...base, max: 300, step: 1, isOff: e.state !== "active", text: "",
        calls: (v) => [v ? call("timer", "start", { duration: v }) : call("timer", "finish")] };
    default: return undefined;
  }
}

/** Seconds a timer has left now: its `remaining` (counted down since it went active). */
export function timerRemaining(e: HassEntity, now: number): number {
  const r = e.attributes.remaining;
  if (typeof r !== "string") return 0;
  const p = r.split(":").map(Number);
  let left = (p[0] ?? 0) * 3600 + (p[1] ?? 0) * 60 + (p[2] ?? 0);
  if (e.state === "active") left = Math.max(left - (now - Date.parse(e.last_changed)) / 1000, 0);
  return Number.isFinite(left) ? left : 0;
}

export function clock(sec: number): string {
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = Math.floor(sec % 60);
  const p = (x: number) => String(x).padStart(2, "0");
  return h > 0 ? `${h}:${p(m)}:${p(s)}` : m > 0 ? `${m}:${p(s)}` : String(s);
}

/** A Lovelace action config, or the fallback (`undefined` for `none` or when absent). */
export function actionOf(a: unknown, fallback?: ActionConfig): ActionConfig | undefined {
  if (typeof a === "object" && a !== null && !Array.isArray(a) && typeof (a as { action?: unknown }).action === "string") {
    return (a as { action: string }).action === "none" ? undefined : (a as unknown as ActionConfig);
  }
  return fallback;
}

/** Whether the entity is in an active state (for `state_color`). */
export { stateActive as active } from "@homatic/sdk";

const SPAN: Record<string, [string, string]> = { s: ["s", "másodperce"], min: ["min", "perce"], h: ["h", "órája"], d: ["d", "napja"] };

/** `5 min ago` for an ISO time. */
export function ago(iso: unknown, now: number, language: string): string {
  const t = typeof iso === "string" ? Date.parse(iso) : NaN;
  if (Number.isNaN(t)) return "";
  const sec = Math.max(0, Math.round((now - t) / 1000));
  const [n, u] = sec < 60 ? [sec, "s"] : sec < 3600 ? [Math.floor(sec / 60), "min"] : sec < 86400 ? [Math.floor(sec / 3600), "h"] : [Math.floor(sec / 86400), "d"];
  return language === "hu" ? `${n} ${SPAN[u!]![1]}` : `${n} ${SPAN[u!]![0]} ago`;
}

/** The entities-card `secondary_info` keywords. */
export function secondaryInfo(info: unknown, e: HassEntity, now: number, language: string): string {
  const a = e.attributes;
  switch (info) {
    case "entity-id": return e.entity_id;
    case "last-changed": return ago(e.last_changed, now, language);
    case "last-updated": return ago(e.last_updated, now, language);
    case "last-triggered": return ago(a.last_triggered, now, language);
    case "position": return typeof a.current_position === "number" ? `${a.current_position} %` : "";
    case "tilt-position": return typeof a.current_tilt_position === "number" ? `${a.current_tilt_position} %` : "";
    case "brightness": return typeof a.brightness === "number" ? `${Math.round((a.brightness / 255) * 100)} %` : "";
    default: return "";
  }
}
