// Storybook scenarios (`npm run storybook`): one per documented option group and error state.
import { defineStories } from "@homatic/testing";
import { NOW, both, calendars, card, entities } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
type R = { press: (n: unknown) => Promise<void>; find: (t: string, p: (n: { props: Record<string, unknown> }) => boolean) => unknown };
const s = (name: string, config: Record<string, unknown>, extra: Record<string, unknown> = {}) =>
  ({ name, config: { ...card, ...config }, entities: entities() as never, calendars: calendars() as never, now: NOW, locale: en, ...extra });
const tap = (label: string) => async (r: R) => { await r.press(r.find("Pressable", (p) => p.props.accessibilityLabel === label)); };
const forecast = { "weather.home": { daily: [0, 1, 2, 3].map((i) => ({ datetime: new Date(2026, 5, 15 + i).toISOString(), condition: ["sunny", "rainy", "partlycloudy", "cloudy"][i], temperature: 24 - i * 2, templow: 14 - i })) } };

export default defineStories([
  s("Week", { title: "Week planner", days: 4 }),
  s("Hungarian", { locale: "hu", days: 3 }, { locale: { language: "hu", uses24h: true } }),
  s("Two calendars with legend", { ...both, days: 3, showLegend: true, legendToggle: true, showLocation: true }),
  s("Weather", { days: 3, weather: { entity: "weather.home", showTemperature: true, showLowTemperature: true, roundTemperature: true } }, { forecasts: forecast as never }),
  s("Compact, two columns", { days: 4, compact: true, columns: { extraSmall: 2 } }),
  s("Description and location", { days: 2, showDescription: true, showLocation: true, maxDayEvents: 2 }),
  s("Navigation", { days: 3, showNavigation: true }),
  s("Combined similar events", { calendars: [{ entity: "calendar.family", color: "#e6c229" }, { entity: "calendar.shared", color: "#1a8fe3" }], days: 1, combineSimilarEvents: true }),
  s("Multi-day: multiple", { days: 5, multiDayMode: "multiple", multiDayTimeFormat: "d LLL HH:mm" }),
  s("Hide past, hide days without events", { days: 5, hidePastEvents: true, hideDaysWithoutEvents: true }),
  s("Custom texts and formats", { days: 3, dayFormat: "cccc d LLL", timeFormat: "h:mm a", texts: { today: "", tomorrow: "", fullDay: "All-day", noEvents: "Free" } }),
  s("Filters and replacements", { days: 3, filter: "Gym|Standup", calendars: [{ entity: "calendar.family", color: "#e6c229", replaceTitleText: { Breakfast: "Brunch" }, filterText: " trip" }] }),
  s("Starting on Sunday", { days: 7, startingDay: "sunday", hideWeekend: false, texts: { today: "", tomorrow: "", yesterday: "" } }),
  s("Month", { days: "month", startingDay: "monday", showWeekDayText: false }),
  s("Event details", { days: 2 }, { play: tap("Breakfast") }),
  s("Card action instead of details", { days: 2, actions: { tap_action: { action: "navigate", navigation_path: "/lovelace/calendar" } } }),
  s("Nothing planned", { days: 2 }, { calendars: { "calendar.family": [] } as never }),
  s("No calendars configured", { calendars: [] }),
  s("Calendar not readable", {}, { entities: {} as never }),
  s("Failed action", { days: 1, actions: { tap_action: { action: "perform-action", perform_action: "light.turn_on", target: { entity_id: "light.desk" } } } }, { serviceError: "EFAILED", play: tap("Action") }),
]);
