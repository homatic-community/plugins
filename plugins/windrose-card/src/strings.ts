// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  noDirection: string;
  noSpeed: string;
  noData: string;
  loading: string;
  tooLong(days: number): string;
  failed(code: string): string;
  noLink: string;
  calm: string;
  badEntity(id: string): string;
  speedLabel: string;
  windDescriptions: string[];
}

const en: Strings = {
  noDirection: "Set `wind_direction_entity.entity` to a wind direction sensor.",
  noSpeed: "Set `windspeed_entities` to a list with at least one wind speed sensor.",
  noData: "No matching wind direction and speed data in this period.",
  loading: "Loading wind data…",
  tooLong: (d) => `Showing the last ${d} days: apps can read at most 31 days of history.`,
  failed: (c) => `The action failed (${c}).`,
  noLink: "Opening web links is not available in the app.",
  calm: "Calm",
  badEntity: (id) => `${id} is not available.`,
  speedLabel: "Wind speed",
  windDescriptions: ["Calm", "Light", "Gentle", "Moderate", "Fresh", "Strong", "Gale", "Storm"],
};

const hu: Strings = {
  noDirection: "Add meg a `wind_direction_entity.entity` értékét egy szélirány szenzorral.",
  noSpeed: "Add meg a `windspeed_entities` listát legalább egy szélsebesség szenzorral.",
  noData: "Ebben az időszakban nincs egyező szélirány- és sebességadat.",
  loading: "Széladatok betöltése…",
  tooLong: (d) => `Az utolsó ${d} nap látszik: az alkalmazás legfeljebb 31 napnyi előzményt olvashat.`,
  failed: (c) => `A művelet nem sikerült (${c}).`,
  noLink: "Weboldal megnyitása az alkalmazásban nem lehetséges.",
  calm: "Szélcsend",
  badEntity: (id) => `A(z) ${id} nem érhető el.`,
  speedLabel: "Szélsebesség",
  windDescriptions: ["Szélcsend", "Enyhe", "Gyenge", "Mérsékelt", "Élénk", "Erős", "Viharos", "Vihar"],
};

export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
