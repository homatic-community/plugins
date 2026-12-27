export interface Strings { tabs: Record<string, string>; noInfo: string; unavailable: string; mins: (m: number) => string; missing: string; missingSensor: (id: string) => string }
const en: Strings = {
  tabs: { current: "Now", upcoming: "Next", primetime: "Tonight" }, noInfo: "No programme information", unavailable: "Unavailable",
  mins: (m) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ""}` : `${m} min`),
  missing: "Set entities (HomeAssistant-EPG sensors) or channels (XMLTV EPG) in the card config.", missingSensor: (id) => `${id} not found`,
};
const hu: Strings = {
  tabs: { current: "Most", upcoming: "Következő", primetime: "Ma este" }, noInfo: "Nincs műsorinformáció", unavailable: "Nem elérhető",
  mins: (m) => (m >= 60 ? `${Math.floor(m / 60)} ó${m % 60 ? ` ${m % 60} p` : ""}` : `${m} perc`),
  missing: "Add meg az entities (HomeAssistant-EPG szenzorok) vagy a channels (XMLTV EPG) beállítást.", missingSensor: (id) => `${id} nem található`,
};
export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
