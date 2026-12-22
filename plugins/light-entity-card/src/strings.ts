// UI strings: Hungarian and English (the fallback).
export interface Strings {
  noEntity: string;
  invalid(id: string): string;
  effect: string;
  brightness: string;
  colorTemp: string;
  white: string;
  warmWhite: string;
  speed: string;
  intensity: string;
  hue: string;
  saturation: string;
  unavailable: string;
}

const en: Strings = {
  noEntity: "entity required.",
  invalid: (id) => `Invalid entity: ${id}`,
  effect: "Effect", brightness: "Brightness", colorTemp: "Color Temperature", white: "White", warmWhite: "Warm White", speed: "Speed", intensity: "Intensity",
  hue: "Hue", saturation: "Saturation", unavailable: "Unavailable",
};

const hu: Strings = {
  noEntity: "Az entity megadása kötelező.",
  invalid: (id) => `Érvénytelen entitás: ${id}`,
  effect: "Effekt", brightness: "Fényerő", colorTemp: "Színhőmérséklet", white: "Fehér", warmWhite: "Meleg fehér", speed: "Sebesség", intensity: "Intenzitás",
  hue: "Árnyalat", saturation: "Telítettség", unavailable: "Nem elérhető",
};

export const strings = (language: string): Strings => (language === "hu" ? hu : en);
