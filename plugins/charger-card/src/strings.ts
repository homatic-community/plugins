// UI strings and the text dictionaries: English (the fallback) and Hungarian.
export interface Strings {
  noEntity: string;
  notFound(id: string): string;
  notAvailable: string;
  noGroup: string;
  failed: string;
  states: Record<string, string>;
  table: Record<string, string>;
}

// Keys used by the Easee and generic templates of the original (status, substatus and common texts).
const enTable: Record<string, string> = {
  click_for_group1: "Limits", click_for_group2: "Info", click_for_group3: "Config",
  start: "Start", continue: "Resume", pause: "Pause", stop: "Stop", resume: "Resume", override: "Override schedule", update: "Update firmware", reboot: "Reboot charger",
  not_available: "Charger not available", online: "Online", voltage: "Voltage", power: "Power", current: "Current", charger_current: "Charger Current",
  energy_per_hour: "Energy per Hour", session_energy: "Session energy", lifetime_energy: "Lifetime Energy", circuit_current: "Circuit Current",
  dyn_charger_limit: "Dyn Charger Limit", dyn_circuit_limit: "Dyn Circuit Limit", max_charger_limit: "Max Charger Limit", max_circuit_limit: "Max Circuit Limit",
  output_limit: "Allowed current", used_limit: "Used limit", offline_circuit_limit: "Offline Circuit Limit", enabled: "Enabled", idle_current: "Idle current",
  cable_locked: "Cable locked", perm_cable_locked: "Cable locked permanently", smart_charging: "Smart charging", cost_per_kwh: "Cost per kWh",
  update_available: "Update available", schedule: "Schedule", soc: "%SOC",
  disconnected: "Disconnected", awaiting_start: "Paused/awaiting start", charging: "Charging", completed: "Completed/awaiting car", error: "Error", ready_to_charge: "Ready to charge",
  home: "Home", away: "Away",
  ok: "Ok", pending_schedule: "Pending schedule", none: "None", max_circuit_current_too_low: "Max circuit current too low",
  max_dynamic_circuit_current_too_low: "Max dynamic circuit current too low", max_dynamic_charger_current_too_low: "Max dynamic charger current too low",
  max_dynamic_offline_fallback_circuit_current_too_low: "Max dynamic offline circuit current too low", max_charger_current_too_low: "Max charger current too low",
  circuit_fuse_too_low: "Circuit fuse too low", waiting_in_queue: "Waiting in queue", waiting_in_fully: "Waiting in fully", illegal_grid_type: "Illegal grid type",
  no_current_request: "No current request", not_requesting_current: "Not requesting current", charger_disabled: "Charger Disabled",
  pending_authorization: "Pending Authorization", charger_in_error_state: "Charger in error state", undefined: "Undefined",
};

const huTable: Record<string, string> = {
  click_for_group1: "Korlátok", click_for_group2: "Információ", click_for_group3: "Beállítások",
  start: "Indítás", continue: "Folytatás", pause: "Szünet", stop: "Leállítás", resume: "Folytatás", override: "Ütemezés felülírása", update: "Firmware frissítés", reboot: "Újraindítás",
  not_available: "A töltő nem elérhető", online: "Online", voltage: "Feszültség", power: "Teljesítmény", current: "Áram", charger_current: "Töltő áram",
  energy_per_hour: "Energia óránként", session_energy: "Munkamenet energiája", lifetime_energy: "Teljes energia", circuit_current: "Áramkör árama",
  dyn_charger_limit: "Dinamikus töltőkorlát", dyn_circuit_limit: "Dinamikus áramkörkorlát", max_charger_limit: "Max töltőkorlát", max_circuit_limit: "Max áramkörkorlát",
  output_limit: "Engedélyezett áram", used_limit: "Használt korlát", offline_circuit_limit: "Offline áramkörkorlát", enabled: "Engedélyezve", idle_current: "Készenléti áram",
  cable_locked: "Kábel zárolva", perm_cable_locked: "Kábel tartósan zárolva", smart_charging: "Okos töltés", cost_per_kwh: "Ár / kWh",
  update_available: "Frissítés elérhető", schedule: "Ütemezés", soc: "%SOC",
  disconnected: "Nincs csatlakoztatva", awaiting_start: "Szünetel / indításra vár", charging: "Töltés", completed: "Kész / autóra vár", error: "Hiba", ready_to_charge: "Töltésre kész",
  home: "Otthon", away: "Távol",
  ok: "Rendben", pending_schedule: "Ütemezésre vár", none: "Nincs", charger_disabled: "Töltő letiltva", pending_authorization: "Engedélyezésre vár",
  waiting_in_queue: "Sorban áll", no_current_request: "Nincs áramigény", not_requesting_current: "Nem kér áramot", charger_in_error_state: "A töltő hibaállapotban van", undefined: "Nincs megadva",
};

const en: Strings = {
  noEntity: "Specifying entity is required!",
  notFound: (id) => `Entity ${id} not found.`,
  notAvailable: "Not available",
  noGroup: "No entities defined in group!",
  failed: "The action failed.",
  states: { on: "on", off: "off", unavailable: "unavailable" },
  table: enTable,
};

const hu: Strings = {
  noEntity: "Az entity megadása kötelező!",
  notFound: (id) => `A(z) ${id} entitás nem található.`,
  notAvailable: "Nem elérhető",
  noGroup: "A csoportban nincs entitás megadva!",
  failed: "A művelet nem sikerült.",
  states: { on: "be", off: "ki", unavailable: "nem elérhető" },
  table: { ...enTable, ...huTable },
};

export const strings = (language: string): Strings => (language.toLowerCase().startsWith("hu") ? hu : en);

/**
 * Translates a text key of the config (`session_energy`) or an entity state. A leading `_` keeps the text as it is.
 * Unknown snake_case keys are made readable; anything else is shown unchanged.
 */
export function tr(s: Strings, text: string | number | null | undefined, group: "table" | "states" = "table", on = true): string {
  if (text === null || text === undefined) return "";
  const t = String(text);
  if (!on || t.startsWith("_") || t === "" || Number(t)) return t.startsWith("_") ? t.slice(1) : t;
  const hit = group === "states" ? s.states[t] : s.table[t] ?? s.table[t.toLowerCase()];
  if (hit !== undefined) return hit;
  if (group === "table" && /^[a-z][a-z0-9_]*$/.test(t) && t.includes("_")) return t.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
  return t;
}
