// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  noEntity: string; gone(id: string): string; failed: string; set: string; heat: string; cool: string; off: string; unavailable: string;
  up: string; down: string; turnOn: string; turnOff: string; hint: string; preset: string; next: string;
}
const en: Strings = {
  noEntity: "Set `entity` to a climate entity.", gone: (id) => `${id} is not available.`, failed: "The action failed.", set: "SET", heat: "Heating", cool: "Cooling", off: "Off", unavailable: "Unavailable",
  up: "Warmer", down: "Colder", turnOn: "Turn on", turnOff: "Turn off", hint: "Drag the ring, long press to save", preset: "Preset", next: "Next thermostat",
};
const hu: Strings = {
  noEntity: "Add meg az `entity` értékét egy klíma entitással.", gone: (id) => `A(z) ${id} nem elérhető.`, failed: "A művelet nem sikerült.", set: "BEÁLLÍTÁS", heat: "Fűtés", cool: "Hűtés", off: "Ki", unavailable: "Nem elérhető",
  up: "Melegebb", down: "Hidegebb", turnOn: "Bekapcsolás", turnOff: "Kikapcsolás", hint: "Húzd a gyűrűt, hosszú nyomás a mentéshez", preset: "Előbeállítás", next: "Következő termosztát",
};
export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
