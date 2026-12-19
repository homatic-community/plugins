export const card = { type: "custom:trash-card", entities: ["calendar.waste"] };
const DAY = 86_400_000;
/** Monday 08:00 local time, so the tests don't depend on the machine's time zone. */
export const NOW = new Date(2026, 5, 15, 8, 0).getTime();
const d0 = () => new Date(2026, 5, 15).getTime();
const iso = (ms: number) => new Date(ms).toISOString();
const day = (n: number) => { const d = new Date(d0() + n * DAY); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const allDay = (n: number, summary: string, extra = {}) => ({ calendar: "calendar.waste", summary, start: day(n), end: day(n + 1), allDay: true, ...extra });

/** Waste events: organic tomorrow, paper in 3 days, recycling in 5, an unknown one in 2, a timed one today. */
export const events = () => [
  allDay(1, "Biomüll braun"),
  allDay(2, "Sperrmüll", { location: "Depot" }),
  allDay(3, "Papier blau"),
  allDay(5, "Gelber Sack"),
  { calendar: "calendar.waste", summary: "Elektro pickup", start: iso(d0() + 20 * 3_600_000), end: iso(d0() + 21 * 3_600_000), allDay: false },
  allDay(1, "Biomüll braun (2nd)"),
];
export const calendars = () => ({ "calendar.waste": events() });
export const entities = () => ({ "calendar.waste": { state: "off", attributes: { friendly_name: "Waste" } } });

export const pattern = [
  { type: "organic", label: "Organic", icon: "mdi:flower", color: "light-green", pattern: "braun" },
  { type: "paper", label: "Paper", icon: "mdi:newspaper-variant-multiple-outline", color: "indigo", pattern: "blau" },
  { type: "recycle", label: "Recycling", icon: "mdi:recycle-variant", color: "amber", pattern: "gelb" },
  { type: "waste", label: "Waste", icon: "mdi:trash-can", color: "dark-grey", pattern: "grau" },
  { type: "others", icon: "mdi:dump-truck", color: "purple" },
  { type: "custom", label: "Electric", icon: "mdi:electron-framework", color: "pink", pattern: "elektro" },
];
