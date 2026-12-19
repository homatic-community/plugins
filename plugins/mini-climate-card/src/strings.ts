// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  noEntity: string;
  badDomain(id: string): string;
  notFound(id: string): string;
  failed: string;
  unavailable: string;
  hvacMode: string;
  fanMode: string;
  moreControls: string;
  targetUp: string;
  targetDown: string;
  justNow: string;
  ago(n: number, unit: "m" | "h" | "d"): string;
  mode: Record<string, string>;
  action: Record<string, string>;
  fan: Record<string, string>;
}

const en: Strings = {
  noEntity: "Set `entity` to a climate or fan entity.",
  badDomain: (id) => `${id} is not a climate or fan entity.`,
  notFound: (id) => `Entity ${id} not found.`,
  failed: "The action failed.",
  unavailable: "Unavailable",
  hvacMode: "HVAC mode",
  fanMode: "Fan mode",
  moreControls: "More controls",
  targetUp: "Raise the target temperature",
  targetDown: "Lower the target temperature",
  justNow: "just now",
  ago: (n, u) => `${n} ${u === "m" ? "min" : u === "h" ? "h" : "d"} ago`,
  mode: { off: "Off", heat: "Heat", cool: "Cool", heat_cool: "Heat/Cool", auto: "Auto", dry: "Dry", fan_only: "Fan only" },
  action: { off: "Off", heating: "Heating", cooling: "Cooling", idle: "Idle", drying: "Drying", fan: "Fan", preheating: "Preheating", defrosting: "Defrosting" },
  fan: { auto: "Auto", low: "Low", medium: "Medium", high: "High", on: "On", off: "Off", middle: "Middle", top: "Top", focus: "Focus", diffuse: "Diffuse", quiet: "Quiet", mid: "Mid" },
};

const hu: Strings = {
  noEntity: "Add meg az `entity` mezőt egy climate vagy fan entitással.",
  badDomain: (id) => `${id} nem climate vagy fan entitás.`,
  notFound: (id) => `A(z) ${id} entitás nem található.`,
  failed: "A művelet nem sikerült.",
  unavailable: "Nem elérhető",
  hvacMode: "Üzemmód",
  fanMode: "Ventilátor mód",
  moreControls: "További vezérlők",
  targetUp: "Célhőmérséklet növelése",
  targetDown: "Célhőmérséklet csökkentése",
  justNow: "most",
  ago: (n, u) => `${n} ${u === "m" ? "perce" : u === "h" ? "órája" : "napja"}`,
  mode: { off: "Ki", heat: "Fűtés", cool: "Hűtés", heat_cool: "Fűtés/Hűtés", auto: "Automata", dry: "Szárítás", fan_only: "Csak ventilátor" },
  action: { off: "Ki", heating: "Fűt", cooling: "Hűt", idle: "Tétlen", drying: "Szárít", fan: "Ventilátor", preheating: "Előmelegítés", defrosting: "Leolvasztás" },
  fan: { auto: "Automata", low: "Alacsony", medium: "Közepes", high: "Magas", on: "Be", off: "Ki", middle: "Közép", top: "Max", focus: "Fókusz", diffuse: "Szórt", quiet: "Csendes", mid: "Közepes" },
};

export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
