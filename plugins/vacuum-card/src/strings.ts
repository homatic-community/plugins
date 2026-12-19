// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  noEntity: string;
  notVacuum(id: string): string;
  notFound(id: string): string;
  unavailable: string;
  failed: string;
  state: Record<string, string>;
  action: Record<"start" | "resume" | "pause" | "stop" | "locate" | "return_to_base", string>;
  fanSpeed: string;
  cleanedArea: string;
  cleaningTime: string;
  battery: string;
}

const en: Strings = {
  noEntity: "Set `entity` to a vacuum entity.",
  notVacuum: (id) => `${id} is not a vacuum entity.`,
  notFound: (id) => `Entity ${id} not found.`,
  unavailable: "Unavailable",
  failed: "The action failed.",
  state: {
    cleaning: "Cleaning", docked: "Docked", idle: "Idle", paused: "Paused", returning: "Returning to dock",
    error: "Error", unavailable: "Unavailable", unknown: "Unknown", on: "Cleaning", off: "Off",
  },
  action: { start: "Start", resume: "Resume", pause: "Pause", stop: "Stop", locate: "Locate", return_to_base: "Dock" },
  fanSpeed: "Fan speed",
  cleanedArea: "Cleaned area",
  cleaningTime: "Cleaning time",
  battery: "Battery",
};

const hu: Strings = {
  noEntity: "Add meg az `entity` mezőt egy porszívó entitással.",
  notVacuum: (id) => `${id} nem porszívó entitás.`,
  notFound: (id) => `A(z) ${id} entitás nem található.`,
  unavailable: "Nem elérhető",
  failed: "A művelet nem sikerült.",
  state: {
    cleaning: "Takarít", docked: "Dokkolva", idle: "Tétlen", paused: "Szüneteltetve", returning: "Visszatér a dokkra",
    error: "Hiba", unavailable: "Nem elérhető", unknown: "Ismeretlen", on: "Takarít", off: "Kikapcsolva",
  },
  action: { start: "Indítás", resume: "Folytatás", pause: "Szünet", stop: "Leállítás", locate: "Keresés", return_to_base: "Dokk" },
  fanSpeed: "Szívóerő",
  cleanedArea: "Takarított terület",
  cleaningTime: "Takarítási idő",
  battery: "Akkumulátor",
};

export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
