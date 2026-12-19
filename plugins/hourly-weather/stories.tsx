// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories } from "@homatic/testing";
import { ents, forecasts, minimal } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const s = (name: string, config: Record<string, unknown>, e: Record<string, unknown> = ents(), extra: Record<string, unknown> = {}) =>
  ({ name, config: { ...minimal, ...config }, entities: e as never, locale: en, forecasts: forecasts as never, templates: { name: "Tomorrow", num_segments: "8", offset: "2", label_spacing: "2" } as never, ...extra });

export default defineStories([
  s("Default", {}),
  s("Hungarian", { show_current: true }, ents(), { locale: { language: "hu", uses24h: true } }),
  s("Language option", { language: "hu", name: "Következő órák" }),
  s("Title text and 18 segments", { name: "Next 18 hours", num_segments: 18, label_spacing: 3 }),
  s("No title, hours hidden", { name: null, hide_hours: true }),
  s("Show current", { show_current: true, num_segments: 8 }),
  s("Offset and spacing", { offset: 3, num_segments: 9, label_spacing: 3 }),
  s("Auto label spacing, 24 segments", { num_segments: 24, label_spacing: 1, auto_label_spacing: true }),
  s("Hide minutes", { hide_minutes: true }),
  s("Temperatures hidden, bar only", { hide_temperatures: true, hide_hours: true }),
  s("Rounded temperatures, current", { round_temperatures: true, show_current: true }),
  s("Labels only (no bar)", { hide_bar: true }),
  s("Icons: single per span", { icons: true }),
  s("Icons: every segment", { icons: true, icon_fill: "full" }),
  s("Icons: every 2nd segment", { icons: true, icon_fill: 2 }),
  s("Custom colours and icons", { icons: true, colors: { sunny: "#bbccee", rainy: { background: "#223355", foreground: "#ffffff" }, cloudy: "rgba(120, 120, 140, 0.9)", snowy: "var(--primary-color)" }, icon_map: { sunny: "mdi:emoticon-cool", cloudy: "mdi:cloud-outline" } }),
  s("Wind: speed and direction", { show_wind: true, num_segments: 8, label_spacing: 2 }),
  s("Wind: barbs", { show_wind: "barb", num_segments: 8, label_spacing: 1 }),
  s("Wind: barbs, speed and direction", { show_wind: "barb-speed-and-direction", num_segments: 8, label_spacing: 2 }),
  s("Precipitation amount and probability", { show_precipitation_amounts: true, show_precipitation_probability: true, label_spacing: 3 }),
  s("Dates at day boundaries", { show_date: "boundary", num_segments: 24, label_spacing: 4 }),
  s("Dates everywhere", { show_date: "all", num_segments: 8, label_spacing: 2 }),
  s("Template options", { name: "{{ 'Tomorrow' }}", num_segments: "{{ 8 }}", offset: "{{ 2 }}", label_spacing: "{{ 2 }}" }),
  s("Daily forecast type", { forecast_type: "daily", num_segments: 7, label_spacing: 1, name: "Next days" }),
  s("Twice-daily forecast type", { forecast_type: "twice-daily", num_segments: 8, label_spacing: 2 }),
  s("Hold and double tap actions", { hold_action: { action: "navigate", navigation_path: "/lovelace/weather" }, double_tap_action: { action: "more-info" } }),
  s("Tap action fails", { tap_action: { action: "perform-action", perform_action: "light.turn_on", target: { entity_id: "light.k" } } }, ents(), {
    serviceError: "EFAILED", play: async (r: { press(n: unknown): Promise<void>; find(t: string): unknown }) => { await r.press(r.find("Pressable")); } }),
  s("No forecast", {}, ents(), { forecasts: {} as never }),
  s("Weather unavailable", {}, { ...ents(), "weather.home": "unavailable" }),
  s("Missing entity", { entity: undefined }),
]);
