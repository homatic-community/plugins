// UI strings: Hungarian and English (the fallback).
export interface Strings {
  noCards: string;
  badCard(n: number): string;
  more(n: number): string;
}

const en: Strings = {
  noCards: "This card needs a list of cards under `cards`.",
  badCard: (n) => `Card ${n} has no \`type\`.`,
  more: (n) => `+${n} more cards not shown`,
};

const hu: Strings = {
  noCards: "Ehhez a kártyához a `cards` alatt kártyalista kell.",
  badCard: (n) => `A(z) ${n}. kártyának nincs \`type\` mezője.`,
  more: (n) => `+${n} további kártya nem látszik`,
};

export const strings = (language: string): Strings => (language === "hu" ? hu : en);
