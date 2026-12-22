// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  empty: string;
  failed(code: string): string;
  noLink: string;
  updated: string;
  feelsLike: string;
  today: string;
  observedMax: string; observedMin: string; forecastMax: string; forecastMin: string;
  obsMax: string; obsMin: string; fore: string; foreTom: string; forecast: string;
  gust: string; uv: string;
  noForecast: string;
}

const en: Strings = {
  empty: "Nothing to show yet: choose entities in the card config (for example `entity: weather.home`).",
  failed: (c) => `The action failed (${c}).`,
  noLink: "Opening web links is not available in the app.",
  updated: "Updated",
  feelsLike: "Feels like",
  today: "Today",
  observedMax: "Observed Max", observedMin: "Observed Min", forecastMax: "Forecast Max", forecastMin: "Forecast Min",
  obsMax: "Obs Max", obsMin: "Obs Min", fore: "Fore", foreTom: "Fore Tom", forecast: "Forecast",
  gust: "Gust", uv: "UV",
  noForecast: "No forecast available.",
};

const hu: Strings = {
  empty: "Még nincs mit mutatni: add meg az entitásokat a kártya beállításában (például `entity: weather.home`).",
  failed: (c) => `A művelet nem sikerült (${c}).`,
  noLink: "Weboldal megnyitása az alkalmazásban nem lehetséges.",
  updated: "Frissítve",
  feelsLike: "Hőérzet",
  today: "Ma",
  observedMax: "Mért max.", observedMin: "Mért min.", forecastMax: "Várható max.", forecastMin: "Várható min.",
  obsMax: "Mért max.", obsMin: "Mért min.", fore: "Várh.", foreTom: "Várh. holnap", forecast: "Várható",
  gust: "Lökés", uv: "UV",
  noForecast: "Nincs elérhető előrejelzés.",
};

export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
