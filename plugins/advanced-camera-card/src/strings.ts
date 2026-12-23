// UI strings: English (the fallback) and Hungarian.
import type { ButtonId } from "./model.ts";

export interface Strings {
  noCameras: string;
  cameraMissing(id: string): string;
  button: Record<ButtonId, string>;
  cameras: string;
  previous: string;
  next: string;
  back: string;
  favourite: string;
  unfavourite: string;
  noEvents: string;
  eventsFailed: string;
  noFrigate: string;
  loading: string;
  ptz: Record<string, string>;
  presets: string;
  failed: string;
  triggered: string;
  clip: string;
  snapshot: string;
  live: string;
}

const en: Strings = {
  noCameras: "Add at least one camera under cameras: (camera_entity).",
  cameraMissing: (id) => `Camera ${id} is not available`,
  button: {
    frigate: "Menu", cameras: "Cameras", display_mode: "Single / grid", live: "Live", clips: "Clips", snapshots: "Snapshots",
    image: "Image", ptz_controls: "PTZ controls", ptz_home: "PTZ home", fullscreen: "Full screen", expand: "Expand",
  },
  cameras: "Cameras",
  previous: "Previous",
  next: "Next",
  back: "Back",
  favourite: "Add to favourites",
  unfavourite: "Remove from favourites",
  noEvents: "No events",
  eventsFailed: "Could not load Frigate events",
  noFrigate: "Not a Frigate camera: clips and snapshots need the Frigate integration.",
  loading: "Loading…",
  ptz: { left: "Pan left", right: "Pan right", up: "Tilt up", down: "Tilt down", zoom_in: "Zoom in", zoom_out: "Zoom out", home: "Home position" },
  presets: "Presets",
  failed: "Action failed",
  triggered: "Triggered",
  clip: "Clip",
  snapshot: "Snapshot",
  live: "Live",
};

const hu: Strings = {
  noCameras: "Adj meg legalább egy kamerát a cameras: alatt (camera_entity).",
  cameraMissing: (id) => `A(z) ${id} kamera nem érhető el`,
  button: {
    frigate: "Menü", cameras: "Kamerák", display_mode: "Egy / rács", live: "Élő", clips: "Klipek", snapshots: "Pillanatképek",
    image: "Kép", ptz_controls: "PTZ vezérlés", ptz_home: "PTZ alaphelyzet", fullscreen: "Teljes képernyő", expand: "Nagyítás",
  },
  cameras: "Kamerák",
  previous: "Előző",
  next: "Következő",
  back: "Vissza",
  favourite: "Kedvencekhez",
  unfavourite: "Törlés a kedvencekből",
  noEvents: "Nincs esemény",
  eventsFailed: "A Frigate események nem tölthetők be",
  noFrigate: "Nem Frigate-kamera: a klipekhez és pillanatképekhez a Frigate integráció kell.",
  loading: "Betöltés…",
  ptz: { left: "Balra", right: "Jobbra", up: "Fel", down: "Le", zoom_in: "Nagyítás", zoom_out: "Kicsinyítés", home: "Alaphelyzet" },
  presets: "Előbeállítások",
  failed: "A művelet nem sikerült",
  triggered: "Riasztás",
  clip: "Klip",
  snapshot: "Pillanatkép",
  live: "Élő",
};

export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
