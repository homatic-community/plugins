// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  solar: string; battery: string; grid: string; load: string; essential: string; nonEssential: string; aux: string; daily: string; dailySolar: string; dailyLeft: string; dailyTotal: string; dailyCharge: string; dailyDischarge: string; dailyLoad: string; dailyBuy: string; dailySell: string; dailyAux: string;
  autarky: string; ratio: string; runtime: string; toFull: string; remaining: string; gridOff: string; efficiency: string; failed(code: string): string; noEntities: string; timer: string; priorityLoad: string; priorityBattery: string; sell: string; noSell: string; prog: string; prepaid: string; maxSell: string; soh: string;
}
const en: Strings = {
  solar: "Solar", battery: "Battery", grid: "Grid", load: "Load", essential: "Essential", nonEssential: "Non Essential", aux: "Auxilary", daily: "Daily", dailySolar: "DAILY SOLAR", dailyLeft: "DAILY SOLAR / LEFT TODAY", dailyTotal: "DAILY SOLAR / TOTAL SOLAR", dailyCharge: "DAILY CHARGE", dailyDischarge: "DAILY DISCHARGE", dailyLoad: "DAILY LOAD", dailyBuy: "DAILY GRID BUY", dailySell: "DAILY GRID SELL", dailyAux: "DAILY AUX",
  autarky: "Autarky", ratio: "Ratio", runtime: "Runtime", toFull: "To full", remaining: "Remaining", gridOff: "Grid disconnected", efficiency: "Efficiency", failed: (c) => `The action failed (${c}).`, noEntities: "Add `entities` with your inverter's sensors (cardstyle, solar, battery, grid ...).",
  timer: "Use timer", priorityLoad: "Priority load", priorityBattery: "Priority battery", sell: "Solar sell on", noSell: "Solar sell off", prog: "Program", prepaid: "Prepaid", maxSell: "Max sell", soh: "SOH",
};
const hu: Strings = {
  solar: "Nap", battery: "Akku", grid: "Hálózat", load: "Terhelés", essential: "Alapvető", nonEssential: "Nem alapvető", aux: "Segéd", daily: "Napi", dailySolar: "NAPI NAP", dailyLeft: "NAPI NAP / MA HÁTRA", dailyTotal: "NAPI NAP / ÖSSZES", dailyCharge: "NAPI TÖLTÉS", dailyDischarge: "NAPI KISÜTÉS", dailyLoad: "NAPI TERHELÉS", dailyBuy: "NAPI VÉTEL", dailySell: "NAPI ELADÁS", dailyAux: "NAPI SEGÉD",
  autarky: "Önellátás", ratio: "Arány", runtime: "Üzemidő", toFull: "Teltig", remaining: "Maradék", gridOff: "Hálózat lecsatlakozva", efficiency: "Hatásfok", failed: (c) => `A művelet nem sikerült (${c}).`, noEntities: "Add meg az `entities` alatt az inverter szenzorait (cardstyle, solar, battery, grid ...).",
  timer: "Időzítő", priorityLoad: "Terhelés előny", priorityBattery: "Akku előny", sell: "Eladás be", noSell: "Eladás ki", prog: "Program", prepaid: "Előfizetett", maxSell: "Max eladás", soh: "SOH",
};
export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
