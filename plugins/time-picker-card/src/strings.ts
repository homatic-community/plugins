// UI strings: Hungarian and English (the fallback).
export interface Strings { noEntity: string; unsupported(id: string): string; noTime(id: string): string; notFound(id: string): string; am: string; pm: string; unavailable: string; hours: string; minutes: string; seconds: string }
const en: Strings = {
  noEntity: "Invalid configuration: entity is required.",
  unsupported: (id) => `${id} must be a time or input_datetime entity.`,
  noTime: (id) => `${id} has no time (has_time must be true).`,
  notFound: (id) => `Entity not found: ${id}.`,
  am: "AM", pm: "PM", unavailable: "Unavailable", hours: "Hours", minutes: "Minutes", seconds: "Seconds",
};
const hu: Strings = {
  noEntity: "Érvénytelen beállítás: az entity kötelező.",
  unsupported: (id) => `A(z) ${id} nem time vagy input_datetime entitás.`,
  noTime: (id) => `A(z) ${id} nem tartalmaz időt (has_time legyen true).`,
  notFound: (id) => `Az entitás nem található: ${id}.`,
  am: "de.", pm: "du.", unavailable: "Nem elérhető", hours: "Óra", minutes: "Perc", seconds: "Másodperc",
};
export const strings = (language: string): Strings => (language === "hu" ? hu : en);
