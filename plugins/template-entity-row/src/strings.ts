// UI strings: Hungarian and English (the fallback).
export interface Strings {
  state: Record<string, string>;
  templateError: string;
  failed(code: string): string;
}

const en: Strings = {
  state: { on: "On", off: "Off", unavailable: "Unavailable", unknown: "Unknown", open: "Open", closed: "Closed", home: "Home", not_home: "Away", locked: "Locked", unlocked: "Unlocked", playing: "Playing", paused: "Paused", idle: "Idle" },
  templateError: "Template error",
  failed: (code) => `Failed (${code})`,
};

const hu: Strings = {
  state: { on: "Be", off: "Ki", unavailable: "Nem elérhető", unknown: "Ismeretlen", open: "Nyitva", closed: "Zárva", home: "Otthon", not_home: "Távol", locked: "Zárva", unlocked: "Nyitva", playing: "Lejátszás", paused: "Szünetel", idle: "Tétlen" },
  templateError: "Sablonhiba",
  failed: (code) => `Nem sikerült (${code})`,
};

export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
