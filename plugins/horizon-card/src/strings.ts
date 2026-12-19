// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  noLocation: string;
  badZone(z: string): string;
  dawn: string; sunrise: string; noon: string; sunset: string; dusk: string;
  moonrise: string; moonset: string; sun: string; moon: string;
  azimuth: string; elevation: string; phase: string;
  phases: string[];
  none: string;
}

const en: Strings = {
  noLocation: "No location: set `latitude` and `longitude`, or add the home zone (zone.home) to the card's entities.",
  badZone: (z) => `Unknown time zone: ${z}`,
  dawn: "Dawn", sunrise: "Sunrise", noon: "Noon", sunset: "Sunset", dusk: "Dusk",
  moonrise: "Moonrise", moonset: "Moonset", sun: "Sun", moon: "Moon",
  azimuth: "Azimuth", elevation: "Elevation", phase: "Phase",
  phases: ["New moon", "Waxing crescent", "First quarter", "Waxing gibbous", "Full moon", "Waning gibbous", "Last quarter", "Waning crescent"],
  none: "–",
};

const hu: Strings = {
  noLocation: "Nincs helyadat: add meg a `latitude` és `longitude` értékét, vagy add hozzá az otthon zónát (zone.home).",
  badZone: (z) => `Ismeretlen időzóna: ${z}`,
  dawn: "Hajnal", sunrise: "Napkelte", noon: "Dél", sunset: "Napnyugta", dusk: "Alkony",
  moonrise: "Holdkelte", moonset: "Holdnyugta", sun: "Nap", moon: "Hold",
  azimuth: "Azimut", elevation: "Magasság", phase: "Fázis",
  phases: ["Újhold", "Növekvő sarló", "Első negyed", "Növekvő hold", "Telihold", "Fogyó hold", "Utolsó negyed", "Fogyó sarló"],
  none: "–",
};

export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
