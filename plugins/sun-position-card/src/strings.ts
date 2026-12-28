// UI strings: English (the fallback), German, French and Hungarian.
export interface Strings {
  noEntity: string; gone(id: string): string; phase: Record<string, string>; moon: Record<string, string>; time: Record<string, string>; failed: string; azimuth: string; elevation: string; current: string; compass: [string, string, string, string]; noSun: string;
}
const en: Strings = {
  failed: "The action failed.",
  noEntity: "Please define a sun entity.", gone: (id) => `Entity not found: ${id}`, azimuth: "Azimuth", elevation: "Elevation", current: "Current", compass: ["N", "E", "S", "W"], noSun: "Not a sun entity.",
  phase: { below_horizon: "Below Horizon", dawn: "Dawn", dusk: "Dusk", morning: "Morning", noon: "Noon", afternoon: "Afternoon", evening: "Evening" },
  moon: { new_moon: "New Moon", waxing_crescent: "Waxing Crescent", first_quarter: "First Quarter", waxing_gibbous: "Waxing Gibbous", full_moon: "Full Moon", waning_gibbous: "Waning Gibbous", last_quarter: "Last Quarter", waning_crescent: "Waning Crescent" },
  time: { daylight_duration: "Daylight Duration", next_rising: "Sunrise", next_setting: "Sunset", next_dawn: "Dawn", next_dusk: "Dusk", next_noon: "Noon", next_midnight: "Midnight", moon_phase: "Moon Phase", weather: "Weather" },
};
const de: Strings = {
  failed: "Die Aktion ist fehlgeschlagen.",
  noEntity: "Bitte eine Sonnen-Entität angeben.", gone: (id) => `Entität nicht gefunden: ${id}`, azimuth: "Azimut", elevation: "Höhe", current: "Aktuell", compass: ["N", "O", "S", "W"], noSun: "Keine Sonnen-Entität.",
  phase: { below_horizon: "Unter dem Horizont", dawn: "Dämmerung", dusk: "Abenddämmerung", morning: "Morgen", noon: "Mittag", afternoon: "Nachmittag", evening: "Abend" },
  moon: { new_moon: "Neumond", waxing_crescent: "Zunehmende Sichel", first_quarter: "Erstes Viertel", waxing_gibbous: "Zunehmender Mond", full_moon: "Vollmond", waning_gibbous: "Abnehmender Mond", last_quarter: "Letztes Viertel", waning_crescent: "Abnehmende Sichel" },
  time: { daylight_duration: "Tageslänge", next_rising: "Sonnenaufgang", next_setting: "Sonnenuntergang", next_dawn: "Morgendämmerung", next_dusk: "Abenddämmerung", next_noon: "Mittag", next_midnight: "Mitternacht", moon_phase: "Mondphase", weather: "Wetter" },
};
const fr: Strings = {
  failed: "L'action a échoué.",
  noEntity: "Veuillez définir une entité soleil.", gone: (id) => `Entité introuvable : ${id}`, azimuth: "Azimut", elevation: "Élévation", current: "Actuel", compass: ["N", "E", "S", "O"], noSun: "Pas une entité soleil.",
  phase: { below_horizon: "Sous l'horizon", dawn: "Aube", dusk: "Crépuscule", morning: "Matin", noon: "Midi", afternoon: "Après-midi", evening: "Soir" },
  moon: { new_moon: "Nouvelle lune", waxing_crescent: "Premier croissant", first_quarter: "Premier quartier", waxing_gibbous: "Lune gibbeuse croissante", full_moon: "Pleine lune", waning_gibbous: "Lune gibbeuse décroissante", last_quarter: "Dernier quartier", waning_crescent: "Dernier croissant" },
  time: { daylight_duration: "Durée du jour", next_rising: "Lever du soleil", next_setting: "Coucher du soleil", next_dawn: "Aube", next_dusk: "Crépuscule", next_noon: "Midi", next_midnight: "Minuit", moon_phase: "Phase de la lune", weather: "Météo" },
};
const hu: Strings = {
  failed: "A művelet nem sikerült.",
  noEntity: "Add meg a nap entitást.", gone: (id) => `Az entitás nem található: ${id}`, azimuth: "Azimut", elevation: "Magasság", current: "Jelenleg", compass: ["É", "K", "D", "Ny"], noSun: "Nem nap entitás.",
  phase: { below_horizon: "A horizont alatt", dawn: "Hajnal", dusk: "Alkonyat", morning: "Reggel", noon: "Dél", afternoon: "Délután", evening: "Este" },
  moon: { new_moon: "Újhold", waxing_crescent: "Növekvő sarló", first_quarter: "Első negyed", waxing_gibbous: "Növekvő hold", full_moon: "Telihold", waning_gibbous: "Fogyó hold", last_quarter: "Utolsó negyed", waning_crescent: "Fogyó sarló" },
  time: { daylight_duration: "Nappal hossza", next_rising: "Napkelte", next_setting: "Napnyugta", next_dawn: "Hajnal", next_dusk: "Alkonyat", next_noon: "Dél", next_midnight: "Éjfél", moon_phase: "Holdfázis", weather: "Időjárás" },
};
const TABLE: Record<string, Strings> = { en, de, fr, hu };
export const strings = (configured: string | undefined, app: string): Strings => TABLE[(configured ?? app).slice(0, 2).toLowerCase()] ?? en;
