// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  noEntity: string;
  gone(id: string): string;
  currently: string;
  operation: string;
  failed(code: string): string;
  mode(name: string): string;
  title(type: string): string;
  up: string;
  down: string;
  ago(ms: number): string;
}

const MODES_HU: Record<string, string> = {
  off: "Ki", heat: "Fűtés", cool: "Hűtés", heat_cool: "Fűtés/hűtés", auto: "Auto", dry: "Szárítás", fan_only: "Csak ventilátor",
  heating: "Fűt", cooling: "Hűt", idle: "Üresjárat", drying: "Szárít", fan: "Ventilátor", none: "Nincs", eco: "Takarékos", away: "Távol", boost: "Turbó",
  comfort: "Komfort", home: "Itthon", sleep: "Alvás", activity: "Aktív",
};
const TITLES_HU: Record<string, string> = { hvac: "Üzemmód", preset: "Előbeállítás", fan: "Ventilátor", swing: "Lengés" };
const TITLES_EN: Record<string, string> = { hvac: "Operation", preset: "Preset", fan: "Fan mode", swing: "Swing mode" };

export const humanize = (s: string) => s.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

const rel = (ms: number, hu: boolean) => {
  const m = Math.max(0, Math.round(ms / 60000));
  if (m < 1) return hu ? "most" : "just now";
  if (m < 60) return hu ? `${m} perce` : `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 48) return hu ? `${h} órája` : `${h} h ago`;
  const d = Math.round(h / 24);
  return hu ? `${d} napja` : `${d} d ago`;
};

export const strings = (language: string): Strings => {
  const hu = language.toLowerCase().startsWith("hu");
  return {
    noEntity: hu ? "Add meg az `entity` értékét egy klíma entitással." : "Set `entity` to a climate entity.",
    gone: (id) => (hu ? `A(z) ${id} nem elérhető.` : `${id} is unavailable.`),
    currently: hu ? "Jelenleg" : "Currently",
    operation: hu ? "Működés" : "Operation",
    failed: (c) => (hu ? `A művelet nem sikerült (${c}).` : `The action failed (${c}).`),
    mode: (n) => (hu ? MODES_HU[n] ?? humanize(n) : humanize(n)),
    title: (t) => (hu ? TITLES_HU[t] : TITLES_EN[t]) ?? humanize(t),
    up: hu ? "Növelés" : "Increase",
    down: hu ? "Csökkentés" : "Decrease",
    ago: (ms) => rel(ms, hu),
  };
};
