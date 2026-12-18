// UI strings: Hungarian and English (the fallback).
export interface Strings {
  noHead: string;
  noEntities: string;
  groupMembers: string;
  fold: string;
  unfold: string;
  unavailable: string;
  tooDeep: string;
  more(n: number): string;
  unknownRow(n: number): string;
}

const en: Strings = {
  noHead: "No fold head specified: set `head` (an entity id or a row).",
  noEntities: "No entities specified: `entities` must be a list.",
  groupMembers: "A group head can't fill the fold here: the group's members aren't in the config, so the card can't read them. List them under `entities`.",
  fold: "Fold",
  unfold: "Unfold",
  unavailable: "unavailable",
  tooDeep: "Folds can be nested three levels deep.",
  more: (n) => `+${n} more rows not shown`,
  unknownRow: (n) => `Row ${n} isn't an entity id or a row.`,
};

const hu: Strings = {
  noHead: "Nincs megadva a fej: állítsd be a `head` mezőt (entitás azonosító vagy sor).",
  noEntities: "Nincsenek entitások: az `entities` legyen lista.",
  groupMembers: "A csoportfej itt nem tölti ki a lenyitott részt: a csoport tagjai nincsenek a konfigban, így a kártya nem látja őket. Sorold fel őket az `entities` alatt.",
  fold: "Összecsukás",
  unfold: "Kinyitás",
  unavailable: "nem elérhető",
  tooDeep: "A lenyitók három szintig ágyazhatók egymásba.",
  more: (n) => `+${n} további sor nem látszik`,
  unknownRow: (n) => `A(z) ${n}. sor nem entitás azonosító és nem sor.`,
};

export const strings = (language: string): Strings => (language === "hu" ? hu : en);
