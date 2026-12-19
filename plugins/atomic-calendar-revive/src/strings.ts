// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  noEntities: string; noEntitiesHint: string; noEvent: string; noEventsNext: string; loading: string; failed: string; denied: string;
  allDay: string; until: string; today: string; tomorrow: string; hidden: string; week: string; calendar: string; events: string; prev: string; next: string; unavailableCalendar: string;
  rel: { minute(n: number): string; hour(n: number): string; day(n: number): string; month(n: number): string; in(t: string): string };
  modes: Record<string, string>;
}
const en: Strings = {
  noEntities: "No calendars configured", noEntitiesHint: "Add calendar entities under `entities`.", noEvent: "No events", noEventsNext: "No events in the next days", loading: "Loading...",
  failed: "The calendars couldn't be loaded.", denied: "A calendar isn't readable for this card.", allDay: "All day", until: "Until", today: "Today", tomorrow: "Tomorrow", hidden: "more events",
  week: "Week", calendar: "Calendar", events: "Events", prev: "Previous month", next: "Next month", unavailableCalendar: "unavailable",
  rel: { minute: (n) => (n === 1 ? "a minute" : `${n} minutes`), hour: (n) => (n === 1 ? "an hour" : `${n} hours`), day: (n) => (n === 1 ? "a day" : `${n} days`), month: (n) => (n === 1 ? "a month" : `${n} months`), in: (t) => `in ${t}` },
  modes: { Event: "Events", Calendar: "Calendar", Planner: "Planner", Inline: "Inline" },
};
const hu: Strings = {
  noEntities: "Nincs naptár beállítva", noEntitiesHint: "Adj meg naptárakat az `entities` alatt.", noEvent: "Nincs esemény", noEventsNext: "Nincs esemény a következő napokban", loading: "Betöltés...",
  failed: "A naptárakat nem sikerült betölteni.", denied: "Egy naptár nem olvasható ennél a kártyánál.", allDay: "Egész nap", until: "Eddig", today: "Ma", tomorrow: "Holnap", hidden: "további esemény",
  week: "Hét", calendar: "Naptár", events: "Események", prev: "Előző hónap", next: "Következő hónap", unavailableCalendar: "nem elérhető",
  rel: { minute: (n) => `${n} perc`, hour: (n) => `${n} óra`, day: (n) => `${n} nap`, month: (n) => `${n} hónap`, in: (t) => `${t} múlva` },
  modes: { Event: "Események", Calendar: "Naptár", Planner: "Tervező", Inline: "Havi" },
};
export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
