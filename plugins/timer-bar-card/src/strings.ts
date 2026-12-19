// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  noEntity: string;
  notFound(id: string): string;
  status: Record<string, string>;
  failed: string;
  ago(n: number, unit: "s" | "m" | "h" | "d"): string;
  now: string;
}

const en: Strings = {
  noEntity: "Set `entity`, `entities` or a fixed `state` with two of `start_time`, `end_time` and `duration`.",
  notFound: (id) => `Entity ${id} not found.`,
  status: { idle: "Idle", active: "Active", paused: "Paused", waiting: "Waiting", unavailable: "Unavailable", unknown: "Unknown", on: "On", off: "Off" },
  failed: "The action failed.",
  ago: (n, u) => `${n} ${u === "s" ? "s" : u === "m" ? "min" : u === "h" ? "h" : "d"} ago`,
  now: "just now",
};

const hu: Strings = {
  noEntity: "Add meg az `entity` vagy `entities` mezőt, vagy egy fix `state` értéket két időadattal (`start_time`, `end_time`, `duration`).",
  notFound: (id) => `A(z) ${id} entitás nem található.`,
  status: { idle: "Tétlen", active: "Aktív", paused: "Szünetel", waiting: "Várakozik", unavailable: "Nem elérhető", unknown: "Ismeretlen", on: "Be", off: "Ki" },
  failed: "A művelet nem sikerült.",
  ago: (n, u) => `${n} ${u === "s" ? "mp" : u === "m" ? "perce" : u === "h" ? "órája" : "napja"}`,
  now: "most",
};

export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
