// UI strings: English (the fallback) and Hungarian. The `language` option picks one of them.
export interface Strings {
  phases: string[];
  quarters: string[]; // new, first quarter, full, last quarter
  fields: Record<string, string>;
  sections: Record<string, string>;
  aboveRising: string; aboveSetting: string; above: string; below: string;
  none: string;
  today: string;
  day: string;
  legendAltitude: string; legendNow: string; legendHighest: string;
  upcoming: string;
  noLocation: string;
  prev: string; next: string; page(n: number, of: number): string;
  badName: string;
  failed(code: string): string;
  moon: string;
}

const en: Strings = {
  phases: ["New moon", "Waxing crescent", "First quarter", "Waxing gibbous", "Full moon", "Waning gibbous", "Last quarter", "Waning crescent"],
  quarters: ["New moon", "First quarter", "Full moon", "Last quarter"],
  fields: {
    phaseName: "Phase", moonAge: "Moon age", moonFraction: "Illumination", azimuth: "Azimuth", altitude: "Altitude", distance: "Distance", position: "Position",
    moonRise: "Moonrise", moonSet: "Moonset", moonHighest: "Highest point", nextFullMoon: "Next full moon", nextNewMoon: "Next new moon", nextPhase: "Next phase",
  },
  sections: { base: "Moon", calendar: "Phases", horizon: "Horizon", full_calendar: "Calendar" },
  aboveRising: "Above the horizon, rising", aboveSetting: "Above the horizon, setting", above: "Above the horizon", below: "Below the horizon",
  none: "None",
  today: "Today",
  day: "d",
  legendAltitude: "Altitude", legendNow: "Now", legendHighest: "Highest",
  upcoming: "Upcoming phases",
  noLocation: "No location: set location_source to custom (latitude, longitude) or entity.",
  prev: "Previous", next: "Next", page: (n, of) => `Page ${n} of ${of}`,
  badName: "Unknown value in the card config.",
  failed: (c) => `The action failed (${c}).`,
  moon: "Moon",
};

const hu: Strings = {
  phases: ["Újhold", "Növekvő sarló", "Első negyed", "Növekvő hold", "Telihold", "Fogyó hold", "Utolsó negyed", "Fogyó sarló"],
  quarters: ["Újhold", "Első negyed", "Telihold", "Utolsó negyed"],
  fields: {
    phaseName: "Fázis", moonAge: "A hold kora", moonFraction: "Megvilágítás", azimuth: "Azimut", altitude: "Magasság", distance: "Távolság", position: "Helyzet",
    moonRise: "Holdkelte", moonSet: "Holdnyugta", moonHighest: "Legmagasabb pont", nextFullMoon: "Következő telihold", nextNewMoon: "Következő újhold", nextPhase: "Következő fázis",
  },
  sections: { base: "Hold", calendar: "Fázisok", horizon: "Horizont", full_calendar: "Naptár" },
  aboveRising: "A horizont felett, kel", aboveSetting: "A horizont felett, nyugszik", above: "A horizont felett", below: "A horizont alatt",
  none: "Nincs",
  today: "Ma",
  day: "nap",
  legendAltitude: "Magasság", legendNow: "Most", legendHighest: "Legmagasabb",
  upcoming: "Következő fázisok",
  noLocation: "Nincs helyadat: állítsd a location_source értékét custom (latitude, longitude) vagy entity értékre.",
  prev: "Előző", next: "Következő", page: (n, of) => `${n}. oldal / ${of}`,
  badName: "Ismeretlen érték a kártya beállításában.",
  failed: (c) => `A művelet nem sikerült (${c}).`,
  moon: "Hold",
};

const SETS: Record<string, Strings> = { en, hu };
export const strings = (language: string): Strings => SETS[language.toLowerCase().split(/[-_]/)[0]!] ?? en;
export const hasStrings = (language: string) => SETS[language.toLowerCase().split(/[-_]/)[0]!] !== undefined;
