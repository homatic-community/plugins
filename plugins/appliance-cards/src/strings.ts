export interface Strings {
  power: string; energy: string; cost: string; temperature: string; day: string; night: string; tooHot: string; tooCold: string; ok: string;
  production: string; today: string; savings: string; peak: string; producing: string; idle: string; nightShort: string;
  apparent: string; active: string; hp: string; hc: string; injection: string; injected: string; tariff: string; subscribed: (k: string) => string;
  overload: string; consuming: string; exporting: string; phase: (n: number) => string; offPeak: string; peakHours: string; unavailable: string;
}
const en: Strings = {
  power: "Power", energy: "Energy", cost: "Cost", temperature: "Temperature", day: "Day", night: "Night", tooHot: "Too hot", tooCold: "Too cold", ok: "OK",
  production: "Production", today: "Today", savings: "Savings", peak: "Of peak", producing: "Producing", idle: "Not producing", nightShort: "NIGHT",
  apparent: "Apparent power", active: "Active power", hp: "Peak index", hc: "Off-peak index", injection: "Export", injected: "Exported", tariff: "Tariff",
  subscribed: (k) => `Subscribed: ${k} kVA`, overload: "Overload", consuming: "Consuming", exporting: "Exporting", phase: (n) => `L${n}`,
  offPeak: "Off-peak", peakHours: "Peak", unavailable: "Unavailable",
};
const hu: Strings = {
  power: "Teljesítmény", energy: "Energia", cost: "Költség", temperature: "Hőmérséklet", day: "Nappal", night: "Éjszaka", tooHot: "Túl meleg", tooCold: "Túl hideg", ok: "Rendben",
  production: "Termelés", today: "Ma", savings: "Megtakarítás", peak: "A csúcsból", producing: "Termel", idle: "Nem termel", nightShort: "ÉJSZAKA",
  apparent: "Látszólagos teljesítmény", active: "Hatásos teljesítmény", hp: "Csúcsidős óraállás", hc: "Völgyidős óraállás", injection: "Betáplálás", injected: "Betáplált", tariff: "Tarifa",
  subscribed: (k) => `Szerződött: ${k} kVA`, overload: "Túlterhelés", consuming: "Fogyaszt", exporting: "Betáplál", phase: (n) => `L${n}`,
  offPeak: "Völgyidő", peakHours: "Csúcsidő", unavailable: "Nem elérhető",
};
export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
