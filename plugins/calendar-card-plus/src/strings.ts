export interface Strings {
  noCalendars: string; loading: string; none: string; empty: string; allDay: string; more: (n: number) => string; failed: string; all: string;
  inTime: (min: number) => string;
}
const en: Strings = {
  noCalendars: "Name the calendars in the card config (entities).", loading: "Loading events", none: "No events", empty: "No events", allDay: "All day", all: "All events",
  more: (n) => `+${n} more`, failed: "The calendars couldn't be read.",
  inTime: (m) => (m >= 1440 ? `in ${Math.floor(m / 1440)} d${m % 1440 >= 60 ? ` ${Math.floor((m % 1440) / 60)} h` : ""}` : m >= 60 ? `in ${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}` : `in ${m} min`),
};
const hu: Strings = {
  noCalendars: "Add meg a naptárakat a kártya beállításában (entities).", loading: "Események betöltése", none: "Nincs esemény", empty: "Nincs esemény", allDay: "Egész nap", all: "Összes esemény",
  more: (n) => `+${n} további`, failed: "A naptárak nem olvashatók.",
  inTime: (m) => (m >= 1440 ? `${Math.floor(m / 1440)} nap${m % 1440 >= 60 ? ` ${Math.floor((m % 1440) / 60)} óra` : ""} múlva` : m >= 60 ? `${Math.floor(m / 60)} óra${m % 60 ? ` ${m % 60} perc` : ""} múlva` : `${m} perc múlva`),
};
export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
