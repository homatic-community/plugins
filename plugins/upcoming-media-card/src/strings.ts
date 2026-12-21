// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  noEntity: string;
  notFound(id: string): string;
  notSensor(id: string): string;
  noData(id: string): string;
  unavailable: string;
  noItems: string;
  noUncollapsed: string;
  expand: string;
  collapse: string;
  close: string;
  noSummary: string;
  weekdaysLong: string[];
  weekdaysShort: string[];
}

const en: Strings = {
  noEntity: "Set `entity` to the sensor of an Upcoming Media integration.",
  notFound: (id) => `Entity ${id} not found.`,
  notSensor: (id) => `${id} is not a sensor entity.`,
  noData: (id) => `${id} has no valid \`data\` attribute (a list of media items).`,
  unavailable: "Unavailable",
  noItems: "Nothing upcoming.",
  noUncollapsed: "No uncollapsed items",
  expand: "Show more",
  collapse: "Show less",
  close: "Close",
  noSummary: "No summary.",
  weekdaysLong: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
  weekdaysShort: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
};

const hu: Strings = {
  noEntity: "Add meg az `entity` mezőt az Upcoming Media integráció szenzorával.",
  notFound: (id) => `A(z) ${id} entitás nem található.`,
  notSensor: (id) => `${id} nem szenzor entitás.`,
  noData: (id) => `${id} nem tartalmaz érvényes \`data\` attribútumot (médiaelemek listája).`,
  unavailable: "Nem elérhető",
  noItems: "Nincs közelgő elem.",
  noUncollapsed: "Nincs kiemelt elem",
  expand: "Több megjelenítése",
  collapse: "Kevesebb megjelenítése",
  close: "Bezárás",
  noSummary: "Nincs leírás.",
  weekdaysLong: ["vasárnap", "hétfő", "kedd", "szerda", "csütörtök", "péntek", "szombat"],
  weekdaysShort: ["vas", "hét", "kedd", "szer", "csüt", "pén", "szo"],
};

export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
