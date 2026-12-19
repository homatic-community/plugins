// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  noEntities: string; noEntitiesHint: string; empty: string; loading: string; failed: string; denied: string;
  allDay: string; now: string; private: string; today: string; tomorrow: string; yesterday: string; until(d: string): string;
  inT(t: string): string; ago(t: string): string; left(t: string): string; dayOf(n: number, m: number): string; more(n: number): string;
  showMore: string; showLess: string; week: string; refresh: string; close: string; location: string; calendar: string; all: string; none: string;
  unit: { d(n: number): string; h(n: number): string; min(n: number): string; mo(n: number): string; y(n: number): string };
  views: Record<string, string>; unsupportedGrid: string;
}
const en: Strings = {
  noEntities: "No calendars configured", noEntitiesHint: "Add calendar entities under `entities`.", empty: "No events", loading: "Loading...",
  failed: "Couldn't load", denied: "isn't readable for this card", allDay: "All day", now: "Now", private: "Private", today: "Today", tomorrow: "Tomorrow", yesterday: "Yesterday",
  until: (d) => `until ${d}`, inT: (t) => `in ${t}`, ago: (t) => `${t} ago`, left: (t) => `${t} left`, dayOf: (n, m) => `Day ${n} of ${m}`, more: (n) => `+${n} more`,
  showMore: "Show more", showLess: "Show less", week: "W", refresh: "Refresh", close: "Close", location: "Location", calendar: "Calendar", all: "All", none: "None",
  unit: { d: (n) => `${n} day${n === 1 ? "" : "s"}`, h: (n) => `${n} hr`, min: (n) => `${n} min`, mo: (n) => `${n} month${n === 1 ? "" : "s"}`, y: (n) => `${n} year${n === 1 ? "" : "s"}` },
  views: { list: "List", column: "Columns", grid: "Grid", month: "Month" }, unsupportedGrid: "Grid view isn't available yet; showing columns.",
};
const hu: Strings = {
  noEntities: "Nincs naptár beállítva", noEntitiesHint: "Adj meg naptárakat az `entities` alatt.", empty: "Nincs esemény", loading: "Betöltés...",
  failed: "Nem tölthető be", denied: "nem olvasható ennél a kártyánál", allDay: "Egész nap", now: "Most", private: "Privát", today: "Ma", tomorrow: "Holnap", yesterday: "Tegnap",
  until: (d) => `${d}-ig`, inT: (t) => `${t} múlva`, ago: (t) => `${t} ezelőtt`, left: (t) => `${t} van hátra`, dayOf: (n, m) => `${n}. nap / ${m}`, more: (n) => `+${n} további`,
  showMore: "Több", showLess: "Kevesebb", week: "H", refresh: "Frissítés", close: "Bezár", location: "Hely", calendar: "Naptár", all: "Mind", none: "Egyik sem",
  unit: { d: (n) => `${n} nap`, h: (n) => `${n} óra`, min: (n) => `${n} perc`, mo: (n) => `${n} hónap`, y: (n) => `${n} év` },
  views: { list: "Lista", column: "Oszlopok", grid: "Rács", month: "Hónap" }, unsupportedGrid: "A rács nézet még nem érhető el; oszlopok jelennek meg.",
};
export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
