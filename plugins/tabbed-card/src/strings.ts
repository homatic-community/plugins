// UI strings: Hungarian and English (the fallback).
export interface Strings {
  noTabs: string;
  noCard(n: number): string;
  tab(n: number): string;
}

const en: Strings = {
  noTabs: "This card needs a list of tabs under `tabs`, each with a `card`.",
  noCard: (n) => `Tab ${n} has no \`card\` with a \`type\`.`,
  tab: (n) => `Tab ${n}`,
};

const hu: Strings = {
  noTabs: "Ehhez a kártyához a `tabs` alatt fülek kellenek, mindegyikben egy `card`.",
  noCard: (n) => `A(z) ${n}. fülnek nincs \`card\` kártyája \`type\` mezővel.`,
  tab: (n) => `${n}. fül`,
};

export const strings = (language: string): Strings => (language === "hu" ? hu : en);
