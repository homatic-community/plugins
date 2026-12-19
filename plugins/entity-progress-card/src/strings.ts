// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  noEntity: string;
  noEntities: string;
  failed(code: string): string;
  unavailable: string;
  unknown: string;
  notFound: string;
  bar: string;
}

const en: Strings = {
  noEntity: "Set `entity` to the entity the bar shows (or `percent` with a template).",
  noEntities: "Add at least one entry to `entities`.",
  failed: (c) => `The action failed (${c}).`,
  unavailable: "Unavailable",
  unknown: "Unknown",
  notFound: "not found",
  bar: "Progress",
};

const hu: Strings = {
  noEntity: "Add meg az `entity` mezőt (vagy a `percent` mezőt sablonnal).",
  noEntities: "Adj meg legalább egy elemet az `entities` listában.",
  failed: (c) => `A művelet nem sikerült (${c}).`,
  unavailable: "Nem elérhető",
  unknown: "Ismeretlen",
  notFound: "nem található",
  bar: "Folyamat",
};

export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
