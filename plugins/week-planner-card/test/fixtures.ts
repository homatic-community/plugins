/** Monday 08:00 local time, so the tests don't depend on the machine's time zone. */
export const NOW = new Date(2026, 5, 15, 8, 0).getTime();
const at = (d: number, h: number, m = 0) => new Date(2026, 5, 15 + d, h, m).toISOString();
const day = (n: number) => { const d = new Date(2026, 5, 15 + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const ev = (calendar: string, summary: string, start: string, end: string, allDay: boolean, extra: Record<string, string> = {}) => ({ calendar, summary, start, end, allDay, ...extra });

export const family = () => [
  ev("calendar.family", "Standup", at(0, 7), at(0, 7, 30), false),
  ev("calendar.family", "Gym", at(0, 7, 30), at(0, 8, 30), false, { location: "Fit Club, Vienna, Austria" }),
  ev("calendar.family", "Breakfast", at(0, 9), at(0, 10), false, { location: "Cafe Central", description: "<p>Table for <b>two</b></p>" }),
  ev("calendar.family", "Anna's birthday", day(1), day(2), true),
  ev("calendar.family", "Dentist", at(1, 14), at(1, 15, 30), false, { location: "Main St 1" }),
  ev("calendar.family", "Holiday trip", day(2), day(5), true, { description: "Pack the bags" }),
  ev("calendar.family", "Night shift", at(2, 22), at(3, 6), false),
];
export const work = () => [
  ev("calendar.work", "Sprint planning", at(0, 11), at(0, 12), false, { location: "https://zoom.us/j/1" }),
  ev("calendar.work", "Private review", at(1, 10), at(1, 11), false),
  ev("calendar.work", "Conference", day(2), day(3), true, { location: "Hall 5" }),
  ev("calendar.family", "Breakfast", at(0, 9), at(0, 10), false, { location: "Cafe Central" }),
];
export const calendars = () => ({ "calendar.family": family(), "calendar.work": work().filter((e) => e.calendar === "calendar.work"), "calendar.shared": [{ ...work()[3], calendar: "calendar.shared" }] });
export const entities = () => ({
  "calendar.family": { state: "on", attributes: { friendly_name: "Family" } },
  "calendar.work": { state: "off", attributes: { friendly_name: "Work" } },
  "calendar.shared": { state: "off", attributes: { friendly_name: "Shared" } },
  "weather.home": { state: "sunny", attributes: { friendly_name: "Home", temperature: 21 } },
  "light.desk": { state: "off", attributes: { friendly_name: "Desk" } },
});
export const card = { type: "custom:week-planner-card", calendars: [{ entity: "calendar.family", color: "#e6c229" }] };
export const both = { type: "custom:week-planner-card", calendars: [{ entity: "calendar.family", color: "#e6c229", name: "Family" }, { entity: "calendar.work", color: "#1a8fe3", name: "Office", icon: "mdi:briefcase" }] };
