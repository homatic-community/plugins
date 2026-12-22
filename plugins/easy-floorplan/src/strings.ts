// UI strings: English (the fallback) and Hungarian.
export interface Strings { empty: string; failed: string; floor: string; plan: string; device: string; furniture: string; goTo(floor: string): string }

const en: Strings = {
  empty: "This plan is empty. Draw it with the original card's editor in Home Assistant; the app shows the result.",
  failed: "The action failed.",
  floor: "Floor",
  plan: "Floor plan",
  device: "Device",
  furniture: "Furniture",
  goTo: (f) => `Go to ${f}`,
};
const hu: Strings = {
  empty: "Az alaprajz üres. Rajzold meg az eredeti kártya szerkesztőjével a Home Assistantban; az app az eredményt mutatja.",
  failed: "A művelet nem sikerült.",
  floor: "Szint",
  plan: "Alaprajz",
  device: "Eszköz",
  furniture: "Bútor",
  goTo: (f) => `Ugrás: ${f}`,
};
export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
