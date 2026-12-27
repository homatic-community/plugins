export interface Strings { title: string; none: string; levels: string[]; missing: (id: string) => string; noData: string }

const en: Strings = {
  title: "Pollens",
  none: "No pollens",
  levels: ["not present", "low", "medium", "high", "very high"],
  missing: (id) => `${id} not found. With a custom sensor name, set entity: sensor.<name> in the card.`,
  noData: "No pollen data",
};
const hu: Strings = {
  title: "Pollenek",
  none: "Nincs pollen",
  levels: ["nincs", "alacsony", "közepes", "magas", "nagyon magas"],
  missing: (id) => `${id} nem található. Egyedi szenzornévnél add meg a kártyában: entity: sensor.<név>.`,
  noData: "Nincs pollenadat",
};

export const strings = (language: string): Strings => (language.startsWith("hu") ? hu : en);
