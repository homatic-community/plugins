// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  metric: Record<string, string>;
  now: string; today: string; high: string; low: string; feels: string;
  noEntity: string; notWeather(id: string): string; unavailable(id: string): string; noForecast: string; loading: string;
}
const en: Strings = {
  metric: {
    feels_like: "Feels like", wind: "Wind", wind_gust: "Gusts", humidity: "Humidity", precipitation: "Precipitation", uv_index: "UV index",
    pressure: "Pressure", visibility: "Visibility", dew_point: "Dew point", cloud_coverage: "Clouds", sunrise: "Sunrise", sunset: "Sunset",
  },
  now: "Now", today: "Today", high: "H", low: "L", feels: "Feels like",
  noEntity: "Set `entity` to a weather entity (for example weather.home).",
  notWeather: (id) => `${id} is not a weather entity. Cielo Weather Card needs an entity in the weather domain.`,
  unavailable: (id) => `${id} is unavailable.`,
  noForecast: "No forecast available.", loading: "Loading forecast…",
};
const hu: Strings = {
  metric: {
    feels_like: "Hőérzet", wind: "Szél", wind_gust: "Széllökés", humidity: "Páratartalom", precipitation: "Csapadék", uv_index: "UV-index",
    pressure: "Légnyomás", visibility: "Látótávolság", dew_point: "Harmatpont", cloud_coverage: "Felhőzet", sunrise: "Napkelte", sunset: "Napnyugta",
  },
  now: "Most", today: "Ma", high: "Max", low: "Min", feels: "Hőérzet",
  noEntity: "Állítsd be az `entity` kulcsot egy időjárás entitásra (pl. weather.home).",
  notWeather: (id) => `A(z) ${id} nem időjárás entitás. A kártyához weather doménű entitás kell.`,
  unavailable: (id) => `A(z) ${id} nem elérhető.`,
  noForecast: "Nincs elérhető előrejelzés.", loading: "Előrejelzés betöltése…",
};
export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
