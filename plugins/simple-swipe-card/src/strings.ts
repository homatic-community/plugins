// UI strings: Hungarian and English (the fallback).
export interface Strings {
  noCards: string;
  nothingVisible: string;
  badCard(n: number): string;
  page(n: number, total: number): string;
  template(key: string): string;
  templateFailed(key: string): string;
}

const en: Strings = {
  noCards: "This card needs a list of cards under `cards`.",
  nothingVisible: "No card is visible right now.",
  badCard: (n) => `Card ${n} has no \`type\`.`,
  page: (n, t) => `Card ${n} of ${t}`,
  template: (k) => `\`${k}\` is a JavaScript template; these don't run in the app, so the default is used.`,
  templateFailed: (k) => `The \`${k}\` template couldn't be rendered, so the default is used.`,
};

const hu: Strings = {
  noCards: "Ehhez a kártyához a `cards` alatt kártyalista kell.",
  nothingVisible: "Jelenleg egy kártya sem látható.",
  badCard: (n) => `A(z) ${n}. kártyának nincs \`type\` mezője.`,
  page: (n, t) => `${n}. kártya, összesen ${t}`,
  template: (k) => `A(z) \`${k}\` JavaScript-sablon, ez az appban nem fut, ezért az alapérték él.`,
  templateFailed: (k) => `A(z) \`${k}\` sablont nem sikerült kiértékelni, ezért az alapérték él.`,
};

export const strings = (language: string): Strings => (language === "hu" ? hu : en);
