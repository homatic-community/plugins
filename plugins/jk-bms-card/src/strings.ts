// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  title: string; capacity: string; time: string;
  charge: string; discharge: string; balance: string; heater: string; on: string; off: string;
  power: string; cycleCapacity: string; avgCell: string; minCell: string; maxCell: string; balanceCurrent: string;
  soc: string; remaining: string; cycles: string; delta: string; mosTemp: string; temp(i: number): string;
  totalVoltage: string; current: string; gridSolar: string; load: string; balancing: string;
  bankSoc: string; bankPower: string; toFull: string; toEmpty: string; idle: string; spread: string; worstDelta: string; peakTemp: string;
  pack(i: number): string; cells: string; noData: string; noPacks: string; duration(h: number): string;
}

const dur = (h: number, hu: boolean) => {
  if (!Number.isFinite(h) || h <= 0) return "–";
  const d = Math.floor(h / 24), hh = Math.floor(h % 24), m = Math.round((h * 60) % 60);
  if (d > 0) return hu ? `${d} n ${hh} ó` : `${d}d ${hh}h`;
  return hu ? `${hh} ó ${m} p` : `${hh}h ${m}m`;
};

const en: Strings = {
  title: "JK BMS", capacity: "Capacity", time: "Time",
  charge: "Charge", discharge: "Discharge", balance: "Balance", heater: "Heater", on: "ON", off: "OFF",
  power: "Power", cycleCapacity: "Cycle cap.", avgCell: "Avg cell V", minCell: "Min cell V", maxCell: "Max cell V", balanceCurrent: "Balance current",
  soc: "State of charge", remaining: "Remaining", cycles: "Cycles", delta: "Delta", mosTemp: "MOS temp", temp: (i) => `Temp ${i}`,
  totalVoltage: "Total voltage", current: "Current", gridSolar: "Grid/Solar", load: "Load", balancing: "Balancing",
  bankSoc: "Bank SoC", bankPower: "Power", toFull: "To full", toEmpty: "To empty", idle: "Idle", spread: "Voltage spread", worstDelta: "Worst cell delta", peakTemp: "Peak temp",
  pack: (i) => `Pack ${i}`, cells: "Cells", noData: "No BMS data. Check `prefix` or `entities`.", noPacks: "No packs configured.",
  duration: (h) => dur(h, false),
};
const hu: Strings = {
  title: "JK BMS", capacity: "Kapacitás", time: "Üzemidő",
  charge: "Töltés", discharge: "Kisütés", balance: "Kiegyenlítés", heater: "Fűtés", on: "BE", off: "KI",
  power: "Teljesítmény", cycleCapacity: "Ciklus kap.", avgCell: "Átl. cella V", minCell: "Min. cella V", maxCell: "Max. cella V", balanceCurrent: "Kiegyenlítő áram",
  soc: "Töltöttség", remaining: "Maradék", cycles: "Ciklusok", delta: "Eltérés", mosTemp: "MOS hőm.", temp: (i) => `Hőm. ${i}`,
  totalVoltage: "Feszültség", current: "Áram", gridSolar: "Hálózat/napelem", load: "Fogyasztó", balancing: "Kiegyenlítés",
  bankSoc: "Bank töltöttség", bankPower: "Teljesítmény", toFull: "Feltöltésig", toEmpty: "Lemerülésig", idle: "Áll", spread: "Feszültségszórás", worstDelta: "Legnagyobb cellaeltérés", peakTemp: "Csúcshőm.",
  pack: (i) => `${i}. csomag`, cells: "Cellák", noData: "Nincs BMS adat. Ellenőrizd a `prefix` vagy `entities` beállítást.", noPacks: "Nincs csomag beállítva.",
  duration: (h) => dur(h, true),
};
export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
