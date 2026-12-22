// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  noSources: string; failed(code: string): string; production: string; grid: string; battery: string; home: string; irradiance: string; position: string; temperature: string; humidity: string; cost: string; sunrise: string; sunset: string;
  period: Record<string, string>; scrub: string; live: string; denied: string; noData: string; condition(c: string): string; azimuth: string; elevation: string; consumption: string; export: string; import: string; charging: string; discharging: string; group(n: number): string; devices: string; total: string;
}
const en: Strings = {
  noSources: "Add `energy` sources (solar, grid, battery) to the card: a plugin can't read the Energy dashboard.", failed: (c) => `The action failed (${c}).`, production: "Production", grid: "Grid", battery: "Battery", home: "Home", irradiance: "Irradiance", position: "Sun", temperature: "Temperature", humidity: "Humidity", cost: "Cost", sunrise: "Sunrise", sunset: "Sunset",
  period: { d: "D - D+2", yesterday: "Yesterday", today: "Today", week: "Week", month: "Month" }, scrub: "Scrub the timeline", live: "Live", denied: "The statistics aren't available.", noData: "No data in this period", condition: (c) => c, azimuth: "Az", elevation: "El", consumption: "Consumption", export: "Export", import: "Import", charging: "Charging", discharging: "Discharging", group: (n) => `Group ${n}`, devices: "Devices", total: "Total",
};
const hu: Strings = {
  noSources: "Adj meg `energy` forrásokat (nap, hálózat, akku): a bővítmény nem éri el az Energia irányítópultot.", failed: (c) => `A művelet nem sikerült (${c}).`, production: "Termelés", grid: "Hálózat", battery: "Akku", home: "Otthon", irradiance: "Besugárzás", position: "Nap", temperature: "Hőmérséklet", humidity: "Páratartalom", cost: "Költség", sunrise: "Napkelte", sunset: "Napnyugta",
  period: { d: "N - N+2", yesterday: "Tegnap", today: "Ma", week: "Hét", month: "Hónap" }, scrub: "Időcsúszka", live: "Élő", denied: "A statisztikák nem érhetők el.", noData: "Nincs adat ebben az időszakban", condition: (c) => c, azimuth: "Az", elevation: "Em", consumption: "Fogyasztás", export: "Eladás", import: "Vétel", charging: "Töltés", discharging: "Kisütés", group: (n) => `${n}. csoport`, devices: "Eszközök", total: "Összesen",
};
export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
