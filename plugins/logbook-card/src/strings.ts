// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  noEvent: string; missingEntity: string; missingEntityHint: string; loading: string; denied: string; failed: string; unavailable: string; history(name: string): string; showMore: string; showLess: string;
  units: Record<"y" | "mo" | "w" | "d" | "h" | "m" | "s" | "ms", (n: number) => string>;
}
const en: Strings = {
  noEvent: "No event on the period", missingEntity: "Missing entity", missingEntityHint: "Set `entity` (or `entities` for the multiple logbook card).", loading: "Loading...",
  denied: "The history of this entity isn't readable for this card.", failed: "The history couldn't be loaded.", unavailable: "Entity not available", history: (n) => `${n} History`, showMore: "Show more", showLess: "Show less",
  units: { y: (n) => `${n} year${n === 1 ? "" : "s"}`, mo: (n) => `${n} month${n === 1 ? "" : "s"}`, w: (n) => `${n} week${n === 1 ? "" : "s"}`, d: (n) => `${n} day${n === 1 ? "" : "s"}`, h: (n) => `${n} hour${n === 1 ? "" : "s"}`, m: (n) => `${n} minute${n === 1 ? "" : "s"}`, s: (n) => `${n} second${n === 1 ? "" : "s"}`, ms: (n) => `${n} ms` },
};
const hu: Strings = {
  noEvent: "Nincs esemény ebben az időszakban", missingEntity: "Hiányzó entitás", missingEntityHint: "Add meg az `entity` (több naplónál az `entities`) értékét.", loading: "Betöltés...",
  denied: "Ennek az entitásnak az előzménye nem olvasható ennél a kártyánál.", failed: "Az előzményt nem sikerült betölteni.", unavailable: "Az entitás nem elérhető", history: (n) => `${n} előzmény`, showMore: "Több", showLess: "Kevesebb",
  units: { y: (n) => `${n} év`, mo: (n) => `${n} hónap`, w: (n) => `${n} hét`, d: (n) => `${n} nap`, h: (n) => `${n} óra`, m: (n) => `${n} perc`, s: (n) => `${n} másodperc`, ms: (n) => `${n} ms` },
};
export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
