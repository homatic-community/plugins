// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  noConfig: string;
  empty: string;
  unavailable: string;
  failed: string;
  close: string;
  rotate: string;
  noItems: string;
  notFound(id: string): string;
  states: Record<string, string>;
  tires: { front_left: string; front_right: string; rear_left: string; rear_right: string };
  imagesNote: string;
}

const en: Strings = {
  noConfig: "Configure at least one section: `indicator_rows`, `range_info`, `images` or `button_cards`.",
  empty: "Nothing to show.",
  unavailable: "Unavailable",
  failed: "The action failed.",
  close: "Close",
  rotate: "Rotate",
  noItems: "No items.",
  notFound: (id) => `Entity ${id} not found.`,
  states: { on: "On", off: "Off", locked: "Locked", unlocked: "Unlocked", open: "Open", closed: "Closed", home: "Home", not_home: "Away", unavailable: "Unavailable", unknown: "Unknown", charging: "Charging" },
  tires: { front_left: "Front left", front_right: "Front right", rear_left: "Rear left", rear_right: "Rear right" },
  imagesNote: "Only /local images can be shown.",
};

const hu: Strings = {
  noConfig: "Állíts be legalább egy szakaszt: `indicator_rows`, `range_info`, `images` vagy `button_cards`.",
  empty: "Nincs megjeleníthető elem.",
  unavailable: "Nem elérhető",
  failed: "A művelet nem sikerült.",
  close: "Bezárás",
  rotate: "Forgatás",
  noItems: "Nincs elem.",
  notFound: (id) => `A(z) ${id} entitás nem található.`,
  states: { on: "Be", off: "Ki", locked: "Zárva", unlocked: "Nyitva", open: "Nyitva", closed: "Zárva", home: "Otthon", not_home: "Távol", unavailable: "Nem elérhető", unknown: "Ismeretlen", charging: "Töltés" },
  tires: { front_left: "Bal első", front_right: "Jobb első", rear_left: "Bal hátsó", rear_right: "Jobb hátsó" },
  imagesNote: "Csak /local képek jeleníthetők meg.",
};

export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
