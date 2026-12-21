// UI strings: Hungarian and English (the fallback).
export interface Strings { hue: string; noEntity: string }
const en: Strings = { hue: "Hue", noEntity: "No light entity: add this feature to a light tile." };
const hu: Strings = { hue: "Színárnyalat", noEntity: "Nincs fény entitás: a funkciót egy fény csempéhez add hozzá." };
export const strings = (language: string): Strings => (language === "hu" ? hu : en);
