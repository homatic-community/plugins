// UI strings: English (the fallback) and Hungarian.
import type { Unit } from "./model.ts";

export interface Strings {
  missingEntity: string;
  unknown: string;
  now: string;
  noHistory: string;
  denied: string;
  failed(code: string): string;
  longWindow: string;
  ago(n: number, unit: Unit): string;
}

const enUnit: Record<Unit, [string, string]> = { minute: ["min", "mins"], hour: ["hour", "hours"], day: ["day", "days"], week: ["week", "weeks"], month: ["month", "months"], year: ["year", "years"] };
const huUnit: Record<Unit, string> = { minute: "perce", hour: "órája", day: "napja", week: "hete", month: "hónapja", year: "éve" };

const en: Strings = {
  missingEntity: "Set `entity` to the entity to monitor.",
  unknown: "Unknown",
  now: "Now",
  noHistory: "No history yet",
  denied: "The history isn't available.",
  failed: (c) => `The action failed (${c}).`,
  longWindow: "Only the last 31 days are recorded here.",
  ago: (n, u) => `${n} ${enUnit[u][n === 1 ? 0 : 1]} ago`,
};
const hu: Strings = {
  missingEntity: "Add meg a figyelt entitást az `entity` opcióban.",
  unknown: "Ismeretlen",
  now: "Most",
  noHistory: "Még nincs előzmény",
  denied: "Az előzmények nem érhetők el.",
  failed: (c) => `A művelet nem sikerült (${c}).`,
  longWindow: "Itt csak az utolsó 31 nap érhető el.",
  ago: (n, u) => `${n} ${huUnit[u]}`,
};
export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
