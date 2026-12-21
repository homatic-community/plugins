// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  noEntity: string;
  notClimate(id: string): string;
  notFound(id: string): string;
  failed: string;
  unavailable: string;
  up: string;
  down: string;
  power: string;
  dial: string;
  low: string;
  high: string;
  action: Record<string, string>;
  mode: Record<string, string>;
}

const en: Strings = {
  noEntity: "Set `entity` to a climate entity.",
  notClimate: (id) => `${id} is not a climate entity.`,
  notFound: (id) => `Entity ${id} not found.`,
  failed: "The change was not accepted.",
  unavailable: "Unavailable",
  up: "Raise the temperature",
  down: "Lower the temperature",
  power: "Power",
  dial: "Thermostat dial",
  low: "Low",
  high: "High",
  action: { heating: "Heating", cooling: "Cooling", idle: "Idle", off: "Off", drying: "Drying", fan: "Fan", preheating: "Preheating", defrosting: "Defrosting" },
  mode: { off: "Off", heat: "Heat", cool: "Cool", heat_cool: "Heat/Cool", auto: "Auto", dry: "Dry", fan_only: "Fan only" },
};

const hu: Strings = {
  noEntity: "Add meg az `entity` mezőt egy climate entitással.",
  notClimate: (id) => `${id} nem climate entitás.`,
  notFound: (id) => `A(z) ${id} entitás nem található.`,
  failed: "A módosítást nem fogadta el a rendszer.",
  unavailable: "Nem elérhető",
  up: "Hőmérséklet növelése",
  down: "Hőmérséklet csökkentése",
  power: "Be/ki",
  dial: "Termosztát tárcsa",
  low: "Alsó",
  high: "Felső",
  action: { heating: "Fűt", cooling: "Hűt", idle: "Tétlen", off: "Ki", drying: "Szárít", fan: "Ventilátor", preheating: "Előmelegítés", defrosting: "Leolvasztás" },
  mode: { off: "Ki", heat: "Fűtés", cool: "Hűtés", heat_cool: "Fűtés/Hűtés", auto: "Automata", dry: "Szárítás", fan_only: "Csak ventilátor" },
};

export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
