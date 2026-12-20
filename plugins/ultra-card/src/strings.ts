// UI strings: Hungarian and English (the fallback).
export interface Strings {
  state: Record<string, string>;
  noLayout: string;
  noLayoutHint: string;
  unknownModule(type: string): string;
  unsupported(type: string, reason: string): string;
  childCardMissing: string;
  templateError: string;
  failed(code: string): string;
  noEntity: string;
  noContent: string;
  noData: string;
  loading: string;
  min: string;
  max: string;
  on: string;
  off: string;
  open: string;
  close: string;
  stop: string;
  lock: string;
  unlock: string;
  openDoor: string;
  play: string;
  pause: string;
  previous: string;
  next: string;
  mute: string;
  volume: string;
  power: string;
  increase: string;
  decrease: string;
  reset: string;
  press: string;
  start: string;
  cancel: string;
  add: string;
  addItem: string;
  current: string;
  target: string;
  humidity: string;
  wind: string;
  feelsLike: string;
  pressure: string;
  mode: string;
  fan: string;
  preset: string;
  oscillate: string;
  direction: string;
  position: string;
  tilt: string;
  brightness: string;
  colorTemp: string;
  completed(n: number): string;
  ago(min: number): string;
  page(i: number, n: number): string;
  select: string;
  noItems: string;
  timerDone: string;
  snooze: string;
  dismiss: string;
}

