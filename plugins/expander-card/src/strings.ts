// UI strings: Hungarian and English (the fallback).
export interface Strings {
  expand: string;
  collapse: string;
  badCards: string;
  badCard(n: number): string;
  template(key: string): string;
}

const en: Strings = {
  expand: "Expand",
  collapse: "Collapse",
  badCards: "`cards` must be a list of cards.",
  badCard: (n) => `Card ${n} has no \`type\`.`,
  template: (k) => `\`${k}\` is a JavaScript template; these don't run in the app, so it is ignored.`,
};

const hu: Strings = {
  expand: "Kinyitás",
  collapse: "Összecsukás",
  badCards: "A `cards` kártyák listája legyen.",
  badCard: (n) => `A(z) ${n}. kártyának nincs \`type\` mezője.`,
  template: (k) => `A(z) \`${k}\` JavaScript-sablon, ez az appban nem fut, ezért figyelmen kívül marad.`,
};

export const strings = (language: string): Strings => (language === "hu" ? hu : en);
