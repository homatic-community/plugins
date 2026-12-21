// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  noEntities: string;
  noEntitiesHint: string;
  empty: string;
  denied: string;
  failed: string;
  loading: string;
  today: string;
  tomorrow: string;
  fromTill(day: string, a: string, b: string): string;
  inDays(n: number): string;
  endsInDays(n: number): string;
  endsAt(days: string, end: string): string;
  between(day: string, a: string, b: string): string;
  debug: string;
}

const en: Strings = {
  noEntities: "No calendar entities defined",
  noEntitiesHint: "Add at least one calendar to `entities`.",
  empty: "No upcoming collections.",
  denied: "The calendar isn't readable for this card.",
  failed: "The calendar couldn't be loaded.",
  loading: "Loading...",
  today: "Today",
  tomorrow: "Tomorrow",
  fromTill: (day, a, b) => `${day}\nfrom ${a} to ${b}`,
  inDays: (n) => `in ${n} day${n === 1 ? "" : "s"}`,
  endsInDays: (n) => `ends in ${n} day${n === 1 ? "" : "s"}`,
  endsAt: (days, end) => `${days}\nat ${end}`,
  between: (day, a, b) => `${day}\nbetween ${a} and ${b}`,
  debug: "Debug",
};

const hu: Strings = {
  noEntities: "Nincs naptár megadva",
  noEntitiesHint: "Adj meg legalább egy naptárat az `entities` alatt.",
  empty: "Nincs közelgő elszállítás.",
  denied: "A naptár nem olvasható ennél a kártyánál.",
  failed: "A naptárat nem sikerült betölteni.",
  loading: "Betöltés...",
  today: "Ma",
  tomorrow: "Holnap",
  fromTill: (day, a, b) => `${day}\n${a} - ${b}`,
  inDays: (n) => `${n} nap múlva`,
  endsInDays: (n) => `${n} nap múlva ér véget`,
  endsAt: (days, end) => `${days}\n${end}-kor`,
  between: (day, a, b) => `${day}\n${a} - ${b}`,
  debug: "Hibakeresés",
};

export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
