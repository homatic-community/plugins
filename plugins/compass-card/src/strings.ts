// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  noSensors: string;
  badSensors: string;
  failed(code: string): string;
  compass: string;
  noLink: string;
}

const en: Strings = {
  noSensors: "Add at least one entry to `indicator_sensors` (a sensor with a direction).",
  badSensors: "`indicator_sensors` must be a list of entries with a `sensor`.",
  failed: (c) => `The tap action failed (${c}).`,
  compass: "Compass",
  noLink: "Opening web links is not available in the app.",
};

const hu: Strings = {
  noSensors: "Adj meg legalább egy elemet az `indicator_sensors` listában (irányt mutató szenzor).",
  badSensors: "Az `indicator_sensors` egy lista, amelynek elemeiben szerepel a `sensor`.",
  failed: (c) => `A koppintási művelet nem sikerült (${c}).`,
  compass: "Iránytű",
  noLink: "Weboldal megnyitása az alkalmazásban nem lehetséges.",
};

export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
