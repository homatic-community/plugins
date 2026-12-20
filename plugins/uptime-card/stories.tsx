// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories } from "@homatic/testing";
import { ents, history } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const base = { type: "custom:uptime-card", entity: "binary_sensor.router" };
const s = (name: string, config: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({ name, config, entities: ents() as never, history: history as never, locale: en, ...extra });

export default defineStories([
  s("Default", base),
  s("Hungarian", base, { locale: { language: "hu", uses24h: true } }),
  s("Dark", base, { theme: { colorScheme: "dark" } }),
  s("Example 1: update sensor, adaptive status", { type: "custom:uptime-card", entity: "binary_sensor.nas", icon: "mdi:raspberry-pi", title_template: "HA update", status_adaptive_color: true, alias: { ok: "Update available!", ko: "Nothing new" }, color: { icon: "grey" }, show: { footer: false }, duration: { quantity: 1, unit: "week" } }),
  s("Example 2: sun", { type: "custom:uptime-card", entity: "sun.sun", title_template: "Sun", icon: "mdi:weather-sunny", ko_icon: "mdi:weather-sunny-off", ko: "below_horizon", icon_adaptive_color: true, title_adaptive_color: true, color: { ok: "#F9d71C", ko: "#053752", half: "#EF810E" }, bar: { spacing: 4, height: 10, round: 4 }, show: { average: false, status: false }, alignment: { status: "spaced", header: "left", icon_first: true }, tap_action: { action: "more-info" }, duration: { quantity: 1, unit: "day" } }),
  s("Example 3: few wide bars", { type: "custom:uptime-card", entity: "binary_sensor.router", title_template: "https://www.google.com/", icon: "mdi:heart", title_adaptive_color: true, average_template: "[[[ return variables.uptime.toFixed(2); ]]]% uptime", bar: { height: 46, round: 0, spacing: 10, amount: 6 }, show: { status: false, icon: false }, tap_action: { action: "url", url_path: "https://www.google.com/" }, alignment: { status: "spaced", header: "center" }, duration: { quantity: 3, unit: "day" } }),
  s("Attribute and ok list", { type: "custom:uptime-card", entity: "sensor.mode", attribute: "level", ok: ["high", "mid"], ko: "low", none: "off", title_template: "Mode level" }),
  s("Non-binary: ok only", { type: "custom:uptime-card", entity: "sensor.mode", ok: "eco" }),
  s("Non-binary: ko only", { type: "custom:uptime-card", entity: "sensor.mode", ko: ["off", "boost"], none: "unavailable" }),
  s("Non-binary without ok or ko (all unknown)", { type: "custom:uptime-card", entity: "sensor.mode" }),
  s("none state, none icon", { type: "custom:uptime-card", entity: "sensor.mode", ok: "eco", ko: "boost", none: ["off"], none_icon: "mdi:help-circle", ko_icon: "mdi:alert", icon: "mdi:check" }),
  s("Colour thresholds", { ...base, color_thresholds: [{ value: 20, color: "red" }, { value: 40, color: "blue" }, { value: 60, color: "orange" }, { value: 100, color: "green" }] }),
  s("Severity 50", { ...base, severity: 50 }),
  s("Custom colours", { ...base, color: { ok: "#2e7d32", ko: "#b71c1c", half: "#f9a825", none: "#90a4ae", title: "#1565c0", status: "#6a1b9a", icon: "#00897b", tooltip: "#ef6c00", footer: "#78909c" } }),
  s("Bar size, rounding, spacing, amount", { ...base, bar: { height: 24, round: 8, spacing: 2, amount: 60 } }),
  s("Hide header, icon, status, average", { ...base, show: { header: false, icon: false, status: false, average: false } }),
  s("Hide timeline", { ...base, show: { timeline: false } }),
  s("Hide title", { ...base, show: { title: false } }),
  s("Alignment: right, tooltip first", { ...base, alignment: { header: "right", status: "right", tooltip_first: true } }),
  s("Alignment: center, icon first", { ...base, alignment: { header: "center", status: "center", icon_first: true } }),
  s("Templates: status, title, average", { ...base, status_template: "[[[ return entity.attributes.friendly_name + ' is ' + variables.current ]]]", title_template: "[[[ return entity.attributes.friendly_name.toUpperCase() ]]]!", average_template: "[[[ return Math.round(variables.uptime) ]]] % up" }),
  s("Template the interpreter can't run", { ...base, title_template: "[[[ const a = 1; return a ]]]" }),
  s("Clipping", { ...base, title_template: "A very long title that will be clipped", clip: { title: 12, status: 4 } }),
  s("Duration: 12 hours", { ...base, duration: { quantity: 12, unit: "hour" } }),
  s("Duration: 30 minutes", { ...base, duration: { quantity: 30, unit: "minute" } }),
  s("Duration: 2 months (31 days recorded)", { ...base, duration: { quantity: 2, unit: "month" } }),
  s("hours_to_show (legacy)", { ...base, hours_to_show: 6 }),
  s("Tooltip: picked bar, 24 h", { ...base, tooltip: { hour24: true }, tooltip_adaptive_color: true }, { play: async (r: any) => { await r.tapAt(r.find("Pressable", (n: any) => n.props.onTapLocation !== undefined), 0.55, 0.5); } }),
  s("Tooltip: custom template", { ...base, tooltip: { template: "[[[ return variables.average ]]] % between [[[ return variables.from_date ]]] and [[[ return variables.to_date ]]]" } }, { play: async (r: any) => { await r.tapAt(r.find("Pressable", (n: any) => n.props.onTapLocation !== undefined), 0.3, 0.5); } }),
  s("Blink on ko (fade on the status)", { ...base, entity: "binary_sensor.nas", blink: { effect: "fade", target: "status", speed: 1 } }),
  s("Blink on the card", { ...base, entity: "binary_sensor.nas", blink: { effect: "fade", target: "card", speed: 2 } }),
  s("Action: toggle", { ...base, tap_action: { action: "toggle" } }),
  s("Action: call-service fails", { ...base, tap_action: { action: "call-service", service: "switch.turn_on", service_data: {}, target: { entity_id: "binary_sensor.router" } } }, { serviceError: "EFAILED", play: async (r: any) => { await r.press(r.findAll("Pressable")[0]); } }),
  s("Unavailable entity", { ...base, entity: "sensor.unavailable_thing" }),
  s("Missing entity", { ...base, entity: "binary_sensor.missing" }),
  s("No history", base, { history: (() => []) as never }),
  s("Missing entity option", { type: "custom:uptime-card" }),
]);
