// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  noEntity: string;
  notFan(id: string): string;
  notFound(id: string): string;
  failed: string;
  state: Record<string, string>;
  turnOn: string;
  turnOff: string;
  speed: string;
  aqi: string;
}

const en: Strings = {
  noEntity: "Set `entity` to a fan entity.",
  notFan: (id) => `${id} is not a fan entity.`,
  notFound: (id) => `Entity ${id} not found.`,
  failed: "The action failed.",
  state: { on: "On", off: "Off", unavailable: "Unavailable", unknown: "Unknown" },
  turnOn: "Turn on",
  turnOff: "Turn off",
  speed: "Fan speed",
  aqi: "AQI",
};

const hu: Strings = {
  noEntity: "Add meg az `entity` mezőt egy fan entitással.",
  notFan: (id) => `${id} nem fan entitás.`,
  notFound: (id) => `A(z) ${id} entitás nem található.`,
  failed: "A művelet nem sikerült.",
  state: { on: "Be", off: "Ki", unavailable: "Nem elérhető", unknown: "Ismeretlen" },
  turnOn: "Bekapcsolás",
  turnOff: "Kikapcsolás",
  speed: "Fordulatszám",
  aqi: "Levegőminőség",
};

export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
