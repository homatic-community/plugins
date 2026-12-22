// UI strings: Hungarian and English (the fallback).
export interface Strings {
  noEntity: string;
  allOff: string;
  allOn: string;
  oneOn: string;
  someOn(on: number, total: number): string;
  brightness: string;
  colorTemp: string;
  hue: string;
  saturation: string;
  scenes: string;
  noScenes: string;
  unavailable: string;
}

const en: Strings = {
  noEntity: "Define entity, entities or groupEntity with at least one light or switch.",
  allOff: "Off", allOn: "All lights on", oneOn: "1 light on", someOn: (o, t) => `${o}/${t} lights on`,
  brightness: "Brightness", colorTemp: "Color temperature", hue: "Hue", saturation: "Saturation", scenes: "Scenes", noScenes: "No scenes configured",
  unavailable: "Unavailable",
};

const hu: Strings = {
  noEntity: "Adj meg legalább egy fényt vagy kapcsolót (entity, entities vagy groupEntity).",
  allOff: "Ki", allOn: "Minden lámpa világít", oneOn: "1 lámpa világít", someOn: (o, t) => `${o}/${t} lámpa világít`,
  brightness: "Fényerő", colorTemp: "Színhőmérséklet", hue: "Árnyalat", saturation: "Telítettség", scenes: "Jelenetek", noScenes: "Nincs beállított jelenet",
  unavailable: "Nem elérhető",
};

export const strings = (language: string): Strings => (language === "hu" ? hu : en);
