// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  noAlerts: string; resolved: string; snooze: string; history: string; dismissed: string; snoozed: string; resume: string; clear: string; emptyHistory: string; dismissAll: string; undismiss: string;
  menu: string; hours(n: number): string; dismiss: string; back: string; next: string; prev: string; invalid: string; unavailable: string; today: string; forecast: string; rain: string; denied: string;
  badge: { critical: string; warning: string; info: string; ok: string };
}
const en: Strings = {
  noAlerts: "No alerts configured", resolved: "Resolved", snooze: "Snooze", history: "History", dismissed: "Dismissed", snoozed: "Snoozed", resume: "Resume", clear: "Clear", emptyHistory: "No alerts yet", dismissAll: "Dismiss",
  undismiss: "Restore", menu: "Snooze for", hours: (n) => (n < 1 ? `${Math.round(n * 60)} min` : `${n} h`), dismiss: "Dismiss", back: "Back", next: "Next alert", prev: "Previous alert", invalid: "Invalid alert config", unavailable: "unavailable",
  today: "Today", forecast: "Forecast", rain: "rain", denied: "isn't readable for this card",
  badge: { critical: "Critical", warning: "Warning", info: "Info", ok: "OK" },
};
const hu: Strings = {
  noAlerts: "Nincs riasztás beállítva", resolved: "Megoldva", snooze: "Szundi", history: "Előzmények", dismissed: "Elvetve", snoozed: "Szundiztatva", resume: "Folytat", clear: "Törlés", emptyHistory: "Még nem volt riasztás", dismissAll: "Elvet",
  undismiss: "Visszaállít", menu: "Szundi", hours: (n) => (n < 1 ? `${Math.round(n * 60)} perc` : `${n} óra`), dismiss: "Elvet", back: "Vissza", next: "Következő riasztás", prev: "Előző riasztás", invalid: "Hibás riasztás", unavailable: "nem elérhető",
  today: "Ma", forecast: "Előrejelzés", rain: "eső", denied: "nem olvasható ennél a kártyánál",
  badge: { critical: "Kritikus", warning: "Figyelmeztetés", info: "Info", ok: "Rendben" },
};
export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
