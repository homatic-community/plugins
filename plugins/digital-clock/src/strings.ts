// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  badZone(zone: string): string;
  badLocale(locale: string): string;
  badFormat: string;
  clock: string;
}

const en: Strings = {
  badZone: (z) => `Unknown time zone "${z}". Use a name like Europe/Berlin.`,
  badLocale: (l) => `Unknown locale "${l}". Use a code like en or de-AT.`,
  badFormat: "The time or date format is not valid.",
  clock: "Clock",
};

const hu: Strings = {
  badZone: (z) => `Ismeretlen időzóna: "${z}". Használj ilyen nevet: Europe/Berlin.`,
  badLocale: (l) => `Ismeretlen nyelvi kód: "${l}". Használj ilyet: en vagy de-AT.`,
  badFormat: "Az idő vagy a dátum formátuma érvénytelen.",
  clock: "Óra",
};

export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
