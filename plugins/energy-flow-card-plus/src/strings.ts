// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  noEntities: string; failed(code: string): string; grid: string; solar: string; battery: string; home: string; lowCarbon: string; car: string; motorcycle: string; device: string; auxiliary: string;
  energyDashboard: string; outage: string; periods: Record<string, string>; denied: string;
}
const en: Strings = {
  noEntities: "Add at least one of `entities.grid`, `entities.solar` or `entities.battery` with an `entity`.",
  failed: (c) => `The action failed (${c}).`, grid: "Grid", solar: "Solar", battery: "Battery", home: "Home", lowCarbon: "Low-carbon", car: "Car", motorcycle: "Motorcycle", device: "Device", auxiliary: "Auxiliary",
  energyDashboard: "Go to the energy dashboard", outage: "Power outage", denied: "The energy statistics aren't available.", periods: { today: "Today", yesterday: "Yesterday", week: "Week", month: "Month", "7d": "7 d", "30d": "30 d" },
};
const hu: Strings = {
  noEntities: "Add meg az `entities.grid`, `entities.solar` vagy `entities.battery` valamelyikét `entity`-vel.",
  failed: (c) => `A művelet nem sikerült (${c}).`, grid: "Hálózat", solar: "Nap", battery: "Akkumulátor", home: "Otthon", lowCarbon: "Alacsony szén.", car: "Autó", motorcycle: "Motor", device: "Eszköz", auxiliary: "Kiegészítő",
  energyDashboard: "Energia irányítópult", outage: "Áramszünet", denied: "Az energia statisztika nem érhető el.", periods: { today: "Ma", yesterday: "Tegnap", week: "Hét", month: "Hónap", "7d": "7 n", "30d": "30 n" },
};
export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
