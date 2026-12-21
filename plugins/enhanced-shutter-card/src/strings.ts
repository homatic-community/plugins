// UI strings: Hungarian and English (the fallback).
export interface Strings {
  noEntities: string;
  notFound(id: string): string;
  open: string; closed: string; opening: string; closing: string; partial: string;
  up: string; down: string; stop: string; tiltOpen: string; tiltClose: string; tiltStop: string; partialOpen(p: number): string;
  tilt: string; locked: string; battery: string; signal: string; unavailable: string; position: string;
}
const en: Strings = {
  noEntities: "Define at least one cover in entities.",
  notFound: (id) => `Entity not found: ${id}.`,
  open: "Open", closed: "Closed", opening: "Opening", closing: "Closing", partial: "Partially open",
  up: "Open", down: "Close", stop: "Stop", tiltOpen: "Tilt open", tiltClose: "Tilt close", tiltStop: "Tilt stop", partialOpen: (p) => `Go to ${p}%`,
  tilt: "Tilt", locked: "Passive mode", battery: "Battery", signal: "Signal", unavailable: "Unavailable", position: "Position",
};
const hu: Strings = {
  noEntities: "Adj meg legalább egy redőnyt az entities-ben.",
  notFound: (id) => `Az entitás nem található: ${id}.`,
  open: "Nyitva", closed: "Zárva", opening: "Nyílik", closing: "Zárul", partial: "Részben nyitva",
  up: "Nyitás", down: "Zárás", stop: "Megállítás", tiltOpen: "Billentés nyitás", tiltClose: "Billentés zárás", tiltStop: "Billentés megállítás", partialOpen: (p) => `Ugrás ${p}%-ra`,
  tilt: "Billentés", locked: "Passzív mód", battery: "Akkumulátor", signal: "Jel", unavailable: "Nem elérhető", position: "Pozíció",
};
export const strings = (language: string): Strings => (language === "hu" ? hu : en);
