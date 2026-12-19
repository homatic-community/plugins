// Storybook scenarios (`npm run storybook`): one per documented option group and error state.
import { defineStories } from "@homatic/testing";
import { NOW, both, calendars, card, entities } from "./test/fixtures.ts";

const en = { language: "en", uses24h: true };
type R = { press: (n: unknown) => Promise<void>; find: (t: string, p: (n: { props: Record<string, unknown> }) => boolean) => unknown };
const s = (name: string, config: Record<string, unknown>, extra: Record<string, unknown> = {}) =>
  ({ name, config: { ...card, ...config }, entities: entities() as never, calendars: calendars() as never, now: NOW, locale: en, ...extra });
const tap = (label: string) => async (r: R) => { await r.press(r.find("Pressable", (p) => p.props.accessibilityLabel === label)); };

export default defineStories([
  s("Event list", { name: "Agenda", showDate: true }),
  s("Hungarian", {}, { locale: { language: "hu", uses24h: true } }),
  s("Two calendars", both),
  s("Today and tomorrow, week numbers", { showTodayTomorrow: true, showWeekNumber: true, eventDateFormat: "ddd D MMM" }),
  s("Time remaining, progress, current line", { showTimeRemaining: true, showProgressBar: true, showCurrentEventLine: true, maxDaysToShow: 2 }),
  s("Descriptions, icons, calendar names", { showDescription: true, showEventIcon: true, showCalendarName: true, entities: [{ entity: "calendar.family", name: "Family", icon: "mdi:home", color: "#ff6347" }] }),
  s("Multi-day split with parts", { showMultiDay: true, showMultiDayEventParts: true }),
  s("Limits and hidden events", { maxEventCount: 3 }),
  s("Filters and rewrites", { entities: [{ entity: "calendar.family", blocklist: "Gym|Standup", titleReplace: [{ from: "^Dentist", to: "Dr." }] }, { entity: "calendar.work", startTimeFilter: "10:00", endTimeFilter: "18:00" }] }),
  s("Compact, hours on the same line", { compactMode: true, hoursOnSameLine: true }),
  s("Finished events hidden", { hideFinishedEvents: true, allDayBottom: true }),
  s("No event days shown", { showNoEventDays: true, maxDaysToShow: 5, noEventText: "Nothing planned" }, { calendars: { "calendar.family": [calendars()["calendar.family"][3]] } as never }),
  s("Calendar mode", { defaultMode: "Calendar", name: "Calendar" }),
  s("Calendar mode, day picked", { defaultMode: "Calendar", calShowDescription: true }, { play: tap("Tuesday, June 16, 2026") }),
  s("Calendar mode with mode change", { defaultMode: "Calendar", name: "Switch me", enableModeChange: true }),
  s("Inline mode", { defaultMode: "Inline" }),
  s("Planner", { ...both, defaultMode: "Planner", plannerDaysToShow: 5, plannerRollingWeek: true }),
  s("Nothing to show", {}, { calendars: { "calendar.family": [] } as never }),
  s("Hidden when empty", { hideCardIfNoEvents: true }, { calendars: { "calendar.family": [] } as never }),
  s("No calendars configured", { entities: [] }),
  s("Calendar not readable", {}, { entities: {} as never }),
  s("Calendar unavailable", {}, { entities: { "calendar.family": "unavailable" } as never }),
  s("Failed action", { tap_action: { action: "perform-action", perform_action: "light.turn_on", target: { entity_id: "light.desk" } } }, { serviceError: "EFAILED", play: tap("Breakfast") }),
]);
