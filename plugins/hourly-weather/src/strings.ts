// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  noEntity: string;
  notAvailable(id: string): string;
  noForecast: string;
  loading: string;
  now: string;
  name: string;
  failed(code: string): string;
  noLink: string;
  badTemplate: string;
}

const en: Strings = {
  noEntity: "Set `entity` to a weather entity (for example weather.home).",
  notAvailable: (id) => `${id} is not available. Check \`entity\`.`,
  noForecast: "No forecast available.",
  loading: "…",
  now: "Now",
  name: "Hourly Weather",
  failed: (c) => `The action failed (${c}).`,
  noLink: "Opening web links is not available in the app.",
  badTemplate: "A template could not be rendered.",
};

const hu: Strings = {
  noEntity: "Add meg az `entity` értékét egy időjárás entitással (például weather.home).",
  notAvailable: (id) => `A(z) ${id} nem érhető el. Ellenőrizd az \`entity\` értékét.`,
  noForecast: "Nincs elérhető előrejelzés.",
  loading: "…",
  now: "Most",
  name: "Óránkénti időjárás",
  failed: (c) => `A művelet nem sikerült (${c}).`,
  noLink: "Weboldal megnyitása az alkalmazásban nem lehetséges.",
  badTemplate: "A sablon nem jeleníthető meg.",
};

export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
