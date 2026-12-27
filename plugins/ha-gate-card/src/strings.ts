export interface Strings {
  states: Record<string, string>; open: string; close: string; stop: string; pedestrian: string; vent: string; partial: string;
  light: string; unlock: string; confirm: string; today: (t: string) => string; missing: string;
}
const en: Strings = {
  states: { closed: "Closed", open: "Open", opening: "Opening", closing: "Closing", moving: "Moving", pedestrian: "Pedestrian opening", unlocked: "Unlocked", vent: "Venting", partial: "Partly open", jammed: "Jammed", unknown: "Unknown", bolt_out: "Open, bolt out" },
  open: "Open", close: "Close", stop: "Stop", pedestrian: "Pedestrian", vent: "Vent", partial: "Partial", light: "Light", unlock: "Unlock",
  confirm: "Tap again", today: (t) => `since ${t}`, missing: "Set entity (the gate cover, lock or contact) in the card config.",
};
const hu: Strings = {
  states: { closed: "Zárva", open: "Nyitva", opening: "Nyílik", closing: "Záródik", moving: "Mozgásban", pedestrian: "Gyalogos nyitás", unlocked: "Kireteszelve", vent: "Szellőztetés", partial: "Részben nyitva", jammed: "Elakadt", unknown: "Ismeretlen", bolt_out: "Nyitva, retesz kint" },
  open: "Nyitás", close: "Zárás", stop: "Állj", pedestrian: "Gyalogos", vent: "Szellőztet", partial: "Részleges", light: "Fény", unlock: "Kireteszel",
  confirm: "Koppints újra", today: (t) => `${t} óta`, missing: "Add meg az entity (kapu, zár vagy érzékelő) beállítást.",
};
export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
