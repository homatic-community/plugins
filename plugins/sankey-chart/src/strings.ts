// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  noNodes: string; missing(id: string): string; failed(code: string): string; denied: string; capped: string; loading: string; noData: string; zoomed: string; cycle: string;
}
const en: Strings = {
  noNodes: "Add `nodes` (and `links`) to the card. `autoconfig` needs the energy dashboard, which plugins can't read.",
  missing: (id) => `Entity not found: ${id}`, failed: (c) => `The action failed (${c}).`, denied: "The statistics aren't available.", capped: "Only the last 31 days can be loaded.", loading: "Loading...", noData: "Nothing to show yet", zoomed: "Tap the node again to show everything.", cycle: "Links that would form a loop are ignored.",
};
const hu: Strings = {
  noNodes: "Add meg a `nodes` (és `links`) listát. Az `autoconfig` az energia irányítópultot igényelné, amit a bővítmények nem érnek el.",
  missing: (id) => `Az entitás nem található: ${id}`, failed: (c) => `A művelet nem sikerült (${c}).`, denied: "A statisztikák nem érhetők el.", capped: "Csak az utolsó 31 nap tölthető be.", loading: "Betöltés...", noData: "Még nincs mit mutatni", zoomed: "Koppints újra a csomópontra a teljes nézethez.", cycle: "A hurkot képező kapcsolatokat figyelmen kívül hagyjuk.",
};
export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