const en: Strings = {
  state: {
    on: "On", off: "Off", unavailable: "Unavailable", unknown: "Unknown", open: "Open", closed: "Closed", opening: "Opening", closing: "Closing",
    home: "Home", not_home: "Away", locked: "Locked", unlocked: "Unlocked", locking: "Locking", unlocking: "Unlocking", jammed: "Jammed",
    playing: "Playing", paused: "Paused", idle: "Idle", standby: "Standby", buffering: "Buffering", heat: "Heat", cool: "Cool",
    heat_cool: "Heat/Cool", auto: "Auto", dry: "Dry", fan_only: "Fan only", heating: "Heating", cooling: "Cooling", drying: "Drying",
    active: "Active", detected: "Detected", clear: "Clear", sunny: "Sunny", cloudy: "Cloudy", partlycloudy: "Partly cloudy", rainy: "Rainy",
    pouring: "Pouring", snowy: "Snowy", "snowy-rainy": "Sleet", fog: "Fog", hail: "Hail", lightning: "Lightning", "lightning-rainy": "Thunderstorm",
    windy: "Windy", "windy-variant": "Windy", "clear-night": "Clear night", exceptional: "Exceptional",
  },
  noLayout: "This Ultra Card has no rows.",
  noLayoutHint: "Add rows under layout.rows (each with columns and modules).",
  unknownModule: (t) => `Unknown module: ${t}`,
  unsupported: (t, r) => `${t}: not available in the app (${r})`,
  childCardMissing: "Card config without a type",
  templateError: "Template error",
  failed: (c) => `Failed (${c})`,
  noEntity: "No entity set",
  noContent: "No content",
  noData: "No data",
  loading: "Loading…",
  min: "Min", max: "Max", on: "On", off: "Off", open: "Open", close: "Close", stop: "Stop",
  lock: "Lock", unlock: "Unlock", openDoor: "Open", play: "Play", pause: "Pause", previous: "Previous", next: "Next",
  mute: "Mute", volume: "Volume", power: "Power", increase: "Increase", decrease: "Decrease", reset: "Reset", press: "Press",
  start: "Start", cancel: "Cancel", add: "Add", addItem: "Add item", current: "Current", target: "Target", humidity: "Humidity",
  wind: "Wind", feelsLike: "Feels like", pressure: "Pressure", mode: "Mode", fan: "Fan", preset: "Preset", oscillate: "Oscillate",
  direction: "Direction", position: "Position", tilt: "Tilt", brightness: "Brightness", colorTemp: "Colour temperature",
  completed: (n) => `${n} completed`,
  ago: (m) => (m < 1 ? "now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.floor(m / 60)} h ago` : `${Math.floor(m / 1440)} d ago`),
  page: (i, n) => `Page ${i} of ${n}`,
  select: "Select…",
  noItems: "No items",
  timerDone: "Time's up",
  snooze: "Snooze",
  dismiss: "Dismiss",
};

const hu: Strings = {
  state: {
    on: "Be", off: "Ki", unavailable: "Nem elérhető", unknown: "Ismeretlen", open: "Nyitva", closed: "Zárva", opening: "Nyílik", closing: "Záródik",
    home: "Otthon", not_home: "Távol", locked: "Zárva", unlocked: "Nyitva", locking: "Zárás", unlocking: "Nyitás", jammed: "Beragadt",
    playing: "Lejátszás", paused: "Szünetel", idle: "Tétlen", standby: "Készenlét", buffering: "Pufferelés", heat: "Fűtés", cool: "Hűtés",
    heat_cool: "Fűtés/hűtés", auto: "Automatikus", dry: "Szárítás", fan_only: "Csak ventilátor", heating: "Fűt", cooling: "Hűt", drying: "Szárít",
    active: "Aktív", detected: "Észlelve", clear: "Tiszta", sunny: "Napos", cloudy: "Felhős", partlycloudy: "Részben felhős", rainy: "Esős",
    pouring: "Zápor", snowy: "Havas", "snowy-rainy": "Havas eső", fog: "Köd", hail: "Jégeső", lightning: "Villámlás", "lightning-rainy": "Zivatar",
    windy: "Szeles", "windy-variant": "Szeles", "clear-night": "Tiszta éjszaka", exceptional: "Rendkívüli",
  },
  noLayout: "Ebben az Ultra Cardban nincs sor.",
  noLayoutHint: "Adj sorokat a layout.rows alá (oszlopokkal és modulokkal).",
  unknownModule: (t) => `Ismeretlen modul: ${t}`,
  unsupported: (t, r) => `${t}: az appban nem érhető el (${r})`,
  childCardMissing: "Kártyabeállítás típus nélkül",
  templateError: "Sablonhiba",
  failed: (c) => `Nem sikerült (${c})`,
  noEntity: "Nincs entitás megadva",
  noContent: "Nincs tartalom",
  noData: "Nincs adat",
  loading: "Betöltés…",
  min: "Min", max: "Max", on: "Be", off: "Ki", open: "Nyitás", close: "Zárás", stop: "Állj",
  lock: "Zárás", unlock: "Nyitás", openDoor: "Ajtónyitás", play: "Lejátszás", pause: "Szünet", previous: "Előző", next: "Következő",
  mute: "Némítás", volume: "Hangerő", power: "Be/ki", increase: "Növelés", decrease: "Csökkentés", reset: "Nullázás", press: "Megnyomás",
  start: "Indítás", cancel: "Mégse", add: "Hozzáadás", addItem: "Új tétel", current: "Jelenlegi", target: "Cél", humidity: "Páratartalom",
  wind: "Szél", feelsLike: "Hőérzet", pressure: "Légnyomás", mode: "Mód", fan: "Ventilátor", preset: "Előbeállítás", oscillate: "Forgás",
  direction: "Irány", position: "Pozíció", tilt: "Dőlés", brightness: "Fényerő", colorTemp: "Színhőmérséklet",
  completed: (n) => `${n} kész`,
  ago: (m) => (m < 1 ? "most" : m < 60 ? `${m} perce` : m < 1440 ? `${Math.floor(m / 60)} órája` : `${Math.floor(m / 1440)} napja`),
  page: (i, n) => `${i}. oldal / ${n}`,
  select: "Válassz…",
  noItems: "Nincs tétel",
  timerDone: "Lejárt az idő",
  snooze: "Szundi",
  dismiss: "Elvetés",
};

export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
