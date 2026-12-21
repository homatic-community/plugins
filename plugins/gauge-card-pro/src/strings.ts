// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  noEntity: string;
  notFound(id: string): string;
  failed(code: string): string;
  gauge: string;
  unavailable: string;
  features: Record<string, string>;
  temperature: string;
  up: string;
  down: string;
  page: string;
  modes: Record<string, string>;
}

const en: Strings = {
  noEntity: "Set `entity` (or a numeric `value`) for the gauge.",
  notFound: (id) => `Entity ${id} not found.`,
  failed: (c) => `The action failed (${c}).`,
  gauge: "Gauge",
  unavailable: "unavailable",
  features: { "adjust-temperature": "Temperature", "climate-hvac-modes": "HVAC mode", "climate-fan-modes": "Fan mode", "climate-preset-modes": "Preset", "climate-swing-modes": "Swing mode", custom: "Controls" },
  temperature: "Target temperature",
  up: "Raise",
  down: "Lower",
  page: "Page",
  modes: { off: "Off", heat: "Heat", cool: "Cool", heat_cool: "Heat/Cool", auto: "Auto", dry: "Dry", fan_only: "Fan only", low: "Low", medium: "Medium", high: "High", on: "On", away: "Away", eco: "Eco", home: "Home", sleep: "Sleep", boost: "Boost", comfort: "Comfort", activity: "Activity", vertical: "Vertical", horizontal: "Horizontal", both: "Both" },
};

const hu: Strings = {
  noEntity: "Add meg az `entity` mezőt (vagy egy számot a `value` mezőben).",
  notFound: (id) => `A(z) ${id} entitás nem található.`,
  failed: (c) => `A művelet nem sikerült (${c}).`,
  gauge: "Mérő",
  unavailable: "nem elérhető",
  features: { "adjust-temperature": "Hőmérséklet", "climate-hvac-modes": "Üzemmód", "climate-fan-modes": "Ventilátor", "climate-preset-modes": "Előbeállítás", "climate-swing-modes": "Lengetés", custom: "Vezérlők" },
  temperature: "Célhőmérséklet",
  up: "Növelés",
  down: "Csökkentés",
  page: "Oldal",
  modes: { off: "Ki", heat: "Fűtés", cool: "Hűtés", heat_cool: "Fűtés/Hűtés", auto: "Automata", dry: "Szárítás", fan_only: "Csak ventilátor", low: "Alacsony", medium: "Közepes", high: "Magas", on: "Be", away: "Távol", eco: "Eco", home: "Otthon", sleep: "Alvás", boost: "Boost", comfort: "Komfort", activity: "Aktív", vertical: "Függőleges", horizontal: "Vízszintes", both: "Mindkettő" },
};

export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
