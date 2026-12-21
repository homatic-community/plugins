// UI strings: Hungarian and English (the fallback).
export interface Strings {
  noEntity: string;
  notFound(id: string): string;
  unsupported(domain: string): string;
  lock: string;
  attribute(domain: string, attr: string): string;
  mode(mode: string, id: string): string;
  unavailable: string;
  on: string;
  off: string;
  open: string;
  closed: string;
}
const en: Strings = {
  noEntity: "Invalid configuration: entity is required.",
  notFound: (id) => `Entity not found: ${id}.`,
  unsupported: (d) => `Unsupported entity type: ${d}.`,
  lock: "Locks are a sensitive domain this plugin does not ask for.",
  attribute: (d, a) => `Setting the ${a} attribute of a ${d} is not supported.`,
  mode: (m, id) => `Mode ${m} is not available for ${id}.`,
  unavailable: "Unavailable", on: "On", off: "Off", open: "Open", closed: "Closed",
};
const hu: Strings = {
  noEntity: "Érvénytelen beállítás: az entity kötelező.",
  notFound: (id) => `Az entitás nem található: ${id}.`,
  unsupported: (d) => `Nem támogatott entitástípus: ${d}.`,
  lock: "A zárak érzékeny entitások, ezt a bővítmény nem kéri.",
  attribute: (d, a) => `A(z) ${d} ${a} attribútumának beállítása nem támogatott.`,
  mode: (m, id) => `A(z) ${m} mód nem érhető el ehhez: ${id}.`,
  unavailable: "Nem elérhető", on: "Be", off: "Ki", open: "Nyitva", closed: "Zárva",
};
export const strings = (language: string): Strings => (language === "hu" ? hu : en);
