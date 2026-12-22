// UI strings: English (the fallback) and Hungarian.
export interface Strings {
  noEntity: string;
  notFound(id: string): string;
  noMap: string;
  badImage: string;
  cameraMissing(id: string): string;
  noCalibration: string;
  noProfile: string;
  calPlatform: string;
  noSize: string;
  mode: Record<string, string>;
  modeUnsupported(name: string, why: string): string;
  start: string;
  clear: string;
  repeats(n: number): string;
  activate: string;
  preset: string;
  hint: Record<string, string>;
  tooMany(n: number): string;
  nothingSelected: string;
  started: string;
  failed: string;
  tile: Record<string, string>;
  icon: Record<string, string>;
  fanSpeed: string;
  state: Record<string, string>;
  map: string;
}

const en: Strings = {
  noEntity: "Set `entity` to a vacuum entity.",
  notFound: (id) => `Entity ${id} not found.`,
  noMap: "Set `map_source` with a `camera` or an `image`.",
  badImage: "`map_source.image` must be a file under /local/ with `map_source.image_size: [width, height]`.",
  cameraMissing: (id) => `Map camera ${id} is not available.`,
  noCalibration: "The map has no calibration: selections can't be placed on it.",
  noProfile: "The map calibration isn't available to this card.",
  calPlatform: "`calibration_source.platform` isn't supported; use `camera`, `calibration_points`, `entity` or `identity`.",
  noSize: "The map's image size is unknown, so it can't be drawn.",
  mode: {
    vacuum_goto: "Pin & Go", vacuum_goto_predefined: "Points", vacuum_clean_segment: "Rooms", vacuum_clean_point: "Clean point",
    vacuum_clean_point_predefined: "Points", vacuum_clean_zone: "Zone cleanup", vacuum_clean_zone_predefined: "Zones list", vacuum_follow_path: "Path",
  },
  modeUnsupported: (n, why) => `${n}: not available (${why}).`,
  start: "Start",
  clear: "Clear",
  repeats: (n) => `×${n}`,
  activate: "Activate",
  preset: "Map",
  hint: {
    MANUAL_RECTANGLE: "Drag on the map to draw a zone; tap a zone to remove it.",
    PREDEFINED_RECTANGLE: "Tap zones to select them.",
    MANUAL_POINT: "Tap the map to set a point.",
    PREDEFINED_POINT: "Tap a point to select it.",
    ROOM: "Tap rooms to select them.",
    MANUAL_PATH: "Tap the map to add path points.",
  },
  tooMany: (n) => `At most ${n} selections.`,
  nothingSelected: "Select something on the map first.",
  started: "Sent to the vacuum.",
  failed: "The action failed.",
  tile: {
    status: "Status", battery_level: "Battery", fan_speed: "Fan speed", sensor_dirty_left: "Sensors left", filter_left: "Filter left", main_brush_left: "Main brush left",
    side_brush_left: "Side brush left", cleaning_count: "Cleaning count", cleaned_area: "Cleaned area", total_cleaned_area: "Total cleaned area", cleaning_time: "Cleaning time",
    water_volume: "Water volume", mop_pad_humidity: "Mop pad", cleaning_mode: "Cleaning mode",
  },
  icon: { start_cleanup: "Start cleaning", pause: "Pause", stop: "Stop", return_to_base: "Return to base", clean_spot: "Clean spot", locate: "Locate" },
  fanSpeed: "Fan speed",
  state: { cleaning: "Cleaning", docked: "Docked", idle: "Idle", paused: "Paused", returning: "Returning", error: "Error", unavailable: "Unavailable" },
  map: "Vacuum map",
};

const hu: Strings = {
  noEntity: "Add meg az `entity` mezőben a porszívó entitást.",
  notFound: (id) => `A(z) ${id} entitás nem található.`,
  noMap: "Add meg a `map_source` mezőt egy `camera` vagy `image` értékkel.",
  badImage: "A `map_source.image` csak /local/ alatti fájl lehet, `map_source.image_size: [szélesség, magasság]` megadásával.",
  cameraMissing: (id) => `A(z) ${id} térképkamera nem érhető el.`,
  noCalibration: "A térképnek nincs kalibrációja: a kijelölések nem helyezhetők el rajta.",
  noProfile: "A térkép kalibrációja nem érhető el ennek a kártyának.",
  calPlatform: "A `calibration_source.platform` nem támogatott; használd a `camera`, `calibration_points`, `entity` vagy `identity` módot.",
  noSize: "A térkép képmérete ismeretlen, ezért nem rajzolható ki.",
  mode: {
    vacuum_goto: "Odamegy", vacuum_goto_predefined: "Pontok", vacuum_clean_segment: "Szobák", vacuum_clean_point: "Pont takarítása",
    vacuum_clean_point_predefined: "Pontok", vacuum_clean_zone: "Zónatakarítás", vacuum_clean_zone_predefined: "Zónalista", vacuum_follow_path: "Útvonal",
  },
  modeUnsupported: (n, why) => `${n}: nem érhető el (${why}).`,
  start: "Indítás",
  clear: "Törlés",
  repeats: (n) => `×${n}`,
  activate: "Aktiválás",
  preset: "Térkép",
  hint: {
    MANUAL_RECTANGLE: "Húzással rajzolj zónát; koppintással törölheted.",
    PREDEFINED_RECTANGLE: "Koppints a zónákra a kijelöléshez.",
    MANUAL_POINT: "Koppints a térképre egy pont megadásához.",
    PREDEFINED_POINT: "Koppints egy pontra a kijelöléshez.",
    ROOM: "Koppints a szobákra a kijelöléshez.",
    MANUAL_PATH: "Koppintásokkal add meg az útvonal pontjait.",
  },
  tooMany: (n) => `Legfeljebb ${n} kijelölés.`,
  nothingSelected: "Előbb jelölj ki valamit a térképen.",
  started: "Elküldve a porszívónak.",
  failed: "A művelet nem sikerült.",
  tile: {
    status: "Állapot", battery_level: "Akkumulátor", fan_speed: "Szívóerő", sensor_dirty_left: "Szenzorok", filter_left: "Szűrő", main_brush_left: "Főkefe",
    side_brush_left: "Oldalkefe", cleaning_count: "Takarítások", cleaned_area: "Takarított terület", total_cleaned_area: "Összes terület", cleaning_time: "Takarítási idő",
    water_volume: "Vízmennyiség", mop_pad_humidity: "Felmosó", cleaning_mode: "Takarítási mód",
  },
  icon: { start_cleanup: "Takarítás indítása", pause: "Szünet", stop: "Leállítás", return_to_base: "Vissza a dokkolóba", clean_spot: "Folttakarítás", locate: "Keresés" },
  fanSpeed: "Szívóerő",
  state: { cleaning: "Takarít", docked: "Dokkolva", idle: "Tétlen", paused: "Szünetel", returning: "Visszatér", error: "Hiba", unavailable: "Nem elérhető" },
  map: "Porszívó térkép",
};

export const strings = (app: string, configured?: unknown): Strings => {
  const l = typeof configured === "string" && configured.trim() ? configured : app;
  return l.toLowerCase().startsWith("hu") ? hu : en;
};
