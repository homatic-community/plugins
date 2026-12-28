// Storybook scenarios (`npm run storybook`): one per documented option group and error state.
import { defineStories, mock } from "@homatic/testing";

const entities = {
  "calendar.family": { state: "off", attributes: { friendly_name: "Family" } },
  "calendar.work": { state: "off", attributes: { friendly_name: "Work" } },
};
const config = { type: "custom:calendar-card-plus", entities: ["calendar.family", "calendar.work"] };
const week = { upcoming_events: true, days: 5 };
const base = { entities: entities as never, calendars: mock.calendar.events };

export default defineStories([
  { name: "Next event (today)", config, ...base },
  { name: "Next event and more", config: { ...config, ...week }, ...base },
  { name: "Unfolded list", config: { ...config, ...week, unfold_events: true }, ...base },
  { name: "Date, time, duration, weekday", config: { ...config, ...week, unfold_events: true, show_date: true, show_time: true, show_duration: true, show_weekday: true }, ...base },
  { name: "Location and calendar name", config: { ...config, ...week, unfold_events: true, show_location: true, show_calendar_name: true, show_divider: true }, ...base },
  { name: "max_lines", config: { ...config, ...week, unfold_events: true, max_lines: 2 }, ...base },
  { name: "Grouped by day, empty days", config: { ...config, ...week, unfold_events: true, group_by_date: true, show_empty_days: true, empty_text: "Nothing planned" }, ...base },
  { name: "Colours and dark icon", config: { ...config, ...week, unfold_events: true, dark_mode: true, calendar_colors: { "calendar.family": "#3dd68c" }, calendar_background_colors: { "calendar.family": "#3dd68c22" }, background_color: "#ffffff11" }, ...base },
  { name: "Magyar", config: { ...config, ...week, unfold_events: true, show_time: true }, ...base, locale: { language: "hu", uses24h: true } },
  { name: "No events", config, entities: entities as never, calendars: {} },
  { name: "No calendars named", config: { type: "custom:calendar-card-plus" }, entities: entities as never },
]);
