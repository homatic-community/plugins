export interface Strings { title: string; sentTitle: string; empty: string; late: string; until: (d: string) => string; expected: (d: string) => string; cod: (n: number) => string; count: (n: number) => string; missing: string }
const hu: Strings = {
  title: "Csomagjaim", sentTitle: "Feladott csomagok", empty: "Nincs úton lévő csomag", late: "késik, ", until: (d) => `átvehető ${d}-ig`, expected: (d) => `várható ${d}`,
  cod: (n) => `utánvét ${n.toLocaleString("hu-HU")} Ft`, count: (n) => `${n} db`, missing: "Nem találom a Magyar csomagfigyelő érzékelőit. Add meg az entity beállítást (pl. sensor.csomagfigyelo_csomagok).",
};
const en: Strings = {
  title: "My parcels", sentTitle: "Sent parcels", empty: "No parcels on the way", late: "late, ", until: (d) => `pick up by ${d}`, expected: (d) => `expected ${d}`,
  cod: (n) => `cash on delivery ${n.toLocaleString("en-US")} HUF`, count: (n) => `${n}`, missing: "The Csomagfigyelő sensors weren't found. Set entity (e.g. sensor.csomagfigyelo_csomagok).",
};
export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
