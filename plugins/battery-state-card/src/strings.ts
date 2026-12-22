// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  noEntities: string;
  expand: string;
  collapse: string;
  more(n: number): string;
  unavailable: string;
  failed: string;
  rel: { now: string; s(n: number): string; m(n: number): string; h(n: number): string; d(n: number): string };
  batteries(n: number): string;
}

const en: Strings = {
  noEntities: "No batteries to show.",
  expand: "Show all",
  collapse: "Show fewer",
  more: (n) => `${n} more`,
  unavailable: "Unavailable",
  failed: "The action failed.",
  rel: { now: "just now", s: (n) => `${n} seconds ago`, m: (n) => `${n} minute${n === 1 ? "" : "s"} ago`, h: (n) => `${n} hour${n === 1 ? "" : "s"} ago`, d: (n) => `${n} day${n === 1 ? "" : "s"} ago` },
  batteries: (n) => `${n} batteries`,
};

const hu: Strings = {
  noEntities: "Nincs megjeleníthető elem.",
  expand: "Mind",
  collapse: "Kevesebb",
  more: (n) => `még ${n}`,
  unavailable: "Nem elérhető",
  failed: "A művelet nem sikerült.",
  rel: { now: "most", s: (n) => `${n} másodperce`, m: (n) => `${n} perce`, h: (n) => `${n} órája`, d: (n) => `${n} napja` },
  batteries: (n) => `${n} elem`,
};

export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
