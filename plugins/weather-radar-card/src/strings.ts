// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  radar: string;
  defaultView: string;
  light: string;
  heavy: string;
  snow: string;
  sourceFallback(source: string): string;
  overlays(names: string): string;
}

const en: Strings = {
  radar: "Weather radar",
  defaultView: "Default",
  light: "Light",
  heavy: "Heavy",
  snow: "Snow",
  sourceFallback: (src) => `${src} radar isn't available in the app; showing RainViewer.`,
  overlays: (names) => `Not shown in the app: ${names}.`,
};

const hu: Strings = {
  radar: "Időjárási radar",
  defaultView: "Alap",
  light: "Gyenge",
  heavy: "Erős",
  snow: "Hó",
  sourceFallback: (src) => `A(z) ${src} radar nem érhető el az appban; RainViewer látszik helyette.`,
  overlays: (names) => `Az appban nem látszik: ${names}.`,
};

export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
