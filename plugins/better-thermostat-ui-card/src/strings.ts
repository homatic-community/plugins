// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  noEntity: string;
  notClimate: string;
  notFound(id: string): string;
  failed: string;
  unavailable: string;
  more: string;
  plus: string;
  minus: string;
  low: string;
  high: string;
  presets: string;
  eco: string;
  temperature: string;
  hvacModes: string;
  summer: string;
  windowOpen: string;
  doorOpen: string;
  degraded: string;
  connectionLost: string;
  lowBattery: string;
  mode: Record<string, string>;
  action: Record<string, string>;
  preset: Record<string, string>;
}

const en: Strings = {
  noEntity: "Set `entity` to a climate entity.",
  notClimate: "Specify an entity from within the climate domain.",
  notFound: (id) => `Entity ${id} not found.`,
  failed: "The change was not accepted.",
  unavailable: "Unavailable",
  more: "More info",
  plus: "Raise the target temperature",
  minus: "Lower the target temperature",
  low: "Low target",
  high: "High target",
  presets: "Presets",
  eco: "Eco",
  temperature: "Temperature control",
  hvacModes: "HVAC modes",
  summer: "Summer",
  windowOpen: "Window open",
  doorOpen: "Door open",
  degraded: "Degraded mode",
  connectionLost: "Connection lost",
  lowBattery: "Low battery",
  mode: { off: "Off", heat: "Heat", cool: "Cool", heat_cool: "Heat/Cool", auto: "Auto", dry: "Dry", fan_only: "Fan only" },
  action: { heating: "Heating", cooling: "Cooling", idle: "Idle", off: "Off", drying: "Drying", fan: "Fan", preheating: "Preheating", defrosting: "Defrosting" },
  preset: { none: "None", eco: "Eco", away: "Away", boost: "Boost", sleep: "Sleep", comfort: "Comfort", activity: "Activity", home: "Home" },
};

const hu: Strings = {
  noEntity: "Add meg az `entity` mezőt egy climate entitással.",
  notClimate: "Adj meg egy climate entitást.",
  notFound: (id) => `A(z) ${id} entitás nem található.`,
  failed: "A módosítást nem fogadta el a rendszer.",
  unavailable: "Nem elérhető",
  more: "Részletek",
  plus: "Célhőmérséklet növelése",
  minus: "Célhőmérséklet csökkentése",
  low: "Alsó cél",
  high: "Felső cél",
  presets: "Előbeállítások",
  eco: "Takarékos",
  temperature: "Hőmérséklet",
  hvacModes: "Üzemmódok",
  summer: "Nyár",
  windowOpen: "Nyitott ablak",
  doorOpen: "Nyitott ajtó",
  degraded: "Korlátozott mód",
  connectionLost: "Megszakadt kapcsolat",
  lowBattery: "Alacsony akkumulátor",
  mode: { off: "Ki", heat: "Fűtés", cool: "Hűtés", heat_cool: "Fűtés/Hűtés", auto: "Automata", dry: "Szárítás", fan_only: "Csak ventilátor" },
  action: { heating: "Fűt", cooling: "Hűt", idle: "Tétlen", off: "Ki", drying: "Szárít", fan: "Ventilátor", preheating: "Előmelegítés", defrosting: "Leolvasztás" },
  preset: { none: "Nincs", eco: "Takarékos", away: "Távol", boost: "Boost", sleep: "Alvás", comfort: "Komfort", activity: "Aktív", home: "Otthon" },
};

export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
