export interface Strings {
  power: string; energy: string; cost: string; temperature: string; day: string; night: string; tooHot: string; tooCold: string; ok: string;
  production: string; today: string; savings: string; peak: string; producing: string; idle: string; nightShort: string;
  apparent: string; active: string; hp: string; hc: string; injection: string; injected: string; tariff: string; subscribed: (k: string) => string;
  overload: string; consuming: string; exporting: string; phase: (n: number) => string; offPeak: string; peakHours: string; unavailable: string;
  status: Record<string, string>; phases: Record<string, string>; kinds: Record<string, string>; remaining: string; program: string; door: string;
  doorOpen: string; doorClosed: string; fridge: string; freezer: string; tooWarm: string; hotWater: string; volume: string; outlet: string; leak: string;
  leakAlert: string; humidity: string; target: string; solar: string; ends: (t: string) => string; dur: (h: number, m: number) => string; toggle: string; missing: string;
}
const en: Strings = {
  power: "Power", energy: "Energy", cost: "Cost", temperature: "Temperature", day: "Day", night: "Night", tooHot: "Too hot", tooCold: "Too cold", ok: "OK",
  production: "Production", today: "Today", savings: "Savings", peak: "Of peak", producing: "Producing", idle: "Not producing", nightShort: "NIGHT",
  apparent: "Apparent power", active: "Active power", hp: "Peak index", hc: "Off-peak index", injection: "Export", injected: "Exported", tariff: "Tariff",
  subscribed: (k) => `Subscribed: ${k} kVA`, overload: "Overload", consuming: "Consuming", exporting: "Exporting", phase: (n) => `L${n}`,
  offPeak: "Off-peak", peakHours: "Peak", unavailable: "Unavailable",
  status: { off: "Off", idle: "Idle", standby: "Standby", running: "Running", paused: "Paused", done: "Finished", delayed: "Delayed start", error: "Error", heating: "Heating", ready: "Ready", unavailable: "Unavailable" },
  phases: { wash: "Washing", rinse: "Rinsing", spin: "Spinning", dry: "Drying", cool: "Cooling", heat: "Heating" },
  kinds: { washer: "Washing machine", dryer: "Dryer", dishwasher: "Dishwasher", fridge: "Fridge", "water-heater": "Water heater" },
  remaining: "Remaining", program: "Program", door: "Door", doorOpen: "Open", doorClosed: "Closed", fridge: "Fridge", freezer: "Freezer", tooWarm: "Too warm",
  hotWater: "Hot water", volume: "Volume", outlet: "Outlet", leak: "Leak", leakAlert: "Water leak!", humidity: "Humidity", target: "Target", solar: "Solar",
  ends: (t) => `ends ${t}`, dur: (h, m) => (h ? `${h} h ${String(m).padStart(2, "0")}` : `${m} min`), toggle: "Power",
  missing: "Set power or entity in the card config.",
};
const hu: Strings = {
  power: "Teljesítmény", energy: "Energia", cost: "Költség", temperature: "Hőmérséklet", day: "Nappal", night: "Éjszaka", tooHot: "Túl meleg", tooCold: "Túl hideg", ok: "Rendben",
  production: "Termelés", today: "Ma", savings: "Megtakarítás", peak: "A csúcsból", producing: "Termel", idle: "Nem termel", nightShort: "ÉJSZAKA",
  apparent: "Látszólagos teljesítmény", active: "Hatásos teljesítmény", hp: "Csúcsidős óraállás", hc: "Völgyidős óraállás", injection: "Betáplálás", injected: "Betáplált", tariff: "Tarifa",
  subscribed: (k) => `Szerződött: ${k} kVA`, overload: "Túlterhelés", consuming: "Fogyaszt", exporting: "Betáplál", phase: (n) => `L${n}`,
  offPeak: "Völgyidő", peakHours: "Csúcsidő", unavailable: "Nem elérhető",
  status: { off: "Ki", idle: "Tétlen", standby: "Készenlét", running: "Működik", paused: "Szünetel", done: "Kész", delayed: "Késleltetett indítás", error: "Hiba", heating: "Fűt", ready: "Kész", unavailable: "Nem elérhető" },
  phases: { wash: "Mosás", rinse: "Öblítés", spin: "Centrifugálás", dry: "Szárítás", cool: "Hűtés", heat: "Melegítés" },
  kinds: { washer: "Mosógép", dryer: "Szárítógép", dishwasher: "Mosogatógép", fridge: "Hűtő", "water-heater": "Vízmelegítő" },
  remaining: "Hátralévő", program: "Program", door: "Ajtó", doorOpen: "Nyitva", doorClosed: "Zárva", fridge: "Hűtő", freezer: "Fagyasztó", tooWarm: "Túl meleg",
  hotWater: "Melegvíz", volume: "Térfogat", outlet: "Kifolyó", leak: "Szivárgás", leakAlert: "Vízszivárgás!", humidity: "Páratartalom", target: "Cél", solar: "Napenergia",
  ends: (t) => `vége ${t}`, dur: (h, m) => (h ? `${h} ó ${String(m).padStart(2, "0")} p` : `${m} perc`), toggle: "Be/ki",
  missing: "Add meg a power vagy entity beállítást.",
};
export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
