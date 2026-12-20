// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  noEntities: string;
  denied: string;
  loading: string;
  noData: string;
  tooManyEntities: string;
  failed(code: string): string;
  capped: string;
  total: string;
  min: string; avg: string; max: string; last: string; sum: string; live: string;
  today: string;
  day: string; week: string; month: string; year: string;
  rolling(label: string): string;
  mode(m: string): string;
  unsupportedMode(m: string): string;
  others: string;
  open: string; close: string; high: string; low: string;
  q1: string; median: string; q3: string;
  attribute: string;
  state: string;
}
const en: Strings = {
  noEntities: "Add at least one entry to `entities` (an entity id or `{ entity: ... }`).",
  denied: "The history isn't available.",
  loading: "Loading...",
  noData: "No data in this period",
  tooManyEntities: "Only the first 16 entities are loaded.",
  failed: (c) => `The action failed (${c}).`,
  capped: "Only the last 31 days can be loaded.",
  total: "Total", min: "Min", avg: "Avg", max: "Max", last: "Last", sum: "Sum", live: "Live",
  today: "Today", day: "Day", week: "Week", month: "Month", year: "Year",
  rolling: (l) => `Last ${l}`,
  mode: (m) => m,
  unsupportedMode: (m) => `Chart mode "${m}" isn't supported; showing the timeline.`,
  others: "Other",
  open: "O", close: "C", high: "H", low: "L",
  q1: "Q1", median: "Median", q3: "Q3",
  attribute: "Attribute",
  state: "State",
};
const hu: Strings = {
  noEntities: "Adj meg legalább egy elemet az `entities` listában (entitás azonosító vagy `{ entity: ... }`).",
  denied: "Az előzmények nem érhetők el.",
  loading: "Betöltés...",
  noData: "Nincs adat ebben az időszakban",
  tooManyEntities: "Csak az első 16 entitás töltődik be.",
  failed: (c) => `A művelet nem sikerült (${c}).`,
  capped: "Csak az utolsó 31 nap tölthető be.",
  total: "Összesen", min: "Min", avg: "Átl", max: "Max", last: "Utolsó", sum: "Összeg", live: "Élő",
  today: "Ma", day: "Nap", week: "Hét", month: "Hónap", year: "Év",
  rolling: (l) => `Utolsó ${l}`,
  mode: (m) => m,
  unsupportedMode: (m) => `A(z) "${m}" diagramtípus nem támogatott; az idővonal látszik.`,
  others: "Egyéb",
  open: "Nyit", close: "Zár", high: "Max", low: "Min",
  q1: "Q1", median: "Medián", q3: "Q3",
  attribute: "Attribútum",
  state: "Állapot",
};
export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
