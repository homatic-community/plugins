// UI strings: Hungarian and English (the fallback).
export interface Strings {
  noEntity: string;
  badEntities: string;
  template(key: string): string;
  templateFailed: string;
  paused: string;
  states: Record<string, string>;
  ago(n: number, unit: string): string;
  span(n: number, unit: string): string;
  missing: string;
}

const en: Strings = {
  noEntity: "This row needs an `entity`.",
  badEntities: "`entities` must be a list.",
  template: (k) => `\`${k}\` is a template beyond the first 8 of this row; it is not rendered.`,
  templateFailed: "A template couldn't be rendered.",
  paused: "Paused",
  states: {},
  ago: (n, u) => `${n} ${u}${n === 1 ? "" : "s"} ago`,
  span: (n, u) => `${n} ${u}${n === 1 ? "" : "s"}`,
  missing: "?",
};

const hu: Strings = {
  noEntity: "Ehhez a sorhoz kell egy `entity`.",
  badEntities: "Az `entities` lista legyen.",
  template: (k) => `A(z) \`${k}\` sablon a sor első 8 sablonján túl van; nincs kiértékelve.`,
  templateFailed: "Egy sablont nem sikerült kiértékelni.",
  paused: "Szünetel",
  states: {
    on: "Be", off: "Ki", open: "Nyitva", closed: "Zárva", locked: "Zárva", unlocked: "Nyitva", home: "Otthon", not_home: "Távol",
    unavailable: "Nem elérhető", unknown: "Ismeretlen", playing: "Játszik", paused: "Szünetel", idle: "Tétlen", heat: "Fűtés", cool: "Hűtés",
    auto: "Auto", cleaning: "Takarít", docked: "Dokkolva", active: "Aktív",
  },
  ago: (n, u) => `${n} ${({ second: "másodperce", minute: "perce", hour: "órája", day: "napja" } as Record<string, string>)[u] ?? u}`,
  span: (n, u) => `${n} ${({ second: "másodperc", minute: "perc", hour: "óra", day: "nap" } as Record<string, string>)[u] ?? u}`,
  missing: "?",
};

export const strings = (language: string): Strings => (language === "hu" ? hu : en);
