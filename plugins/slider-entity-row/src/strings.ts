// UI strings: Hungarian and English (the fallback).
export interface Strings {
  noEntity: string;
  unsupported(domain: string): string;
  notFound(id: string): string;
  attributeRemoved: string;
  unavailable: string;
  off: string;
  open: string;
  closed: string;
  mute: string;
  unmute: string;
  openCover: string;
  closeCover: string;
  stopCover: string;
  turnOn: string;
  turnOff: string;
}

const en: Strings = {
  noEntity: "No entity specified.",
  unsupported: (d) => `Unsupported entity type: ${d}.`,
  notFound: (id) => `Entity not found: ${id}.`,
  attributeRemoved: "color_temp_mired has been removed; use color_temp.",
  unavailable: "Unavailable",
  off: "Off",
  open: "Open",
  closed: "Closed",
  mute: "Mute",
  unmute: "Unmute",
  openCover: "Open",
  closeCover: "Close",
  stopCover: "Stop",
  turnOn: "Turn on",
  turnOff: "Turn off",
};

const hu: Strings = {
  noEntity: "Nincs megadva entitás.",
  unsupported: (d) => `Nem támogatott entitástípus: ${d}.`,
  notFound: (id) => `Az entitás nem található: ${id}.`,
  attributeRemoved: "A color_temp_mired megszűnt; használd a color_temp-et.",
  unavailable: "Nem elérhető",
  off: "Ki",
  open: "Nyitva",
  closed: "Zárva",
  mute: "Némítás",
  unmute: "Némítás vége",
  openCover: "Nyitás",
  closeCover: "Zárás",
  stopCover: "Megállítás",
  turnOn: "Bekapcsolás",
  turnOff: "Kikapcsolás",
};

export const strings = (language: string): Strings => (language === "hu" ? hu : en);
