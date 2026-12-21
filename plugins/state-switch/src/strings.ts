// UI strings: Hungarian and English (the fallback).
export interface Strings {
  noEntity: string;
  noStates: string;
  unsupported(entity: string): string;
  unreachable(state: string): string;
  templateFailed: string;
}

const en: Strings = {
  noEntity: "This card needs an `entity`.",
  noStates: "This card needs a `states` map with a card for each state.",
  unsupported: (e) => `\`entity: ${e}\` isn't available in the app; use an entity id.`,
  unreachable: (k) => `The card for "${k}" can't be shown: state names can't contain quotes or backslashes and are at most 64 characters.`,
  templateFailed: "The template couldn't be rendered.",
};

const hu: Strings = {
  noEntity: "Ehhez a kártyához kell egy `entity`.",
  noStates: "Ehhez a kártyához kell egy `states` térkép, minden állapothoz egy kártyával.",
  unsupported: (e) => `Az \`entity: ${e}\` nem érhető el az appban; adj meg egy entitás azonosítót.`,
  unreachable: (k) => `A(z) "${k}" kártyája nem jeleníthető meg: az állapotnevekben nem lehet idézőjel vagy visszaperjel, és legfeljebb 64 karakteresek.`,
  templateFailed: "A sablont nem sikerült kiértékelni.",
};

export const strings = (language: string): Strings => (language === "hu" ? hu : en);
