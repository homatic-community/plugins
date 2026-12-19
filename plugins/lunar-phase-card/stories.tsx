// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories } from "@homatic/testing";
import { AT, badge, card, entities } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const s = (name: string, config: Record<string, unknown>, extra: Record<string, unknown> = {}) =>
  ({ name, config: { ...card, ...config }, entities: entities() as never, locale: en, now: AT.waning, ...extra });
const press = (label: string) => async (r: { press(n: unknown): Promise<void>; find(t: string, p: (n: { props: Record<string, unknown> }) => boolean): unknown }) => { await r.press(r.find("Pressable", (p) => p.props.accessibilityLabel === label)); };

export default defineStories([
  s("Waning gibbous", {}),
  s("New moon", {}, { now: AT.newMoon }),
  s("Waxing crescent", {}, { now: AT.crescent }),
  s("First quarter", {}, { now: AT.firstQuarter }),
  s("Waxing gibbous", {}, { now: AT.gibbous }),
  s("Full moon", {}, { now: AT.fullMoon }),
  s("Last quarter", {}, { now: AT.lastQuarter }),
  s("Waning crescent", {}, { now: AT.oldCrescent }),
  s("Light dashboard", {}, { theme: { colorScheme: "light" } }),
  s("Hungarian", {}, { locale: { language: "hu", uses24h: true } }),
  s("Second page of data", {}, { play: press("Next") }),
  s("All items on one page, miles, 12 hour", { max_data_per_page: 12, mile_unit: true, "12hr_format": true, number_decimals: 1 }),
  s("Hidden items", { hide_items: ["moonAge", "distance", "azimuthDegress", "altitudeDegrees"] }),
  s("Southern hemisphere", { southern_hemisphere: true, location_source: "entity", entity: "sensor.cabin" }, { now: AT.firstQuarter }),
  s("Location: custom coordinates", { location_source: "custom", latitude: 35.7, longitude: 139.7, max_data_per_page: 12 }),
  s("Location: entity without coordinates", { location_source: "entity", entity: "sensor.no_place", max_data_per_page: 12 }),
  s("No location at all", { max_data_per_page: 12 }, { entities: {} }),
  s("Moon on the left", { moon_position: "left" }),
  s("Font config", { font_config: { header_font_size: "xx-large", header_font_style: "uppercase", header_font_color: "#ffcc80", label_font_size: "large", label_font_style: "capitalize", label_font_color: "#80cbc4" } }),
  s("Labels hidden", { font_config: { hide_label: true } }),
  s("Compact view", { compact_view: true }),
  s("Compact view, labels hidden", { compact_view: true, hide_compact_label: true }),
  s("Compact minimal", { compact_view: true, compact_mode: "minimal" }),
  s("Compact menu buttons", { compact_menu_button: true }),
  s("No menu buttons", { hide_buttons: true }),
  s("Background hidden", { hide_background: true }),
  s("Background hidden, light dashboard", { hide_background: true }, { theme: { colorScheme: "light" } }),
  s("No starfield", { hide_starfield: true }),
  s("Custom background image", { custom_background: "/local/night-sky.png" }),
  s("theme_mode: light on a dark dashboard", { theme_mode: "light" }),
  s("theme_mode: dark on a light dashboard", { theme_mode: "dark" }, { theme: { colorScheme: "light" } }),
  s("Phases section", { default_section: "calendar" }),
  s("Phases in a modal", { calendar_modal: true }, { play: press("Phases") }),
  s("Horizon graph", { default_section: "horizon" }),
  s("Horizon graph with ticks and legend", { default_section: "horizon", graph_chart_config: { y_ticks: true, x_ticks: true, show_legend: true, legend_position: "top", legend_align: "center", y_ticks_step_size: 20, time_step_size: 60 } }),
  s("Horizon graph, dynamic window", { default_section: "horizon", graph_chart_config: { graph_type: "dynamic", y_ticks: true, y_ticks_position: "right", show_legend: true, legend_position: "bottom", legend_align: "right" } }),
  s("Horizon graph without time labels, now or highest", { default_section: "horizon", graph_chart_config: { show_time: false, show_current: false, show_highest: false } }),
  s("Horizon graph without location", { default_section: "horizon" }, { entities: {} }),
  s("Calendar", { default_section: "full_calendar" }),
  s("Calendar, six week rows", { default_section: "full_calendar" }, { now: Date.UTC(2026, 7, 10, 12) }),
  s("Calendar, a day selected", { default_section: "full_calendar" }, { play: press("Jul 10, 2026") }),
  s("Narrow card", {}, { layout: { width: 220 } }),
  { name: "Badge", config: badge, entities: entities() as never, locale: en, now: AT.waning },
  { name: "Badge: emoji, name and two values", config: { ...badge, icon_type: "emoji", show_name: true, name: "moonFraction", state_content: ["moonFraction", "moonAge"] }, entities: entities() as never, locale: en, now: AT.waning },
  { name: "Badge: icon, custom name", config: { ...badge, icon_type: "icon", show_name: true, custom_name: true, name: "Luna", state_content: "nextFullMoon" }, entities: entities() as never, locale: en, now: AT.waning },
  { name: "Badge: action fails", config: { ...badge, tap_action: { action: "url", url: "https://example.com" } }, entities: entities() as never, locale: en, now: AT.waning, play: async (r: { press(n: unknown): Promise<void>; find(t: string): unknown }) => { await r.press(r.find("Pressable")); } },
]);
