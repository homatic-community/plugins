export interface Strings { noEntity: string; notFound: (id: string) => string; inMins: (m: string) => string; at: (t: string) => string; est: string; to: string; refresh: string; failed: string; none: string }
const hu: Strings = {
  noEntity: "Add meg a bkk_stop érzékelőt (entity).", notFound: (id) => `Nem található: ${id}`, inMins: (m) => `${m} perc múlva`, at: (t) => `${t}-kor`, est: "(becsült)",
  to: "→", refresh: "Frissítés", failed: "A frissítés nem sikerült.", none: "Nincs közelgő járat",
};
const en: Strings = {
  noEntity: "Set the bkk_stop sensor (entity).", notFound: (id) => `Not found: ${id}`, inMins: (m) => `in ${m} mins`, at: (t) => `at ${t}`, est: "(est.)",
  to: "to", refresh: "Refresh", failed: "Refresh failed.", none: "No upcoming departures",
};
export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
