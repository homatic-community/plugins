export interface Strings {
  occupied: string; clear: string; offline: string; moving: string; still: string;
  occupiedFor: string; clearFor: string; people: string; distance: string; movement: string; illuminance: string;
  temperature: string; humidity: string; heart: string; breath: string; battery: string; target: (n: number) => string;
  lastExit: string; held: string; ago: (t: string) => string; dur: (d: number, h: number, m: number) => string; missing: string;
}

const en: Strings = {
  occupied: "Occupied", clear: "Clear", offline: "Offline", moving: "Moving", still: "Still",
  occupiedFor: "Occupied for", clearFor: "Clear for", people: "People", distance: "Distance", movement: "Movement",
  illuminance: "Light", temperature: "Temperature", humidity: "Humidity", heart: "Heart rate", breath: "Breathing", battery: "Battery",
  target: (n) => `Target ${n}`, lastExit: "Last exit", held: "Held occupied", ago: (t) => `${t} ago`,
  dur: (d, h, m) => (d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${String(m).padStart(2, "0")}m` : `${m} min`),
  missing: "Set entity (the occupancy sensor) in the card config.",
};
const hu: Strings = {
  occupied: "Foglalt", clear: "Üres", offline: "Nem elérhető", moving: "Mozgás", still: "Mozdulatlan",
  occupiedFor: "Foglalt ennyi ideje", clearFor: "Üres ennyi ideje", people: "Személyek", distance: "Távolság", movement: "Mozgás",
  illuminance: "Fény", temperature: "Hőmérséklet", humidity: "Páratartalom", heart: "Pulzus", breath: "Légzés", battery: "Akkumulátor",
  target: (n) => `${n}. célpont`, lastExit: "Utolsó távozás", held: "Foglaltnak tartva", ago: (t) => `${t} ezelőtt`,
  dur: (d, h, m) => (d > 0 ? `${d} n ${h} ó` : h > 0 ? `${h} ó ${String(m).padStart(2, "0")} p` : `${m} perc`),
  missing: "Add meg az entity (jelenlét-érzékelő) beállítást.",
};
export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
