// UI strings: Hungarian and English (the fallback).
export interface Strings {
  title: string;
  daily: string;
  workday: string;
  weekend: string;
  day: Record<string, string>;
  dayShort: Record<string, string>;
  on: string;
  off: string;
  now: string;
  inMinutes(n: number): string;
  inHours(n: number): string;
  inDays(n: number): string;
  next(time: string, value: string): string;
  conditions(n: number): string;
  more(n: number): string;
  edit: string;
  save: string;
  cancel: string;
  saving: string;
  saveFailed(code: string): string;
  empty: string;
  loading: string;
  unavailable: string;
  denied: string;
  completed: string;
  option(v: string): string;
  service(s: string): string;
}

const humanize = (s: string) => {
  const t = s.replace(/_/g, " ");
  return t.charAt(0).toUpperCase() + t.slice(1);
};

const en: Strings = {
  title: "Schedules",
  daily: "Every day",
  workday: "Weekdays",
  weekend: "Weekend",
  day: { mon: "Mon", tue: "Tue", wed: "Wed", thu: "Thu", fri: "Fri", sat: "Sat", sun: "Sun" },
  dayShort: { mon: "M", tue: "T", wed: "W", thu: "T", fri: "F", sat: "S", sun: "S" },
  on: "On",
  off: "Off",
  now: "now",
  inMinutes: (n) => `in ${n} min`,
  inHours: (n) => `in ${n} h`,
  inDays: (n) => (n === 1 ? "tomorrow" : `in ${n} days`),
  next: (time, value) => `${value} from ${time}`,
  conditions: (n) => (n === 1 ? "1 condition" : `${n} conditions`),
  more: (n) => `+${n} more`,
  edit: "Edit",
  save: "Save",
  cancel: "Cancel",
  saving: "Saving…",
  saveFailed: (code) => `Couldn't save (${code}).`,
  empty: "No schedules for these entities.",
  loading: "Loading…",
  unavailable: "The Scheduler integration isn't available.",
  denied: "No access to the Scheduler integration.",
  completed: "Completed",
  option: humanize,
  service: humanize,
};

const huOptions: Record<string, string> = {
  away: "Távol", home: "Otthon", eco: "Eco", comfort: "Komfort", boost: "Boost", sleep: "Alvás", activity: "Aktivitás",
  frost: "Fagyvédelem", none: "Nincs", heat: "Fűtés", cool: "Hűtés", off: "Ki", auto: "Auto", heat_cool: "Fűtés/hűtés",
  dry: "Szárítás", fan_only: "Ventilátor",
};

const hu: Strings = {
  title: "Ütemezések",
  daily: "Minden nap",
  workday: "Hétköznap",
  weekend: "Hétvége",
  day: { mon: "H", tue: "K", wed: "Sze", thu: "Cs", fri: "P", sat: "Szo", sun: "V" },
  dayShort: { mon: "H", tue: "K", wed: "Sze", thu: "Cs", fri: "P", sat: "Szo", sun: "V" },
  on: "Be",
  off: "Ki",
  now: "most",
  inMinutes: (n) => `${n} perc múlva`,
  inHours: (n) => `${n} óra múlva`,
  inDays: (n) => (n === 1 ? "holnap" : `${n} nap múlva`),
  next: (time, value) => `${time}-tól ${value}`,
  conditions: (n) => `${n} feltétel`,
  more: (n) => `+${n} további`,
  edit: "Szerkesztés",
  save: "Mentés",
  cancel: "Mégse",
  saving: "Mentés…",
  saveFailed: (code) => `Nem sikerült menteni (${code}).`,
  empty: "Nincs ütemezés ezekre az entitásokra.",
  loading: "Betöltés…",
  unavailable: "A Scheduler integráció nem érhető el.",
  denied: "Nincs hozzáférés a Scheduler integrációhoz.",
  completed: "Lefutott",
  option: (v) => huOptions[v] ?? humanize(v),
  service: humanize,
};

export function strings(language: string): Strings {
  return language === "hu" ? hu : en;
}
