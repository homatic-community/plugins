// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  noEntity: string;
  notVacuum: string;
  notFound(id: string): string;
  noMapEntity: string;
  cameraMissing(id: string): string;
  noCalibration: string;
  noProfile: string;
  noSize: string;
  unavailable: string;
  mode: Record<"all" | "room" | "zone", string>;
  view: Record<"map" | "list", string>;
  clean: Record<"all" | "room" | "zone", string>;
  cleanRooms(n: number): string;
  cleanZones(n: number): string;
  pause: string;
  resume: string;
  stop: string;
  stopDock: string;
  dock: string;
  clear: string;
  repeats: string;
  suction: string;
  water: string;
  suctionLevels: string[];
  waterLevels: string[];
  standard: string;
  hintRoom: string;
  hintZone: string;
  hintZoneMax: string;
  selectRoomsFirst: string;
  selectZoneFirst: string;
  noRooms: string;
  battery: string;
  toast: { all: string; room(n: number): string; zone: string; pause: string; resume: string; stop: string; stopDock: string; dock: string; failed: string };
  state: Record<string, string>;
  map: string;
  room(id: string): string;
}

const en: Strings = {
  noEntity: "Set `entity` to a Dreame vacuum entity.",
  notVacuum: "`entity` must be a vacuum entity.",
  notFound: (id) => `Entity ${id} not found.`,
  noMapEntity: "Set `map_entity` to the vacuum's map camera to see the map.",
  cameraMissing: (id) => `Map camera ${id} is not available.`,
  noCalibration: "The map camera has no calibration: rooms and zones can't be placed on the map.",
  noProfile: "The map calibration isn't available to this card.",
  noSize: "The map camera doesn't report its image size: the map can't be drawn.",
  unavailable: "Unavailable",
  mode: { all: "All", room: "Rooms", zone: "Zone" },
  view: { map: "Map", list: "List" },
  clean: { all: "Clean all", room: "Clean rooms", zone: "Clean zone" },
  cleanRooms: (n) => (n === 1 ? "Clean 1 room" : `Clean ${n} rooms`),
  cleanZones: (n) => (n === 1 ? "Clean 1 zone" : `Clean ${n} zones`),
  pause: "Pause",
  resume: "Resume",
  stop: "Stop",
  stopDock: "Stop and dock",
  dock: "Dock",
  clear: "Clear",
  repeats: "Cleaning times",
  suction: "Suction",
  water: "Water",
  suctionLevels: ["Quiet", "Standard", "Strong", "Turbo"],
  waterLevels: ["Low", "Medium", "High"],
  standard: "Default",
  hintRoom: "Tap rooms on the map to select them.",
  hintZone: "Drag on the map to draw a zone; tap a zone to remove it.",
  hintZoneMax: "At most 5 zones.",
  selectRoomsFirst: "Select at least one room first.",
  selectZoneFirst: "Draw a zone first.",
  noRooms: "The map has no rooms.",
  battery: "Battery",
  toast: {
    all: "Starting full cleaning",
    room: (n) => (n === 1 ? "Starting room cleaning" : `Starting cleaning of ${n} rooms`),
    zone: "Starting zone cleaning",
    pause: "Pausing",
    resume: "Resuming",
    stop: "Stopping",
    stopDock: "Stopping and returning to the dock",
    dock: "Returning to the dock",
    failed: "The vacuum didn't accept the command.",
  },
  state: { cleaning: "Cleaning", docked: "Docked", idle: "Idle", paused: "Paused", returning: "Returning", error: "Error", unknown: "Unknown" },
  map: "Vacuum map",
  room: (id) => `Room ${id}`,
};

const hu: Strings = {
  noEntity: "Add meg az `entity` mezőt egy Dreame porszívó entitással.",
  notVacuum: "Az `entity` csak vacuum entitás lehet.",
  notFound: (id) => `A(z) ${id} entitás nem található.`,
  noMapEntity: "A térképhez add meg a `map_entity` mezőben a porszívó térképkameráját.",
  cameraMissing: (id) => `A(z) ${id} térképkamera nem érhető el.`,
  noCalibration: "A térképkamerának nincs kalibrációja: a szobák és zónák nem helyezhetők el a térképen.",
  noProfile: "A térkép kalibrációja nem érhető el ennek a kártyának.",
  noSize: "A térképkamera nem adja meg a kép méretét: a térkép nem rajzolható ki.",
  unavailable: "Nem elérhető",
  mode: { all: "Mind", room: "Szobák", zone: "Zóna" },
  view: { map: "Térkép", list: "Lista" },
  clean: { all: "Teljes takarítás", room: "Szobák takarítása", zone: "Zóna takarítása" },
  cleanRooms: (n) => `${n} szoba takarítása`,
  cleanZones: (n) => `${n} zóna takarítása`,
  pause: "Szünet",
  resume: "Folytatás",
  stop: "Leállítás",
  stopDock: "Leállítás és dokkolás",
  dock: "Dokkolás",
  clear: "Törlés",
  repeats: "Ismétlések",
  suction: "Szívóerő",
  water: "Víz",
  suctionLevels: ["Csendes", "Normál", "Erős", "Turbó"],
  waterLevels: ["Kevés", "Közepes", "Sok"],
  standard: "Alapértelmezett",
  hintRoom: "Koppints a szobákra a térképen a kijelöléshez.",
  hintZone: "Húzással rajzolj zónát a térképre; koppintással törölheted.",
  hintZoneMax: "Legfeljebb 5 zóna.",
  selectRoomsFirst: "Előbb jelölj ki legalább egy szobát.",
  selectZoneFirst: "Előbb rajzolj egy zónát.",
  noRooms: "A térképen nincsenek szobák.",
  battery: "Akkumulátor",
  toast: {
    all: "Teljes takarítás indul",
    room: (n) => (n === 1 ? "Szoba takarítása indul" : `${n} szoba takarítása indul`),
    zone: "Zóna takarítása indul",
    pause: "Szünet",
    resume: "Folytatás",
    stop: "Leállítás",
    stopDock: "Leállítás és visszatérés a dokkolóba",
    dock: "Visszatérés a dokkolóba",
    failed: "A porszívó nem fogadta el a parancsot.",
  },
  state: { cleaning: "Takarít", docked: "Dokkolva", idle: "Tétlen", paused: "Szünetel", returning: "Visszatér", error: "Hiba", unknown: "Ismeretlen" },
  map: "Porszívó térkép",
  room: (id) => `${id}. szoba`,
};

/** `language` from the card config (`auto`, `hu`, `hu_HU`, `en`…) beats the app's. */
export const strings = (app: string, configured?: unknown): Strings => {
  const l = typeof configured === "string" && configured !== "auto" ? configured : app;
  return l.toLowerCase().startsWith("hu") ? hu : en;
};
