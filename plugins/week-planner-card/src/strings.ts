// UI strings: English (the fallback) and Hungarian; the card's `texts` option overrides them.
export interface Strings {
  fullDay: string; noEvents: string; moreEvents: string; today: string; tomorrow: string; yesterday: string;
  noCalendars: string; noCalendarsHint: string; loading: string; failed: string; denied: string; calendar: string; location: string; prev: string; next: string; close: string;
}
const en: Strings = {
  fullDay: "Entire day", noEvents: "No events", moreEvents: "More events", today: "Today", tomorrow: "Tomorrow", yesterday: "Yesterday",
  noCalendars: "No calendars are configured", noCalendarsHint: "Add calendar entities under `calendars`.", loading: "Loading...", failed: "The calendars couldn't be loaded.", denied: "A calendar isn't readable for this card.",
  calendar: "Calendar", location: "Location", prev: "Previous", next: "Next", close: "Close",
};
const hu: Strings = {
  fullDay: "Egész nap", noEvents: "Nincs esemény", moreEvents: "További események", today: "Ma", tomorrow: "Holnap", yesterday: "Tegnap",
  noCalendars: "Nincs naptár beállítva", noCalendarsHint: "Adj meg naptárakat a `calendars` alatt.", loading: "Betöltés...", failed: "A naptárakat nem sikerült betölteni.", denied: "Egy naptár nem olvasható ennél a kártyánál.",
  calendar: "Naptár", location: "Hely", prev: "Előző", next: "Következő", close: "Bezár",
};
export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
