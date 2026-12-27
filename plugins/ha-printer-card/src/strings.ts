export interface Strings {
  states: Record<string, string>; fns: Record<string, string>; paper: string; paperOk: string; paperEmpty: string; low: (names: string) => string;
  full: string; power: string; testPrint: string; refresh: string; on: string; off: string; color: string; black: string; parts: string; missing: string;
}
const en: Strings = {
  states: { printing: "Printing", idle: "Ready", sleep: "Sleep", warning: "Attention needed", stopped: "Stopped", offline: "Offline", unknown: "Unknown" },
  fns: { print: "Print", scan: "Scan", copy: "Copy", fax: "Fax", total: "Pages" }, paper: "Paper", paperOk: "Loaded", paperEmpty: "Empty",
  low: (n) => `Low: ${n}`, full: "Full", power: "Power", testPrint: "Test print", refresh: "Refresh", on: "On", off: "Off", color: "colour", black: "black",
  parts: "Parts", missing: "Set entity (the printer's state sensor) in the card config.",
};
const hu: Strings = {
  states: { printing: "Nyomtat", idle: "Kész", sleep: "Alvó", warning: "Figyelmet igényel", stopped: "Leállt", offline: "Nem elérhető", unknown: "Ismeretlen" },
  fns: { print: "Nyomtatás", scan: "Szkennelés", copy: "Másolás", fax: "Fax", total: "Oldalak" }, paper: "Papír", paperOk: "Van", paperEmpty: "Kifogyott",
  low: (n) => `Fogyóban: ${n}`, full: "Tele", power: "Be/ki", testPrint: "Tesztoldal", refresh: "Frissítés", on: "Be", off: "Ki", color: "színes", black: "fekete",
  parts: "Alkatrészek", missing: "Add meg az entity (a nyomtató állapot-szenzora) beállítást.",
};
export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
