// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  noEntities: string;
  badLayout: string;
  failed(code: string): string;
  unavailable: string;
  card: string;
}

const en: Strings = {
  noEntities: "Add at least one entry to `entities` (an entity id or `{ entity: ... }`).",
  badLayout: "`layout` must be a map with sections such as horseshoes, states, icons.",
  failed: (c) => `The action failed (${c}).`,
  unavailable: "unavailable",
  card: "Card",
};

const hu: Strings = {
  noEntities: "Adj meg legalább egy elemet az `entities` listában (entitás azonosító vagy `{ entity: ... }`).",
  badLayout: "A `layout` térkép legyen, olyan szakaszokkal mint horseshoes, states, icons.",
  failed: (c) => `A művelet nem sikerült (${c}).`,
  unavailable: "nem elérhető",
  card: "Kártya",
};

export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
