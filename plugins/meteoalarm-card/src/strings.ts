// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  noEntities: string;
  badIntegration(i: string): string;
  none: string;
  levels: Record<Level, string>;
  warning: string;
  events: Record<string, string>;
  advance: string;
  current: string;
  page(i: number, n: number): string;
}
export type Level = "yellow" | "orange" | "red";

const en: Strings = {
  noEntities: "Set `entities` to the warning entity (or a list of entities) of your integration.",
  badIntegration: (i) => `Unknown integration "${i}". Use meteoalarm, meteofrance, dwd, env_canada, nina, burze_dzis_net or weatheralerts.`,
  none: "No warnings",
  levels: { yellow: "Yellow", orange: "Orange", red: "Red" },
  warning: "warning",
  events: {
    "Nuclear Event": "Nuclear event", Hurricane: "Hurricane", Tornado: "Tornado", "Coastal Event": "Coastal event", Tsunami: "Tsunami", "Forest Fire": "Forest fire", Avalanches: "Avalanches", Earthquake: "Earthquake",
    "Volcanic Activity": "Volcanic activity", Flooding: "Flooding", "Sea Event": "Sea event", Thunderstorms: "Thunderstorms", Rain: "Rain", "Snow/Ice": "Snow/ice", "High Temperature": "High temperature",
    "Low Temperature": "Low temperature", Dust: "Dust", Wind: "Wind", Fog: "Fog", "Air Quality": "Air quality", "Unknown Event": "Unknown event",
  },
  advance: "Advance warning",
  current: "Current warning",
  page: (i, n) => `${i} of ${n}`,
};

const hu: Strings = {
  noEntities: "Add meg az `entities` értékét: az integráció figyelmeztetés entitása (vagy entitások listája).",
  badIntegration: (i) => `Ismeretlen integráció: "${i}". Használható: meteoalarm, meteofrance, dwd, env_canada, nina, burze_dzis_net, weatheralerts.`,
  none: "Nincs figyelmeztetés",
  levels: { yellow: "Sárga", orange: "Narancs", red: "Piros" },
  warning: "figyelmeztetés",
  events: {
    "Nuclear Event": "Nukleáris esemény", Hurricane: "Hurrikán", Tornado: "Tornádó", "Coastal Event": "Tengerparti esemény", Tsunami: "Cunami", "Forest Fire": "Erdőtűz", Avalanches: "Lavina", Earthquake: "Földrengés",
    "Volcanic Activity": "Vulkáni tevékenység", Flooding: "Árvíz", "Sea Event": "Tengeri esemény", Thunderstorms: "Zivatar", Rain: "Eső", "Snow/Ice": "Hó/jég", "High Temperature": "Hőség",
    "Low Temperature": "Hideg", Dust: "Por", Wind: "Szél", Fog: "Köd", "Air Quality": "Levegőminőség", "Unknown Event": "Ismeretlen esemény",
  },
  advance: "Előzetes figyelmeztetés",
  current: "Aktuális figyelmeztetés",
  page: (i, n) => `${i} / ${n}`,
};

export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
