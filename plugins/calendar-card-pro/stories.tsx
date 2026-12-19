// Storybook scenarios (`npm run storybook`): one per documented option group and error state.
import { defineStories } from "@homatic/testing";
import { NOW, both, calendars, card, entities } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const s = (name: string, config: Record<string, unknown>, extra: Record<string, unknown> = {}) =>
  ({ name, config: { ...card, ...config }, entities: entities() as never, calendars: calendars() as never, now: NOW, locale: en, ...extra });

export default defineStories([
  s("Agenda", { title: "Family" }),
  s("Hungarian", {}, { locale: { language: "hu", uses24h: true } }),
  s("Two calendars", both),
  s("Countdown and time left", { show_countdown: true, show_time_left: true, show_progress_bar: true, days_to_show: 4 }),
  s("Multi-day split", { days_to_show: 5, split_multiday_events: true, show_progress_bar: true }),
  s("Details: description, duration, 12h", { show_description: true, show_duration: true, time_24h: false, remove_location_country: true, show_past_events: true }),
  s("Filters and replace", { days_to_show: 4, entities: [{ entity: "calendar.family", blocklist: "Gym|Standup", replace_pattern: "Dentist", replace_with: "Dr. visit" }, { entity: "calendar.work", private: true }] }),
  s("Compact", { days_to_show: 4, list: { compact_events_to_show: 3 } }),
  s("Week numbers and separators", { show_week_numbers: "iso", day_separator_width: "1px", today_indicator: "dot", event_background_opacity: 15, vertical_line_width: "4px" }),
  s("Time beside title, all-day badge", { time_position: "title", allday_badge: "title", days_to_show: 3 }),
  s("Latest first", { event_order: "latest_first", days_to_show: 4 }),
  s("Weather in the date column", { weather_entity: "weather.home", days_to_show: 3 }, { forecasts: { "weather.home": { daily: [0, 1, 2].map((i) => ({ datetime: new Date(2026, 5, 15 + i).toISOString(), condition: ["sunny", "rainy", "partlycloudy"][i], temperature: 24 - i * 3 })) } } as never }),
  s("Columns", { view: "column", days_to_show: 2 }),
  s("Columns, scrolling (cramp)", { view: "column", days_to_show: 4, column: { min_day_width: 150, min_days_to_show: 3, min_days_fallback: "cramp" } }),
  s("Month", { view: "month", toolbar: { show: true } }),
  s("Month with titles, two weeks", { view: "month", month: { start: "week", weeks: 2, min_day_width: 40 } }),
  s("Toolbar", { ...both, toolbar: { show: true, buttons: [{ icon: "mdi:plus", name: "Add", tap_action: { action: "none" } }] }, title: "Agenda" }),
  s("Grid (falls back)", { view: "grid", days_to_show: 2 }),
  s("Day picked in month", { view: "month" }, { play: async (r: { press: (n: unknown) => Promise<void>; find: (t: string, p: (n: { props: Record<string, unknown> }) => boolean) => unknown }) => { await r.press(r.find("Pressable", (p) => p.props.accessibilityLabel === "Tuesday, June 16, 2026")); } }),
  s("Event details", {}, { play: async (r: { press: (n: unknown) => Promise<void>; find: (t: string, p: (n: { props: Record<string, unknown> }) => boolean) => unknown }) => { await r.press(r.find("Pressable", (p) => p.props.accessibilityLabel === "Breakfast")); } }),
  s("Nothing planned", { show_empty_days: true }, { calendars: { "calendar.family": [] } as never }),
  s("No calendars configured", { entities: [] }),
  s("Calendar not readable", {}, { entities: {} as never }),
  s("Calendar unavailable", {}, { entities: { "calendar.family": "unavailable" } as never }),
  s("Failed action", { event_tap_action: { action: "perform-action", perform_action: "light.turn_on", target: { entity_id: "light.desk" } } }, { serviceError: "EFAILED", play: async (r: { press: (n: unknown) => Promise<void>; find: (t: string, p: (n: { props: Record<string, unknown> }) => boolean) => unknown }) => { await r.press(r.find("Pressable", (p) => p.props.accessibilityLabel === "Breakfast")); } }),
]);
