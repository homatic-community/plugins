// Storybook scenarios (`npm run storybook`): one per documented option and error state.
import { defineStories } from "@homatic/testing";
import { NOW, calendars, card, entities, pattern } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
const s = (name: string, config: Record<string, unknown>, extra: Record<string, unknown> = {}) =>
  ({ name, config: { ...card, pattern, ...config }, entities: entities() as never, calendars: calendars() as never, now: NOW, locale: en, ...extra });

export default defineStories([
  s("Cards", {}),
  s("Hungarian", {}, { locale: { language: "hu", uses24h: true } }),
  s("Title, full size", { name: "Bins", full_size: true }),
  s("Two per row, vertical", { layout: "vertical", items_per_row: 2 }),
  s("Day counter", { day_style: "counter" }),
  s("Weekday", { day_style: "weekday" }),
  s("Custom date format", { day_style: "custom", day_style_format: "EEE d. MMM" }),
  s("Hidden time, no label", { hide_time_range: true, with_label: false }),
  s("Colour on icon", { color_mode: "icon" }),
  s("Event summary, no grouping", { use_summary: true, event_grouping: false }),
  s("Filtered by pattern", { filter_events: true }),
  s("Location filter", { location: "depot" }),
  s("Only all-day events", { only_all_day_events: true }),
  s("Longer horizon", { next_days: 10 }),
  s("Chips", { card_style: "chip" }),
  s("Chips, spaced", { card_style: "chip", alignment_style: "space" }),
  s("Chips, right, no label", { card_style: "chip", alignment_style: "right", with_label: false }),
  s("Icons", { card_style: "icon", icon_size: 36 }),
  s("Picture instead of icon", { pattern: [{ type: "organic", pattern: "braun", picture: "/local/bin.png", icon: "mdi:flower", color: "green" }, ...pattern.slice(1)] }),
  s("Debug", { debug: true }),
  s("Nothing to collect", {}, { calendars: { "calendar.waste": [] } as never }),
  s("No calendar configured", { entities: [] }),
  s("Calendar not readable", {}, { entities: {} as never }),
  s("Calendar unavailable", {}, { entities: { "calendar.waste": "unavailable" } as never }),
]);
