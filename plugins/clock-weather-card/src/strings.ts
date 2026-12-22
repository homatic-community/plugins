// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  noEntity: string;
  notWeather(id: string): string;
  today: string;
  now: string;
  noForecast: string;
  noAttribute(a: string): string;
  failed(code: string): string;
  noLink: string;
  loading: string;
}

const en: Strings = {
  noEntity: "Set `entity` to a weather entity (for example weather.home).",
  notWeather: (id) => `${id} is not available. Check \`entity\`.`,
  today: "Today",
  now: "Now",
  noForecast: "No forecast available.",
  noAttribute: (a) => `The forecast has no \`${a}\` values.`,
  failed: (c) => `The tap action failed (${c}).`,
  noLink: "Opening web links is not available in the app.",
  loading: "…",
};

const hu: Strings = {
  noEntity: "Add meg az `entity` értékét egy időjárás entitással (például weather.home).",
  notWeather: (id) => `A(z) ${id} nem érhető el. Ellenőrizd az \`entity\` értékét.`,
  today: "Ma",
  now: "Most",
  noForecast: "Nincs elérhető előrejelzés.",
  noAttribute: (a) => `Az előrejelzésben nincs \`${a}\` érték.`,
  failed: (c) => `A koppintási művelet nem sikerült (${c}).`,
  noLink: "Weboldal megnyitása az alkalmazásban nem lehetséges.",
  loading: "…",
};

export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
