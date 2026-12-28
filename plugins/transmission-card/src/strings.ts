export interface Strings {
  header: string; noTorrents: string; noSensor: string; eta: string; ratio: string; turtle: string; startStop: string; failed: string;
  type: Record<string, string>; sort: Record<string, string>; limit: string; order: string; status: Record<string, string>; unknown: string;
}
const en: Strings = {
  header: "Transmission", noTorrents: "No torrents", noSensor: "The Transmission sensors weren't found. Set sensor_entity_id.", eta: "ETA", ratio: "Ratio",
  turtle: "Turtle mode", startStop: "Start / stop all", failed: "The switch failed.",
  type: { total: "Total", active: "Active", completed: "Completed", paused: "Paused", started: "Started" },
  sort: { name: "Name", added_date: "Added", id: "ID", status: "Status", percent: "Progress" }, limit: "Show", order: "Order", unknown: "Unknown",
  status: { downloading: "Downloading", seeding: "Seeding", stopped: "Stopped", paused: "Paused", idle: "Idle", checking: "Checking", queued: "Queued" },
};
const hu: Strings = {
  header: "Transmission", noTorrents: "Nincs torrent", noSensor: "A Transmission érzékelők nem találhatók. Add meg a sensor_entity_id értékét.", eta: "Hátra", ratio: "Arány",
  turtle: "Teknős mód", startStop: "Összes indítása / leállítása", failed: "A kapcsoló nem működött.",
  type: { total: "Összes", active: "Aktív", completed: "Kész", paused: "Szüneteltetett", started: "Elindított" },
  sort: { name: "Név", added_date: "Hozzáadva", id: "Azonosító", status: "Állapot", percent: "Haladás" }, limit: "Mutat", order: "Sorrend", unknown: "Ismeretlen",
  status: { downloading: "Letöltés", seeding: "Megosztás", stopped: "Leállítva", paused: "Szünetel", idle: "Tétlen", checking: "Ellenőrzés", queued: "Sorban" },
};
export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);
