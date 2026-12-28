// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  title: string; noSource: string; gone(id: string): string; failed: string; noStation: string; noHistory: string; switchView: string; daily: string; today: string; hourly: string;
  stationHigh: string; stationLow: string; forecastHigh: string; forecastLow: string; forecast: string; station: string; temperature: string; precipitation: string; feelsLike: string;
}
const en: Strings = {
  title: "Weather station", noSource: "Set `sensors.temperature` (your station) or `weather_entity` (a forecast).", gone: (id) => `Entity not available: ${id}`, failed: "The tap action failed.",
  noStation: "No station sensors configured.", noHistory: "No history", switchView: "Switch view", daily: "Daily", today: "Today", hourly: "Hourly", stationHigh: "Station high", stationLow: "Station low",
  forecastHigh: "Forecast high", forecastLow: "Forecast low", forecast: "Forecast", station: "Station", temperature: "Temperature", precipitation: "Precipitation", feelsLike: "Feels like",
};
const hu: Strings = {
  title: "Időjárás-állomás", noSource: "Add meg a `sensors.temperature` (az állomásod) vagy a `weather_entity` (előrejelzés) értékét.", gone: (id) => `Az entitás nem elérhető: ${id}`, failed: "A koppintási művelet nem sikerült.",
  noStation: "Nincs beállított állomás-érzékelő.", noHistory: "Nincs előzmény", switchView: "Nézet váltása", daily: "Napi", today: "Ma", hourly: "Óránkénti", stationHigh: "Állomás max", stationLow: "Állomás min",
  forecastHigh: "Előrejelzés max", forecastLow: "Előrejelzés min", forecast: "Előrejelzés", station: "Állomás", temperature: "Hőmérséklet", precipitation: "Csapadék", feelsLike: "Hőérzet",
};
export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
