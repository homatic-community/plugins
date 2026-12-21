// UI strings: Hungarian and English (the fallback).
export interface Strings {
  noEntries: string;
  noFeatures: string;
  noOptions: string;
  invalidValue: string;
}

const en: Strings = {
  noEntries: "This feature has no entries.",
  noFeatures: "This card has no features.",
  noOptions: "No options",
  invalidValue: "Value out of range",
};

const hu: Strings = {
  noEntries: "Ennek a funkciónak nincs eleme.",
  noFeatures: "Ennek a kártyának nincs funkciója.",
  noOptions: "Nincs lehetőség",
  invalidValue: "Az érték a tartományon kívül van",
};

export const strings = (language: string): Strings => (language === "hu" ? hu : en);
