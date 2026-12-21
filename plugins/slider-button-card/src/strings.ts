// UI strings: Hungarian and English (the fallback).
export interface Strings {
  noEntity: string;
  unsupported(domain: string): string;
  lock: string;
  notFound(id: string): string;
  unavailable: string;
  on: string;
  off: string;
  open: string;
  closed: string;
  /** A climate mode ("heat", "off"…) as text. */
  mode(state: string): string;
  /** The media player state when it has no volume. */
  media(state: string): string;
}

const cap = (s: string) => (s === "" ? s : s[0]!.toUpperCase() + s.slice(1).replace(/_/g, " "));

const en: Strings = {
  noEntity: "Invalid configuration: entity is required.",
  unsupported: (d) => `Unsupported entity type: ${d}.`,
  lock: "Locks are a sensitive domain this plugin does not ask for.",
  notFound: (id) => `Entity not found: ${id}.`,
  unavailable: "Unavailable",
  on: "On",
  off: "Off",
  open: "Open",
  closed: "Closed",
  mode: cap,
  media: cap,
};

const HU_MODE: Record<string, string> = { off: "Ki", heat: "Fűtés", cool: "Hűtés", heat_cool: "Fűtés/hűtés", auto: "Auto", dry: "Szárítás", fan_only: "Ventilátor" };
const HU_MEDIA: Record<string, string> = { off: "Ki", on: "Be", idle: "Tétlen", playing: "Lejátszás", paused: "Szünet", standby: "Készenlét", buffering: "Pufferelés" };

const hu: Strings = {
  noEntity: "Érvénytelen beállítás: az entity kötelező.",
  unsupported: (d) => `Nem támogatott entitástípus: ${d}.`,
  lock: "A zárak érzékeny entitások, ezt a bővítmény nem kéri.",
  notFound: (id) => `Az entitás nem található: ${id}.`,
  unavailable: "Nem elérhető",
  on: "Be",
  off: "Ki",
  open: "Nyitva",
  closed: "Zárva",
  mode: (s) => HU_MODE[s] ?? cap(s),
  media: (s) => HU_MEDIA[s] ?? cap(s),
};

export const strings = (language: string): Strings => (language === "hu" ? hu : en);
