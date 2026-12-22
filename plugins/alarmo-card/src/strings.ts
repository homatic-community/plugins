// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  noEntity: string;
  notAlarm: string;
  notFound(id: string): string;
  unavailable: string;
  state: Record<string, string>;
  button: Record<string, string>;
  arming: string;
  pending: string;
  secondsLeft(n: number): string;
  code: string;
  enterCode: string;
  clear: string;
  backspace: string;
  confirm: string;
  cancel: string;
  options: string;
  skipDelay: string;
  bypass: string;
  wrongCode: string;
  noCode: string;
  failed: string;
  cannotArm: string;
  triggeredBy: string;
  bypassed: string;
  ready: string;
  notReady: string;
  sensor(name: string, state: string): string;
}

const en: Strings = {
  noEntity: "Set `entity` to an Alarmo alarm_control_panel entity.",
  notAlarm: "Specify an entity from within the alarm_control_panel domain.",
  notFound: (id) => `Entity ${id} not found.`,
  unavailable: "Unavailable",
  state: {
    disarmed: "Disarmed", armed_away: "Armed away", armed_home: "Armed home", armed_night: "Armed night", armed_vacation: "Armed vacation",
    armed_custom_bypass: "Armed custom", arming: "Arming", pending: "Pending", triggered: "Triggered", disarming: "Disarming", unknown: "Unknown",
  },
  button: { disarmed: "Disarm", armed_away: "Away", armed_home: "Home", armed_night: "Night", armed_vacation: "Vacation", armed_custom_bypass: "Custom" },
  arming: "Arming",
  pending: "Disarm now",
  secondsLeft: (n) => `${n} s`,
  code: "Code",
  enterCode: "Enter the code",
  clear: "Clear",
  backspace: "Delete",
  confirm: "OK",
  cancel: "Cancel",
  options: "Arming options",
  skipDelay: "Skip delay",
  bypass: "Bypass open sensors",
  wrongCode: "Wrong code",
  noCode: "No code entered",
  failed: "The action failed.",
  cannotArm: "The alarm could not be armed. Open sensors:",
  triggeredBy: "Triggered by:",
  bypassed: "Armed with bypassed sensors:",
  ready: "Ready to arm",
  notReady: "Not ready to arm",
  sensor: (name, state) => `${name}: ${state}`,
};

const hu: Strings = {
  noEntity: "Add meg az `entity` mezőt egy Alarmo alarm_control_panel entitással.",
  notAlarm: "Adj meg egy alarm_control_panel entitást.",
  notFound: (id) => `A(z) ${id} entitás nem található.`,
  unavailable: "Nem elérhető",
  state: {
    disarmed: "Kikapcsolva", armed_away: "Éles (távol)", armed_home: "Éles (otthon)", armed_night: "Éles (éjszaka)", armed_vacation: "Éles (nyaralás)",
    armed_custom_bypass: "Éles (egyéni)", arming: "Élesítés", pending: "Késleltetés", triggered: "Riasztás", disarming: "Kikapcsolás", unknown: "Ismeretlen",
  },
  button: { disarmed: "Kikapcsolás", armed_away: "Távol", armed_home: "Otthon", armed_night: "Éjszaka", armed_vacation: "Nyaralás", armed_custom_bypass: "Egyéni" },
  arming: "Élesítés",
  pending: "Kapcsold ki",
  secondsLeft: (n) => `${n} mp`,
  code: "Kód",
  enterCode: "Add meg a kódot",
  clear: "Törlés",
  backspace: "Visszatörlés",
  confirm: "OK",
  cancel: "Mégse",
  options: "Élesítési beállítások",
  skipDelay: "Késleltetés kihagyása",
  bypass: "Nyitott érzékelők kiiktatása",
  wrongCode: "Hibás kód",
  noCode: "Nincs kód megadva",
  failed: "A művelet nem sikerült.",
  cannotArm: "A riasztó nem élesíthető. Nyitott érzékelők:",
  triggeredBy: "Kiváltotta:",
  bypassed: "Kiiktatott érzékelőkkel élesítve:",
  ready: "Élesíthető",
  notReady: "Nem élesíthető",
  sensor: (name, state) => `${name}: ${state}`,
};

export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
