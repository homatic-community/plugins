// UI strings: English (the fallback), German and Hungarian.
import type { Mode } from "./model.ts";
export interface Strings { title: string; noEntities: string; unknown: string; flow: string; ret: string; hotWater: string; circuit(n: number): string; mode(m: Mode): string; source(k: string): string }
const MODE = {
  en: { heating: "Heating", dhw: "Hot water", cooling: "Cooling", defrost: "Defrost", idle: "Standby", blocked: "Blocked", frost: "Frost protection", circulate: "Circulation", off: "Off" },
  de: { heating: "Heizen", dhw: "Warmwasser", cooling: "Kühlen", defrost: "Abtauen", idle: "Bereit", blocked: "Gesperrt", frost: "Frostschutz", circulate: "Zirkulation", off: "Aus" },
  hu: { heating: "Fűtés", dhw: "Melegvíz", cooling: "Hűtés", defrost: "Leolvasztás", idle: "Készenlét", blocked: "Letiltva", frost: "Fagyvédelem", circulate: "Keringtetés", off: "Ki" },
} as const;
export const strings = (language: string): Strings => {
  const l = language.toLowerCase();
  const k = l.startsWith("de") ? "de" : l.startsWith("hu") ? "hu" : "en";
  const T = {
    en: { title: "Heat pump", noEntities: "Map your sensors under `entities` (for example `power`, `flow`, `return`, `dhw_top`).", unknown: "Unknown", flow: "Flow", ret: "Return", hotWater: "Hot water", circuit: (n: number) => `Heating circuit ${n}`, source: (x: string) => ({ pv: "PV", battery: "Battery", grid: "Grid" } as Record<string, string>)[x]! },
    de: { title: "Wärmepumpe", noEntities: "Ordne deine Sensoren unter `entities` zu (zum Beispiel `power`, `flow`, `return`, `dhw_top`).", unknown: "Unbekannt", flow: "Vorlauf", ret: "Rücklauf", hotWater: "Warmwasser", circuit: (n: number) => `Heizkreis ${n}`, source: (x: string) => ({ pv: "PV", battery: "Akku", grid: "Netz" } as Record<string, string>)[x]! },
    hu: { title: "Hőszivattyú", noEntities: "Rendeld hozzá az érzékelőket az `entities` alatt (például `power`, `flow`, `return`, `dhw_top`).", unknown: "Ismeretlen", flow: "Előremenő", ret: "Visszatérő", hotWater: "Melegvíz", circuit: (n: number) => `${n}. fűtési kör`, source: (x: string) => ({ pv: "Napelem", battery: "Akku", grid: "Hálózat" } as Record<string, string>)[x]! },
  }[k];
  return { ...T, mode: (m: Mode) => MODE[k][m] };
};
