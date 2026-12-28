// UI strings: German, English (the fallback) and Hungarian.
export interface Strings {
  actual: string; target: string; off: string; auto: string; manual: string; unavailable: string; ready: string; active: string; sending: string; noEntity: string; gone(id: string): string;
  failed: string; noAuto: string; helper: string; up: string; down: string; trend: string; heat: string; invalidAction: string;
}
const de: Strings = {
  actual: "Aktuell", target: "Soll-Temperatur", off: "AUS", auto: "AUTO", manual: "MANUELL", unavailable: "NICHT VERFÜGBAR", ready: "BEREIT", active: "AKTIV", sending: "BEFEHL WIRD GESENDET",
  noEntity: "Bitte `display_entity` angeben.", gone: (id) => `${id} ist nicht verfügbar.`, failed: "BEFEHL FEHLGESCHLAGEN", noAuto: "AUTO NICHT UNTERSTÜTZT", helper: "MODUS-HELFER NICHT VERFÜGBAR",
  up: "Wärmer", down: "Kälter", trend: "24 Stunden", heat: "Heizung", invalidAction: "UNGÜLTIGE MODUS-AKTION",
};
const en: Strings = {
  actual: "Current", target: "Target temperature", off: "OFF", auto: "AUTO", manual: "MANUAL", unavailable: "UNAVAILABLE", ready: "READY", active: "ACTIVE", sending: "SENDING COMMAND",
  noEntity: "Set `display_entity`.", gone: (id) => `${id} is not available.`, failed: "COMMAND FAILED", noAuto: "AUTO NOT SUPPORTED", helper: "MODE HELPER UNAVAILABLE",
  up: "Warmer", down: "Colder", trend: "24 hours", heat: "Heating", invalidAction: "INVALID MODE ACTION",
};
const hu: Strings = {
  actual: "Jelenlegi", target: "Cél hőmérséklet", off: "KI", auto: "AUTO", manual: "KÉZI", unavailable: "NEM ELÉRHETŐ", ready: "KÉSZENLÉT", active: "AKTÍV", sending: "PARANCS KÜLDÉSE",
  noEntity: "Add meg a `display_entity` értékét.", gone: (id) => `A(z) ${id} nem elérhető.`, failed: "A PARANCS NEM SIKERÜLT", noAuto: "AZ AUTO NEM TÁMOGATOTT", helper: "A MÓD SEGÉD NEM ELÉRHETŐ",
  up: "Melegebb", down: "Hidegebb", trend: "24 óra", heat: "Fűtés", invalidAction: "ÉRVÉNYTELEN MÓD MŰVELET",
};
export const strings = (language: string): Strings => {
  const l = language.toLowerCase();
  return l.startsWith("de") ? de : l.startsWith("hu") ? hu : en;
};
