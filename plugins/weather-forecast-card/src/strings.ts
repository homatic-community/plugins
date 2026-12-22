// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  noEntity: string;
  notAvailable(id: string): string;
  noForecast: string;
  loading: string;
  failed(code: string): string;
  noLink: string;
  now: string;
  attr: Record<string, string>;
  chartAttr: Record<string, string>;
  selector: string;
}

const en: Strings = {
  noEntity: "Set `entity` to a weather entity (for example weather.home).",
  notAvailable: (id) => `${id} is not available. Check \`entity\`.`,
  noForecast: "No forecast available.",
  loading: "…",
  failed: (c) => `The action failed (${c}).`,
  noLink: "Opening web links is not available in the app.",
  now: "Now",
  attr: { humidity: "Humidity", pressure: "Pressure", wind_speed: "Wind", wind_gust_speed: "Wind gust", visibility: "Visibility", ozone: "Ozone", uv_index: "UV index", dew_point: "Dew point", apparent_temperature: "Feels like", cloud_coverage: "Cloud coverage" },
  chartAttr: { temperature_and_precipitation: "Temperature and precipitation", apparent_temperature: "Apparent temperature", humidity: "Humidity", pressure: "Pressure", uv_index: "UV index" },
  selector: "Chart data",
};

const hu: Strings = {
  noEntity: "Add meg az `entity` értékét egy időjárás entitással (például weather.home).",
  notAvailable: (id) => `A(z) ${id} nem érhető el. Ellenőrizd az \`entity\` értékét.`,
  noForecast: "Nincs elérhető előrejelzés.",
  loading: "…",
  failed: (c) => `A művelet nem sikerült (${c}).`,
  noLink: "Weboldal megnyitása az alkalmazásban nem lehetséges.",
  now: "Most",
  attr: { humidity: "Páratartalom", pressure: "Légnyomás", wind_speed: "Szél", wind_gust_speed: "Széllökés", visibility: "Látótávolság", ozone: "Ózon", uv_index: "UV-index", dew_point: "Harmatpont", apparent_temperature: "Hőérzet", cloud_coverage: "Felhőzet" },
  chartAttr: { temperature_and_precipitation: "Hőmérséklet és csapadék", apparent_temperature: "Hőérzet", humidity: "Páratartalom", pressure: "Légnyomás", uv_index: "UV-index" },
  selector: "Diagram adatai",
};

export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
