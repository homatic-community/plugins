// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  noEntity: string;
  notAvailable(id: string): string;
  noForecast: string;
  loading: string;
  failed: string;
  humidity: string; pressure: string; wind: string; windSpeed: string; feelsLike: string; dewPoint: string; gust: string; visibility: string; uv: string;
  sunrise: string; sunset: string; updated: string; justNow: string; minAgo(n: number): string; hourAgo(n: number): string; dayAgo(n: number): string;
}

const en: Strings = {
  noEntity: "Set `entity` to a weather entity (for example weather.home).",
  notAvailable: (id) => `${id} is not available. Check \`entity\`.`,
  noForecast: "No forecast available.",
  loading: "…",
  failed: "The action failed.",
  humidity: "Humidity", pressure: "Pressure", wind: "Wind direction", windSpeed: "Wind speed", feelsLike: "Feels like", dewPoint: "Dew point", gust: "Wind gust", visibility: "Visibility", uv: "UV index",
  sunrise: "Sunrise", sunset: "Sunset", updated: "Updated", justNow: "just now", minAgo: (n) => `${n} min ago`, hourAgo: (n) => `${n} h ago`, dayAgo: (n) => `${n} d ago`,
};

const hu: Strings = {
  noEntity: "Add meg az `entity` értékét egy időjárás entitással (például weather.home).",
  notAvailable: (id) => `A(z) ${id} nem érhető el. Ellenőrizd az \`entity\` értékét.`,
  noForecast: "Nincs elérhető előrejelzés.",
  loading: "…",
  failed: "A művelet nem sikerült.",
  humidity: "Páratartalom", pressure: "Légnyomás", wind: "Szélirány", windSpeed: "Szélsebesség", feelsLike: "Hőérzet", dewPoint: "Harmatpont", gust: "Széllökés", visibility: "Látótávolság", uv: "UV-index",
  sunrise: "Napkelte", sunset: "Napnyugta", updated: "Frissítve", justNow: "épp most", minAgo: (n) => `${n} perce`, hourAgo: (n) => `${n} órája`, dayAgo: (n) => `${n} napja`,
};

export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
